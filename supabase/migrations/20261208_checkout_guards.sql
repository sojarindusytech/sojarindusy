-- =============================================================================
-- 20261208_checkout_guards.sql
-- Checkout rules that must hold even when two requests run at the same time.
-- =============================================================================
-- Requires 20261024_ledger and 20261205_razorpay. Run before switching Razorpay on.
-- Safe to run more than once.
--
--   orders_check_payment    an order paid online must cost exactly what was paid, and a payment
--                           that is being refunded can no longer become an order
--   orders_link_payment     links the order to its payment in the same transaction
--   place_credit_order()    place_order() for pay-later orders, refused over the credit limit
-- =============================================================================

BEGIN;

-- 1. Paid orders ---------------------------------------------------------------------------------
-- The intent row is locked here and by the refund (which sets status 'refunded' only while there is
-- no order), so a payment ends up as an order or as a refund, never both.
CREATE OR REPLACE FUNCTION public.orders_check_payment()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_int public.payment_intents;
BEGIN
  SELECT * INTO v_int FROM public.payment_intents WHERE idempotency_key = NEW.idempotency_key FOR UPDATE;
  IF NOT FOUND THEN
    RETURN NEW;
  END IF;
  IF v_int.user_id IS DISTINCT FROM NEW.user_id THEN
    RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE = 'P0001';
  END IF;
  IF v_int.status = 'refunded' THEN
    RAISE EXCEPTION 'PAYMENT_REFUNDED' USING ERRCODE = 'P0001';
  END IF;
  IF v_int.payment_id IS NOT NULL THEN
    IF v_int.amount <> NEW.total_amount THEN
      RAISE EXCEPTION 'PAYMENT_TOTAL_MISMATCH' USING ERRCODE = 'P0001',
        DETAIL = jsonb_build_object('paid', v_int.amount, 'total', NEW.total_amount)::text;
    END IF;
    NEW.payment_mode := 'online';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS orders_check_payment ON public.orders;
CREATE TRIGGER orders_check_payment BEFORE INSERT ON public.orders
  FOR EACH ROW WHEN (NEW.idempotency_key IS NOT NULL) EXECUTE FUNCTION public.orders_check_payment();

CREATE OR REPLACE FUNCTION public.orders_link_payment()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  UPDATE public.payment_intents
     SET order_id = NEW.id, status = 'order_placed', error = NULL, updated_at = now()
   WHERE idempotency_key = NEW.idempotency_key AND payment_id IS NOT NULL AND order_id IS NULL;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS orders_link_payment ON public.orders;
CREATE TRIGGER orders_link_payment AFTER INSERT ON public.orders
  FOR EACH ROW WHEN (NEW.idempotency_key IS NOT NULL) EXECUTE FUNCTION public.orders_link_payment();

-- 2. Credit limit ----------------------------------------------------------------------------------
-- Credit in use = what the customer owes in the ledger (invoices and debit notes, less receipts, credit
-- notes and advances) + open orders that have no invoice yet.
-- place_order() holds a per-customer lock until commit, so parallel orders are counted one by one.
-- An order over the limit is rolled back completely (number, stock, coupon).
CREATE OR REPLACE FUNCTION public.place_credit_order(p_order jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_result jsonb := public.place_order(p_order);
  v_user   uuid  := (p_order ->> 'user_id')::uuid;
  v_limit  numeric;
  v_used   numeric;
BEGIN
  IF (v_result ->> 'replayed')::boolean THEN
    RETURN v_result;
  END IF;

  SELECT coalesce(credit_limit, 0) INTO v_limit FROM public.profiles WHERE id = v_user;

  SELECT coalesce((SELECT sum(l.debit - l.credit)
                     FROM public.ledger_lines l
                     JOIN public.ledger_accounts a ON a.id = l.account_id
                    WHERE a.kind = 'receivable' AND l.party_id = v_user), 0)
       + coalesce((SELECT sum(o.total_amount)
                     FROM public.orders o
                    WHERE o.user_id = v_user
                      AND o.status IN ('pending', 'confirmed', 'processing', 'shipped')
                      AND NOT EXISTS (SELECT 1 FROM public.invoices i WHERE i.order_id = o.id AND i.status <> 'cancelled')), 0)
    INTO v_used;

  IF v_used > v_limit THEN
    RAISE EXCEPTION 'CREDIT_LIMIT_EXCEEDED' USING ERRCODE = 'P0001',
      DETAIL = jsonb_build_object(
        'limit', v_limit,
        'available', greatest(v_limit - (v_used - (v_result ->> 'total_amount')::numeric), 0))::text;
  END IF;
  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.place_credit_order(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.place_credit_order(jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.orders_check_payment() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.orders_link_payment() FROM PUBLIC, anon, authenticated;

COMMIT;
