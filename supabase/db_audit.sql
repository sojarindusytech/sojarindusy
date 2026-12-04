-- Read-only database audit. Paste into the Supabase SQL Editor and run.
-- Changes nothing. Returns one table: severity, area, item, detail.
-- Empty sections mean nothing found.

WITH
tbl AS (
  SELECT c.oid, c.relname AS t, c.relrowsecurity AS rls
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'r'
),
f AS (
  -- 1. Tables anyone with the public anon key can reach without RLS.
  SELECT 'CRITICAL' sev, 'security' area, t item, 'RLS is OFF: anon key can read/write every row' detail
  FROM tbl WHERE NOT rls

  -- 2. Policies that let anon / everyone write.
  UNION ALL
  SELECT 'CRITICAL', 'security', tablename || ' / ' || policyname,
         cmd || ' to ' || array_to_string(roles, ',') || ' using ' || coalesce(qual, '-') || ' check ' || coalesce(with_check, '-')
  FROM pg_policies
  WHERE schemaname = 'public'
    AND cmd IN ('ALL', 'INSERT', 'UPDATE', 'DELETE')
    AND (roles && ARRAY['public', 'anon']::name[])
    AND tablename <> 'contact_submissions'          -- public contact form insert is intended

  -- 3. Write policies open to any signed-in user.
  UNION ALL
  SELECT 'HIGH', 'security', tablename || ' / ' || policyname,
         cmd || ' to authenticated with no row check: ' || coalesce(qual, with_check)
  FROM pg_policies
  WHERE schemaname = 'public' AND cmd IN ('ALL', 'INSERT', 'UPDATE', 'DELETE')
    AND roles && ARRAY['authenticated']::name[]
    AND coalesce(qual, with_check) = 'true'

  -- 4. Sensitive tables readable by anon.
  UNION ALL
  SELECT 'HIGH', 'security', tablename || ' / ' || policyname, 'anon can SELECT: ' || coalesce(qual, '-')
  FROM pg_policies
  WHERE schemaname = 'public' AND cmd IN ('SELECT', 'ALL')
    AND (roles && ARRAY['public', 'anon']::name[])
    AND tablename NOT IN ('products', 'categories', 'product_categories', 'attributes',
                          'product_attributes', 'tags', 'product_tags')

  -- 5. SECURITY DEFINER functions callable by anon / authenticated, or without a fixed search_path.
  UNION ALL
  SELECT CASE WHEN has_function_privilege('anon', p.oid, 'EXECUTE') THEN 'HIGH' ELSE 'MEDIUM' END,
         'security', p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')',
         concat_ws('; ',
           CASE WHEN has_function_privilege('anon', p.oid, 'EXECUTE') THEN 'anon can EXECUTE' END,
           CASE WHEN has_function_privilege('authenticated', p.oid, 'EXECUTE') THEN 'authenticated can EXECUTE' END,
           CASE WHEN NOT coalesce(array_to_string(p.proconfig, ',') LIKE '%search_path%', false) THEN 'no search_path set' END)
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace AND p.prosecdef
    AND p.proname NOT IN ('is_admin', 'current_user_role', 'current_user_approval_status')  -- used by RLS, safe
    AND (has_function_privilege('anon', p.oid, 'EXECUTE')
         OR has_function_privilege('authenticated', p.oid, 'EXECUTE')
         OR NOT coalesce(array_to_string(p.proconfig, ',') LIKE '%search_path%', false))

  -- 6. Public storage buckets and anon storage writes.
  UNION ALL
  SELECT 'MEDIUM', 'storage', id, 'bucket is public (anyone with the URL can download)' FROM storage.buckets WHERE public
  UNION ALL
  SELECT 'HIGH', 'storage', policyname, cmd || ' on storage.objects to ' || array_to_string(roles, ',')
  FROM pg_policies
  WHERE schemaname = 'storage' AND tablename = 'objects'
    AND cmd IN ('ALL', 'INSERT', 'UPDATE', 'DELETE')
    AND (roles && ARRAY['public', 'anon']::name[])

  -- 7. Missing migrations (objects the app code needs).
  UNION ALL
  SELECT 'HIGH', 'migration', m, 'NOT APPLIED' FROM (VALUES
    ('20261015_01_security_hardening', EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'products' AND policyname = 'Public can read products')),
    ('20261015_04_order_and_coupon_functions', to_regprocedure('public.adjust_variant_stock(uuid,integer,text,text,uuid)') IS NOT NULL OR EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'place_order')),
    ('20261016_credit_notes', to_regclass('public.credit_notes') IS NOT NULL),
    ('20261018_payments', to_regclass('public.payments') IS NOT NULL),
    ('20261019_02_debit_notes', to_regclass('public.debit_notes') IS NOT NULL),
    ('20261022_credit_note_terms', EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_settings' AND column_name = 'credit_note_terms')),
    ('20261023_debit_note_terms_and_payments', EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'payment_allocations' AND column_name = 'debit_note_id')),
    ('20261024_ledger', to_regclass('public.ledger_entries') IS NOT NULL),
    ('20261024_product_delete_safety', EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'remove_product')),
    ('20261025_customer_deactivation', EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'customer_has_history')),
    ('20261026_contact_hardening', to_regclass('public.idx_contact_submissions_email_created') IS NOT NULL),
    ('20261027_order_admin_notes', to_regclass('public.order_admin_notes') IS NOT NULL),
    ('20261028_audit_logs', to_regclass('public.audit_logs') IS NOT NULL),
    ('20261029_notification_reads', to_regclass('public.notification_reads') IS NOT NULL),
    ('20261030_notification_dismiss', EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'notifications_for')),
    ('20261031_product_series', EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'products' AND column_name = 'series_no'))
  ) v(m, ok) WHERE NOT ok

  -- 8. Foreign keys without an index on the referencing column (slow joins / deletes).
  UNION ALL
  SELECT 'LOW', 'performance', conrelid::regclass || '.' || a.attname, 'foreign key has no index'
  FROM pg_constraint c
  JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
  WHERE c.contype = 'f' AND c.connamespace = 'public'::regnamespace
    AND NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indrelid = c.conrelid AND i.indkey[0] = c.conkey[1])

  -- 9. Big tables mostly read by sequential scan (missing index).
  UNION ALL
  SELECT 'LOW', 'performance', relname, seq_scan || ' seq scans vs ' || coalesce(idx_scan, 0) || ' index scans, ' || n_live_tup || ' rows'
  FROM pg_stat_user_tables
  WHERE schemaname = 'public' AND n_live_tup > 5000 AND seq_scan > 10 * coalesce(idx_scan, 0)

  -- 10. Unused indexes (wasted writes). Only meaningful after the app has run a while.
  UNION ALL
  SELECT 'INFO', 'performance', indexrelname || ' on ' || relname, 'never used, ' || pg_size_pretty(pg_relation_size(indexrelid))
  FROM pg_stat_user_indexes s
  WHERE schemaname = 'public' AND idx_scan = 0 AND pg_relation_size(indexrelid) > 1024 * 1024
    AND NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indexrelid = s.indexrelid AND (i.indisunique OR i.indisprimary))

  -- 11. Tables without a primary key.
  UNION ALL
  SELECT 'MEDIUM', 'integrity', t, 'no primary key'
  FROM tbl WHERE NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = tbl.oid AND contype = 'p')

  -- 12. Data integrity: orphans and impossible values.
  UNION ALL
  SELECT 'MEDIUM', 'data', 'product_variants', count(*) || ' SKUs with negative stock'
  FROM product_variants WHERE stock_quantity < 0 HAVING count(*) > 0
  UNION ALL
  SELECT 'MEDIUM', 'data', 'product_variants', count(*) || ' SKUs reserving more than on hand'
  FROM product_variants WHERE coalesce(reserved_quantity, 0) > stock_quantity HAVING count(*) > 0
  UNION ALL
  SELECT 'MEDIUM', 'data', 'product_variants', count(*) || ' SKUs with price <= 0'
  FROM product_variants WHERE list_price <= 0 AND NOT is_archived HAVING count(*) > 0
  UNION ALL
  SELECT 'MEDIUM', 'data', 'product_variants', count(*) || ' duplicate SKU codes (case-insensitive): ' || string_agg(sku, ', ')
  FROM (SELECT min(sku) sku FROM product_variants GROUP BY lower(trim(sku)) HAVING count(*) > 1) d HAVING count(*) > 0
  UNION ALL
  SELECT 'LOW', 'data', 'product_categories', count(*) || ' links to a missing product'
  FROM product_categories pc WHERE NOT EXISTS (SELECT 1 FROM products p WHERE p.id = pc.product_id) HAVING count(*) > 0
  UNION ALL
  SELECT 'LOW', 'data', 'products', count(*) || ' active products with no live SKU'
  FROM products p WHERE is_active AND NOT EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND NOT v.is_archived) HAVING count(*) > 0
  UNION ALL
  SELECT 'LOW', 'data', 'products', count(*) || ' products in no category (not shown in shop menus)'
  FROM products p WHERE NOT EXISTS (SELECT 1 FROM product_categories pc WHERE pc.product_id = p.id) HAVING count(*) > 0
  UNION ALL
  SELECT 'LOW', 'data', 'categories', count(*) || ' categories whose parent no longer exists'
  FROM categories c WHERE parent_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM categories p WHERE p.id = c.parent_id) HAVING count(*) > 0
  UNION ALL
  SELECT 'MEDIUM', 'data', 'profiles', count(*) || ' auth users with no profile row'
  FROM auth.users u WHERE NOT EXISTS (SELECT 1 FROM profiles p WHERE p.id = u.id) HAVING count(*) > 0
  UNION ALL
  SELECT 'INFO', 'data', 'profiles', count(*) || ' accounts with role ' || role
  FROM profiles WHERE role IN ('admin', 'platform_owner') GROUP BY role

  -- 13. Size and housekeeping.
  UNION ALL
  SELECT 'INFO', 'size', relname, pg_size_pretty(pg_total_relation_size(relid)) || ', ' || n_live_tup || ' rows, ' || n_dead_tup || ' dead'
  FROM pg_stat_user_tables WHERE schemaname = 'public' AND pg_total_relation_size(relid) > 5 * 1024 * 1024
  UNION ALL
  SELECT 'INFO', 'size', 'notifications', count(*) || ' notifications older than 90 days (purge_old_notifications can remove them)'
  FROM notifications WHERE created_at < now() - interval '90 days' HAVING count(*) > 0
)
SELECT sev AS severity, area, item, detail
FROM f
ORDER BY array_position(ARRAY['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'], sev), area, item;
