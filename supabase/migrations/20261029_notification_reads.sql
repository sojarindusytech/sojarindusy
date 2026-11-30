-- ==============================================================================
-- Migration: 20261029_notification_reads
--
-- 1. Signed-in users could UPDATE whole notification rows they can see (the policy did not
--    limit columns), so anyone holding the public anon key could rewrite the title, message
--    or link of a notification broadcast to every customer / admin. Users now get no write
--    access at all: marking read goes through the server, which checks ownership.
-- 2. A notification broadcast to a role had ONE is_read flag shared by everyone in that role:
--    one admin opening it marked it read for all admins. Read state for broadcasts is now per
--    user (notification_reads). Notifications sent to one user keep using is_read.
-- 3. purge_old_notifications(): optional clean-up of old notifications.
-- ==============================================================================

DROP POLICY IF EXISTS "Users can update read status on own notifications" ON public.notifications;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.notifications FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.notification_reads (
  notification_id uuid        NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
  user_id         uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  read_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT notification_reads_pkey PRIMARY KEY (notification_id, user_id)
);
CREATE INDEX IF NOT EXISTS notification_reads_user_idx ON public.notification_reads (user_id);

ALTER TABLE public.notification_reads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.notification_reads FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.notification_reads TO service_role;

-- Broadcast lists and counts per role, newest first.
CREATE INDEX IF NOT EXISTS idx_notifications_role_created ON public.notifications (role, created_at DESC) WHERE role IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON public.notifications (user_id, created_at DESC) WHERE user_id IS NOT NULL;

-- Removes read direct notifications and all broadcasts older than p_days. Returns how many.
-- Not scheduled here: run it by hand, or from pg_cron, e.g.
--   SELECT cron.schedule('purge-notifications', '0 3 * * *', 'SELECT public.purge_old_notifications(90)');
CREATE OR REPLACE FUNCTION public.purge_old_notifications(p_days integer DEFAULT 90)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_count integer;
BEGIN
  IF p_days IS NULL OR p_days < 7 THEN
    RAISE EXCEPTION 'KEEP_AT_LEAST_7_DAYS' USING ERRCODE = 'P0001';
  END IF;
  DELETE FROM public.notifications
   WHERE created_at < now() - make_interval(days => p_days)
     AND (role IS NOT NULL OR is_read);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;
REVOKE ALL ON FUNCTION public.purge_old_notifications(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_old_notifications(integer) TO service_role;

NOTIFY pgrst, 'reload schema';
