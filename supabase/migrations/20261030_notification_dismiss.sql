-- ==============================================================================
-- Migration: 20261030_notification_dismiss
--
-- Lets a user remove notifications from their bell ("Remove", "Clear read", "Clear all").
-- A notification sent to one user is really deleted. A broadcast to a role is shared, so it
-- is only hidden for that user (notification_reads.dismissed); everyone else still sees it.
--
-- notifications_for / notifications_unread_count build the bell in the database: one query
-- each, already leaving out what the user has hidden and with each row's per-user read state.
-- ==============================================================================

ALTER TABLE public.notification_reads ADD COLUMN IF NOT EXISTS dismissed boolean NOT NULL DEFAULT false;

GRANT UPDATE ON public.notification_reads TO service_role;

CREATE OR REPLACE FUNCTION public.notifications_for(p_user uuid, p_roles text[], p_limit integer DEFAULT 40)
RETURNS TABLE (
  id uuid, user_id uuid, role text, title text, message text, type text, link text,
  is_read boolean, metadata jsonb, created_at timestamptz, updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT n.id, n.user_id, n.role, n.title, n.message, n.type, n.link,
         CASE WHEN n.user_id IS NOT NULL THEN n.is_read ELSE r.notification_id IS NOT NULL END AS is_read,
         n.metadata, n.created_at, n.updated_at
    FROM public.notifications n
    LEFT JOIN public.notification_reads r ON r.notification_id = n.id AND r.user_id = p_user
   WHERE (n.user_id = p_user OR n.role = ANY (p_roles))
     AND coalesce(r.dismissed, false) = false
   ORDER BY n.created_at DESC
   LIMIT least(greatest(coalesce(p_limit, 40), 1), 100);
$$;

CREATE OR REPLACE FUNCTION public.notifications_unread_count(p_user uuid, p_roles text[])
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (
    (SELECT count(*) FROM public.notifications WHERE user_id = p_user AND NOT is_read)
    + (SELECT count(*) FROM public.notifications n
        WHERE n.role = ANY (p_roles)
          AND NOT EXISTS (SELECT 1 FROM public.notification_reads r WHERE r.notification_id = n.id AND r.user_id = p_user))
  )::integer;
$$;

REVOKE ALL ON FUNCTION public.notifications_for(uuid, text[], integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notifications_unread_count(uuid, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.notifications_for(uuid, text[], integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.notifications_unread_count(uuid, text[]) TO service_role;

NOTIFY pgrst, 'reload schema';
