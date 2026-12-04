-- ==============================================================================
-- Migration: 20261101_db_audit_fixes
-- Fixes from the live database audit (supabase/db_audit.sql). Safe to run again.
-- ==============================================================================

-- 1. Functions that only run as triggers: nobody should call them through the API.
--    (Triggers still fire: EXECUTE is checked when a trigger is created, not when it runs.)
DO $$
DECLARE f regprocedure;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('handle_new_user', 'rls_auto_enable')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
  END LOOP;
END $$;

-- 2. is_platform_owner() is used by the profiles read policy, so it stays callable,
--    but a SECURITY DEFINER function must not depend on the caller's search_path.
DO $$
DECLARE f regprocedure;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'is_platform_owner'
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public', f);
  END LOOP;
END $$;

-- 3. product_categories had no foreign key to products, so deleted products left
--    category links behind (the shop then counted products that do not exist).
DELETE FROM public.product_categories pc
WHERE NOT EXISTS (SELECT 1 FROM public.products p WHERE p.id = pc.product_id);

ALTER TABLE public.product_categories DROP CONSTRAINT IF EXISTS product_categories_product_id_fkey;
ALTER TABLE public.product_categories
  ADD CONSTRAINT product_categories_product_id_fkey FOREIGN KEY (product_id)
    REFERENCES public.products(id) ON DELETE CASCADE;

-- 4. Indexes for foreign keys (joins and deletes of the referenced rows scan otherwise).
CREATE INDEX IF NOT EXISTS idx_coupons_created_by               ON public.coupons (created_by);
CREATE INDEX IF NOT EXISTS idx_credit_notes_created_by          ON public.credit_notes (created_by);
CREATE INDEX IF NOT EXISTS idx_debit_notes_created_by           ON public.debit_notes (created_by);
CREATE INDEX IF NOT EXISTS idx_inventory_logs_created_by        ON public.inventory_logs (created_by);
CREATE INDEX IF NOT EXISTS idx_invoices_created_by              ON public.invoices (created_by);
CREATE INDEX IF NOT EXISTS idx_ledger_entries_created_by        ON public.ledger_entries (created_by);
CREATE INDEX IF NOT EXISTS idx_ledger_entries_reversed_by       ON public.ledger_entries (reversed_by);
CREATE INDEX IF NOT EXISTS idx_order_admin_notes_updated_by     ON public.order_admin_notes (updated_by);
CREATE INDEX IF NOT EXISTS idx_payments_created_by              ON public.payments (created_by);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_product_id       ON public.purchase_orders (product_id);
CREATE INDEX IF NOT EXISTS idx_quote_status_history_changed_by  ON public.quote_status_history (changed_by);
CREATE INDEX IF NOT EXISTS idx_quotes_created_by                ON public.quotes (created_by);
CREATE INDEX IF NOT EXISTS idx_sales_settings_po_manufacturer   ON public.sales_settings (po_manufacturer_id);
CREATE INDEX IF NOT EXISTS idx_supplier_payments_created_by     ON public.supplier_payments (created_by);
CREATE INDEX IF NOT EXISTS idx_supplier_payments_paid_from      ON public.supplier_payments (paid_from_account_id);

NOTIFY pgrst, 'reload schema';
