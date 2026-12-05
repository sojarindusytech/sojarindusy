-- =============================================================================
-- 20261205_razorpay.sql
-- Online payment through Razorpay, and refunds of money received.
-- =============================================================================
-- Requires 20261018_payments, 20261023_debit_note_terms_and_payments and 20261024_ledger.
-- Safe to run more than once.
--
--   orders.payment_mode        'credit' (pay later, as before) or 'online' (paid through Razorpay)
--   payment_intents            one row per online checkout attempt: the cart, the Razorpay order,
--                              and, once paid, the receipt and the order it became
--   record_gateway_payment()   stores the receipt for a captured Razorpay payment (an advance; there
--                              is no invoice yet). Called by the server only, no admin actor.
--   advance_applications       an order's advance matched to its invoice when the invoice is raised
--   apply_order_advance()      does that match (called right after the invoice is created)
--   invoice_payment_summary    paid now includes applied advances
--   refunds                    money sent back against a receipt (Razorpay, or recorded by hand)
--   record_refund()            validates and stores a refund (pending until Razorpay confirms)
--   set_refund_status()        pending -> processed | failed
--   order_payment_summary      per order: paid online, refunded, refundable
--   ledger                     voucher type 'refund': Dr Trade Receivables, Cr Bank, once processed
-- =============================================================================

BEGIN;

-- 1. Orders: how the customer pays -------------------------------------------------------------
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_mode text NOT NULL DEFAULT 'credit';
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_payment_mode_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_payment_mode_check CHECK (payment_mode IN ('credit', 'online'));

-- 2. Online checkout attempts ----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_intents (
  id              uuid          NOT NULL DEFAULT gen_random_uuid(),
  user_id         uuid          NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  -- The checkout attempt id: the same attempt reuses its intent, and the order it becomes.
  idempotency_key uuid          NOT NULL UNIQUE,
  -- What place_order needs later: items, shipping address, notes, coupon code, email.
  checkout        jsonb         NOT NULL,
  amount          numeric(14, 2) NOT NULL CHECK (amount > 0),
  currency        text          NOT NULL DEFAULT 'INR',
  rzp_order_id    text          UNIQUE,
  rzp_payment_id  text          UNIQUE,
  status          text          NOT NULL DEFAULT 'created'
                  CHECK (status IN ('created', 'paid', 'order_placed', 'failed', 'refunded')),
  payment_id      uuid          UNIQUE REFERENCES public.payments(id) ON DELETE RESTRICT,
  order_id        uuid          UNIQUE REFERENCES public.orders(id) ON DELETE RESTRICT,
  error           text,
  created_at      timestamptz   NOT NULL DEFAULT now(),
  updated_at      timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT payment_intents_pkey PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS idx_payment_intents_user ON public.payment_intents(user_id, created_at DESC);

-- 3. Receipt for a captured Razorpay payment ---------------------------------------------------------
-- Idempotent: the browser callback and the webhook may both arrive; the second gets the same receipt.
-- The money is an advance until the order's invoice is raised (apply_order_advance).
CREATE OR REPLACE FUNCTION public.record_gateway_payment(p_intent uuid, p_rzp_payment_id text, p_amount numeric)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_int    public.payment_intents;
  v_pay    public.payments;
  v_payer  text;
  v_number text;
  v_parts  text[];
  v_tries  integer := 0;
BEGIN
  SELECT * INTO v_int FROM public.payment_intents WHERE id = p_intent FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'INTENT_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;
  IF v_int.payment_id IS NOT NULL THEN
    SELECT * INTO v_pay FROM public.payments WHERE id = v_int.payment_id;
    RETURN to_jsonb(v_pay);
  END IF;
  IF nullif(btrim(coalesce(p_rzp_payment_id, '')), '') IS NULL OR p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE = 'P0001';
  END IF;

  SELECT coalesce(nullif(btrim(company_name), ''), nullif(btrim(first_name || ' ' || last_name), ''), 'Online customer')
    INTO v_payer FROM public.profiles WHERE id = v_int.user_id;

  LOOP
    v_number := public.next_receipt_number();
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.payments WHERE receipt_number = v_number);
    v_tries := v_tries + 1;
    IF v_tries >= 1000 THEN
      RAISE EXCEPTION 'DUPLICATE_RECEIPT_NUMBER' USING ERRCODE = 'P0001';
    END IF;
  END LOOP;
  v_parts := string_to_array(v_number, '/');

  INSERT INTO public.payments (
    request_id, receipt_number, receipt_fy, seq, numbering_mode, payment_date, amount, mode, reference,
    deposit_account, channel, source, user_id, payer_name, remarks, created_by
  ) VALUES (
    v_int.id, v_number, v_parts[array_length(v_parts, 1) - 1],
    nullif(v_parts[array_length(v_parts, 1)], '')::integer, 'auto',
    (now() AT TIME ZONE 'Asia/Kolkata')::date, round(p_amount, 2), 'payment_gateway', btrim(p_rzp_payment_id),
    NULL, 'ecom', 'gateway', v_int.user_id, v_payer, 'Razorpay online payment', NULL
  ) RETURNING * INTO v_pay;

  INSERT INTO public.payment_allocations (payment_id, kind, amount, note)
  VALUES (v_pay.id, 'advance', v_pay.amount, 'Online order payment');

  UPDATE public.payment_intents
     SET payment_id = v_pay.id, rzp_payment_id = btrim(p_rzp_payment_id),
         status = CASE WHEN status = 'created' OR status = 'failed' THEN 'paid' ELSE status END,
         updated_at = now()
   WHERE id = v_int.id;

  RETURN to_jsonb(v_pay);
END;
$$;

-- 4. Refunds ------------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.refunds (
  id              uuid          NOT NULL DEFAULT gen_random_uuid(),
  request_id      uuid          NOT NULL UNIQUE,
  refund_number   text          NOT NULL UNIQUE,
  payment_id      uuid          NOT NULL REFERENCES public.payments(id) ON DELETE RESTRICT,
  user_id         uuid          REFERENCES public.profiles(id) ON DELETE RESTRICT,
  order_id        uuid          REFERENCES public.orders(id) ON DELETE RESTRICT,
  credit_note_id  uuid          REFERENCES public.credit_notes(id) ON DELETE RESTRICT,
  amount          numeric(14, 2) NOT NULL CHECK (amount > 0),
  reason          text          NOT NULL CHECK (length(btrim(reason)) >= 3),
  -- 'razorpay' = sent back through the gateway; 'manual' = paid back outside (bank transfer, cheque).
  method          text          NOT NULL CHECK (method IN ('razorpay', 'manual')),
  rzp_refund_id   text          UNIQUE,
  status          text          NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processed', 'failed')),
  error           text,
  refund_date     date          NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Kolkata')::date),
  processed_at    timestamptz,
  created_by      uuid          REFERENCES auth.users(id),
  created_at      timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT refunds_pkey PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS idx_refunds_payment ON public.refunds(payment_id);
CREATE INDEX IF NOT EXISTS idx_refunds_order ON public.refunds(order_id);
CREATE INDEX IF NOT EXISTS idx_refunds_user ON public.refunds(user_id);

-- A refund is never deleted or edited; only pending -> processed | failed (with the gateway id / error).
CREATE OR REPLACE FUNCTION public.protect_refund()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'REFUND_IMMUTABLE' USING ERRCODE = 'P0001';
  END IF;
  IF OLD.status = 'pending' AND NEW.status IN ('pending', 'processed', 'failed')
     AND (to_jsonb(NEW) - 'status' - 'rzp_refund_id' - 'error' - 'processed_at')
       = (to_jsonb(OLD) - 'status' - 'rzp_refund_id' - 'error' - 'processed_at') THEN
    RETURN NEW;
  END IF;
  IF OLD.status = NEW.status AND to_jsonb(NEW) = to_jsonb(OLD) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'REFUND_IMMUTABLE' USING ERRCODE = 'P0001';
END;
$$;
DROP TRIGGER IF EXISTS protect_refund ON public.refunds;
CREATE TRIGGER protect_refund BEFORE UPDATE OR DELETE ON public.refunds
  FOR EACH ROW EXECUTE FUNCTION public.protect_refund();

-- Input: { "request_id": uuid, "payment_id": uuid, "amount": n, "reason": text, "method": "razorpay"|"manual",
--          "order_id": uuid|null, "credit_note_id": uuid|null }
-- p_actor NULL = the system (an online payment whose order could not be placed); otherwise an admin.
-- Returns { refund: row, created: boolean }. A retry with the same request_id returns the same refund.
-- Errors: ADMIN_REQUIRED, INVALID_REQUEST, PAYMENT_NOT_FOUND, PAYMENT_NOT_REFUNDABLE, OVER_REFUNDED.
CREATE OR REPLACE FUNCTION public.record_refund(p_input jsonb, p_actor uuid)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_req     uuid;
  v_amount  numeric(14, 2);
  v_method  text := p_input ->> 'method';
  v_reason  text := btrim(coalesce(p_input ->> 'reason', ''));
  v_pay     public.payments;
  v_done    numeric;
  v_ref     public.refunds;
  v_number  text;
BEGIN
  IF p_actor IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_actor AND role IN ('admin', 'platform_owner')) THEN
    RAISE EXCEPTION 'ADMIN_REQUIRED' USING ERRCODE = 'P0001';
  END IF;
  BEGIN
    v_req    := (p_input ->> 'request_id')::uuid;
    v_amount := (p_input ->> 'amount')::numeric(14, 2);
  EXCEPTION WHEN data_exception THEN
    RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE = 'P0001';
  END;
  IF v_req IS NULL OR v_amount IS NULL OR v_amount <= 0 OR length(v_reason) < 3
     OR v_method IS NULL OR v_method NOT IN ('razorpay', 'manual') THEN
    RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_ref FROM public.refunds WHERE request_id = v_req;
  IF FOUND THEN
    RETURN jsonb_build_object('refund', to_jsonb(v_ref), 'created', false);
  END IF;

  -- Locked, so two refunds of the same receipt cannot both pass the limit.
  SELECT * INTO v_pay FROM public.payments WHERE id = (p_input ->> 'payment_id')::uuid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PAYMENT_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;
  IF v_pay.status <> 'received' OR (v_method = 'razorpay' AND v_pay.source <> 'gateway') THEN
    RAISE EXCEPTION 'PAYMENT_NOT_REFUNDABLE' USING ERRCODE = 'P0001';
  END IF;

  SELECT coalesce(sum(amount), 0) INTO v_done FROM public.refunds WHERE payment_id = v_pay.id AND status <> 'failed';
  IF v_amount > v_pay.amount - v_done THEN
    RAISE EXCEPTION 'OVER_REFUNDED' USING ERRCODE = 'P0001',
      DETAIL = jsonb_build_object('refundable', v_pay.amount - v_done, 'requested', v_amount)::text;
  END IF;

  v_number := public.next_document_number('RFD');

  INSERT INTO public.refunds (request_id, refund_number, payment_id, user_id, order_id, credit_note_id, amount, reason,
                              method, status, processed_at, created_by)
  VALUES (v_req, v_number, v_pay.id, v_pay.user_id,
          nullif(p_input ->> 'order_id', '')::uuid, nullif(p_input ->> 'credit_note_id', '')::uuid,
          v_amount, v_reason, v_method,
          -- Money paid back by hand has already left: it is processed as soon as it is recorded.
          CASE WHEN v_method = 'manual' THEN 'processed' ELSE 'pending' END,
          CASE WHEN v_method = 'manual' THEN now() END,
          p_actor)
  RETURNING * INTO v_ref;

  RETURN jsonb_build_object('refund', to_jsonb(v_ref), 'created', true);
END;
$$;

-- Gateway outcome. Repeating the same outcome is a no-op; processed and failed are final.
CREATE OR REPLACE FUNCTION public.set_refund_status(p_id uuid, p_status text, p_rzp_refund_id text, p_error text)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_ref public.refunds;
BEGIN
  IF p_status NOT IN ('pending', 'processed', 'failed') THEN
    RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE = 'P0001';
  END IF;
  SELECT * INTO v_ref FROM public.refunds WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'REFUND_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;
  IF v_ref.status <> 'pending' THEN
    RETURN to_jsonb(v_ref);
  END IF;
  UPDATE public.refunds
     SET status = p_status,
         rzp_refund_id = coalesce(nullif(btrim(coalesce(p_rzp_refund_id, '')), ''), rzp_refund_id),
         error = CASE WHEN p_status = 'failed' THEN left(coalesce(p_error, 'Refund failed'), 500) END,
         processed_at = CASE WHEN p_status = 'processed' THEN now() END
   WHERE id = p_id
  RETURNING * INTO v_ref;
  RETURN to_jsonb(v_ref);
END;
$$;

-- 5. Advance matched to the order's invoice ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.advance_applications (
  id          uuid          NOT NULL DEFAULT gen_random_uuid(),
  payment_id  uuid          NOT NULL REFERENCES public.payments(id) ON DELETE RESTRICT,
  invoice_id  uuid          NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  amount      numeric(14, 2) NOT NULL CHECK (amount > 0),
  created_at  timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT advance_applications_pkey PRIMARY KEY (id),
  CONSTRAINT advance_applications_once UNIQUE (payment_id, invoice_id)
);
CREATE INDEX IF NOT EXISTS idx_advance_applications_invoice ON public.advance_applications(invoice_id);

-- Per invoice: paid = receipts allocated to it + advances applied to it (receipts not cancelled).
CREATE OR REPLACE VIEW public.invoice_payment_summary
WITH (security_invoker = true) AS
SELECT i.id AS invoice_id,
       i.total_amount AS total,
       x.paid,
       i.total_amount - x.paid AS balance,
       CASE
         WHEN i.status = 'cancelled' THEN 'cancelled'
         WHEN x.paid <= 0 THEN 'unpaid'
         WHEN x.paid >= i.total_amount THEN 'paid'
         ELSE 'partial'
       END AS payment_status
  FROM public.invoices i
  CROSS JOIN LATERAL (
    SELECT coalesce((SELECT sum(a.amount) FROM public.payment_allocations a
                       JOIN public.payments p ON p.id = a.payment_id
                      WHERE a.invoice_id = i.id AND p.status = 'received'), 0)
         + coalesce((SELECT sum(ap.amount) FROM public.advance_applications ap
                       JOIN public.payments p ON p.id = ap.payment_id
                      WHERE ap.invoice_id = i.id AND p.status = 'received'), 0) AS paid
  ) x;
GRANT SELECT ON public.invoice_payment_summary TO authenticated, service_role;

-- An invoice is never paid more than its total, whichever way the money arrives.
CREATE OR REPLACE FUNCTION public.check_invoice_not_overpaid()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_bal numeric;
BEGIN
  IF NEW.invoice_id IS NULL THEN
    RETURN NULL;
  END IF;
  SELECT balance INTO v_bal FROM public.invoice_payment_summary WHERE invoice_id = NEW.invoice_id;
  IF v_bal < 0 THEN
    RAISE EXCEPTION 'OVER_ALLOCATED' USING ERRCODE = 'P0001',
      DETAIL = jsonb_build_object('invoice_id', NEW.invoice_id, 'balance', v_bal)::text;
  END IF;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS check_invoice_not_overpaid ON public.payment_allocations;
CREATE TRIGGER check_invoice_not_overpaid AFTER INSERT ON public.payment_allocations
  FOR EACH ROW EXECUTE FUNCTION public.check_invoice_not_overpaid();
DROP TRIGGER IF EXISTS check_invoice_not_overpaid ON public.advance_applications;
CREATE TRIGGER check_invoice_not_overpaid AFTER INSERT ON public.advance_applications
  FOR EACH ROW EXECUTE FUNCTION public.check_invoice_not_overpaid();

-- Applies the online payment(s) of the invoice's order to it, up to the invoice balance.
-- What is still available of a receipt = its advance - already applied - refunded (not failed).
-- Safe to call again: it only applies what is still open. Returns the amount applied now.
CREATE OR REPLACE FUNCTION public.apply_order_advance(p_invoice_id uuid)
RETURNS numeric
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_inv     public.invoices;
  v_balance numeric;
  v_total   numeric := 0;
  r         record;
  v_use     numeric;
BEGIN
  SELECT * INTO v_inv FROM public.invoices WHERE id = p_invoice_id FOR UPDATE;
  IF NOT FOUND OR v_inv.status <> 'issued' OR v_inv.order_id IS NULL THEN
    RETURN 0;
  END IF;
  SELECT balance INTO v_balance FROM public.invoice_payment_summary WHERE invoice_id = v_inv.id;

  FOR r IN
    SELECT p.id,
           (SELECT coalesce(sum(a.amount), 0) FROM public.payment_allocations a
             WHERE a.payment_id = p.id AND a.kind = 'advance')
         - (SELECT coalesce(sum(ap.amount), 0) FROM public.advance_applications ap WHERE ap.payment_id = p.id)
         - (SELECT coalesce(sum(rf.amount), 0) FROM public.refunds rf
             WHERE rf.payment_id = p.id AND rf.status <> 'failed') AS available
      FROM public.payment_intents pi
      JOIN public.payments p ON p.id = pi.payment_id
     WHERE pi.order_id = v_inv.order_id AND p.status = 'received'
     ORDER BY p.created_at
     FOR UPDATE OF p
  LOOP
    EXIT WHEN v_balance <= 0;
    v_use := least(r.available, v_balance);
    CONTINUE WHEN v_use <= 0;
    INSERT INTO public.advance_applications (payment_id, invoice_id, amount)
    VALUES (r.id, v_inv.id, v_use)
    ON CONFLICT (payment_id, invoice_id) DO UPDATE SET amount = public.advance_applications.amount + EXCLUDED.amount;
    v_balance := v_balance - v_use;
    v_total := v_total + v_use;
  END LOOP;
  RETURN v_total;
END;
$$;

-- 6. Per order: online money in and out -----------------------------------------------------------------
CREATE OR REPLACE VIEW public.order_payment_summary
WITH (security_invoker = true) AS
SELECT pi.order_id,
       pi.payment_id,
       p.receipt_number,
       p.reference AS rzp_payment_id,
       p.amount AS paid,
       coalesce((SELECT sum(rf.amount) FROM public.refunds rf
                  WHERE rf.payment_id = p.id AND rf.status = 'processed'), 0) AS refunded,
       coalesce((SELECT sum(rf.amount) FROM public.refunds rf
                  WHERE rf.payment_id = p.id AND rf.status = 'pending'), 0) AS refund_pending,
       p.amount - coalesce((SELECT sum(rf.amount) FROM public.refunds rf
                             WHERE rf.payment_id = p.id AND rf.status <> 'failed'), 0) AS refundable
  FROM public.payment_intents pi
  JOIN public.payments p ON p.id = pi.payment_id AND p.status = 'received'
 WHERE pi.order_id IS NOT NULL;
GRANT SELECT ON public.order_payment_summary TO authenticated, service_role;

-- 7. Ledger: a processed refund pays the customer back ------------------------------------------------------
ALTER TABLE public.ledger_entries DROP CONSTRAINT IF EXISTS ledger_entries_voucher_type_check;
ALTER TABLE public.ledger_entries
  ADD CONSTRAINT ledger_entries_voucher_type_check CHECK (voucher_type IN ('invoice', 'credit_note', 'debit_note',
    'receipt', 'refund', 'supplier_payment', 'journal', 'opening'));

CREATE OR REPLACE FUNCTION public.ledger_sync_refund(p_id uuid, p_actor uuid DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  rf public.refunds;
  p  public.payments;
BEGIN
  SELECT * INTO rf FROM public.refunds WHERE id = p_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  SELECT * INTO p FROM public.payments WHERE id = rf.payment_id;
  PERFORM public.ledger_sync(
    'refund', rf.id, rf.refund_number, rf.refund_date, rf.user_id,
    'Refund ' || rf.refund_number || ' against receipt ' || p.receipt_number
      || coalesce(', ref ' || nullif(btrim(rf.rzp_refund_id), ''), '') || ': ' || rf.reason,
    CASE WHEN rf.status = 'processed' THEN jsonb_build_array(
      public.ledger_line_json(public.ledger_account_id('receivables'), rf.user_id, rf.amount, rf.refund_number, 'on_account'),
      public.ledger_line_json(public.ledger_money_account(p.deposit_account, p.mode), NULL, -rf.amount)) END,
    coalesce(p_actor, rf.created_by), 'Refund failed');
END;
$$;

CREATE OR REPLACE FUNCTION public.ledger_on_refund()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.ledger_sync_refund(NEW.id, auth.uid());
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS ledger_refund ON public.refunds;
CREATE TRIGGER ledger_refund AFTER INSERT OR UPDATE ON public.refunds
  FOR EACH ROW EXECUTE FUNCTION public.ledger_on_refund();

-- 8. Access ---------------------------------------------------------------------------------------------------
ALTER TABLE public.payment_intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advance_applications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.payment_intents, public.refunds, public.advance_applications FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.payment_intents TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.refunds TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.advance_applications TO service_role;
GRANT SELECT ON public.payment_intents, public.refunds, public.advance_applications TO authenticated;

DROP POLICY IF EXISTS payment_intents_service ON public.payment_intents;
DROP POLICY IF EXISTS payment_intents_own ON public.payment_intents;
DROP POLICY IF EXISTS refunds_service ON public.refunds;
DROP POLICY IF EXISTS refunds_own ON public.refunds;
DROP POLICY IF EXISTS advance_applications_service ON public.advance_applications;
DROP POLICY IF EXISTS advance_applications_own ON public.advance_applications;
CREATE POLICY payment_intents_service ON public.payment_intents FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY payment_intents_own ON public.payment_intents FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY refunds_service ON public.refunds FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY refunds_own ON public.refunds FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY advance_applications_service ON public.advance_applications FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY advance_applications_own ON public.advance_applications FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.payments p WHERE p.id = advance_applications.payment_id AND p.user_id = auth.uid()));

REVOKE ALL ON FUNCTION public.record_gateway_payment(uuid, text, numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_refund(jsonb, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_refund_status(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.apply_order_advance(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_gateway_payment(uuid, text, numeric) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_refund(jsonb, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.set_refund_status(uuid, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.apply_order_advance(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.ledger_sync_refund(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.ledger_on_refund() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.protect_refund() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.check_invoice_not_overpaid() FROM PUBLIC, anon, authenticated, service_role;

COMMIT;
