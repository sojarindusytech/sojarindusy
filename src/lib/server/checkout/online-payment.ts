import "server-only";
import { isDeepStrictEqual } from "node:util";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkoutRequestError, placeCustomerOrder, type PlaceOrderInput } from "@/lib/server/checkout/place-order";
import { previewCheckout, sanitizePreviewItems, MAX_CHECKOUT_LINES } from "@/lib/server/checkout/preview";
import { orderErrorMessage } from "@/lib/server/checkout/messages";
import type { PriceChange } from "@/lib/server/checkout/cart";
import { recordGatewayPayment } from "@/lib/server/rpc";
import { issueRefund } from "@/lib/server/refunds";
import { notifyAll } from "@/lib/server/notifications";
import {
  captureRzpPayment,
  createRzpOrder,
  fetchRzpPayment,
  fromPaise,
  razorpayEnabled,
  razorpayKeyId,
  toPaise,
  verifyPaymentSignature,
} from "@/lib/server/razorpay";

/**
 * Online payment at checkout (Razorpay).
 *
 *   start    re-prices the cart, stores a payment_intent with everything place_order needs,
 *            and opens a Razorpay order for that amount. Nothing is reserved yet.
 *   confirm  (browser callback or webhook, whichever comes first; both are safe)
 *            checks the payment with Razorpay, stores the receipt, then places the order with
 *            the checkout attempt id, so a repeat returns the same order. If the order can't be
 *            placed any more (price, GST or coupon changed meanwhile) the money goes straight back.
 *
 * One intent = one cart = one Razorpay order, never rewritten: money paid for a cart can only become
 * an order for that cart. A payment becomes an order or a refund, never both (20261208_checkout_guards).
 */

type Db = ReturnType<typeof createAdminClient>;
const intents = (db: Db) => db.from("payment_intents" as never) as any;

export interface PaymentIntentRow {
  id: string;
  user_id: string;
  idempotency_key: string;
  checkout: Omit<PlaceOrderInput, "user" | "idempotencyKey"> & { email: string };
  amount: number | string;
  rzp_order_id: string | null;
  rzp_payment_id: string | null;
  status: "created" | "paid" | "order_placed" | "failed" | "refunded";
  payment_id: string | null;
  order_id: string | null;
  error: string | null;
}

/** Whether the customer pays online, and whether they may still choose to pay later on credit terms. */
export async function paymentOptionsFor(
  userId: string
): Promise<{ online: boolean; mustPayOnline: boolean; hasCredit: boolean; enforceCreditLimit: boolean }> {
  const online = razorpayEnabled();
  const { data } = await (createAdminClient().from("profiles") as any)
    .select("credit_limit, role")
    .eq("id", userId)
    .maybeSingle();
  const row = data as { credit_limit: number | null; role: string } | null;
  // Staff placing a test order are never forced through the gateway.
  const isStaff = row?.role === "admin" || row?.role === "platform_owner";
  const hasCredit = Number(row?.credit_limit ?? 0) > 0 || isStaff;
  // While online payment is off every order is a pay-later purchase order, with no limit to fall back from.
  return { online, mustPayOnline: online && !hasCredit, hasCredit, enforceCreditLimit: online && !isStaff };
}

export interface StartPaymentInput {
  items: { variantId: string; quantity: number; unitPrice: number; specifications?: Record<string, unknown> }[];
  shippingAddress: string;
  notes?: string | null;
  couponCode?: string | null;
  idempotencyKey: string;
}

export type StartPaymentOutcome =
  | {
      ok: true;
      /** The attempt already became an order (paid in another tab, or the webhook got there first). */
      orderNumber?: string;
      intentId: string;
      rzpOrderId: string;
      amountPaise: number;
      keyId: string;
    }
  | { ok: false; code: string; message: string; priceChanges?: PriceChange[] };

export async function startOnlinePayment(user: { id: string; email: string }, input: StartPaymentInput): Promise<StartPaymentOutcome> {
  if (!razorpayEnabled()) return { ok: false, code: "ONLINE_PAYMENT_OFF", message: "Online payment is not available right now." };
  const checkout: PaymentIntentRow["checkout"] = {
    items: (Array.isArray(input.items) ? input.items : []).map((i) => ({
      variantId: i?.variantId,
      quantity: i?.quantity,
      unitPrice: i?.unitPrice,
      specifications: i?.specifications,
    })),
    shippingAddress: String(input.shippingAddress ?? "").trim(),
    notes: input.notes?.trim() || null,
    couponCode: input.couponCode?.trim() || null,
    email: user.email,
  };
  // The exact rules the order will be checked with after payment.
  const invalid = checkoutRequestError({ ...checkout, idempotencyKey: input.idempotencyKey });
  if (invalid) return { ok: false, code: "INVALID_REQUEST", message: invalid };

  const db = createAdminClient();
  const newAttempt = { ok: false, code: "NEW_ATTEMPT_NEEDED", message: "Your order changed. Please try again." } as const;
  const { data: found } = await intents(db).select("*").eq("idempotency_key", input.idempotencyKey).maybeSingle();
  let intent = found as PaymentIntentRow | null;
  if (intent && intent.user_id !== user.id) return { ok: false, code: "INVALID_REQUEST", message: orderErrorMessage("INVALID_REQUEST") };
  if (intent?.status === "refunded") return newAttempt;

  // Already paid or placed: checked before the cart, whose coupon may now be used up by this very order.
  if (intent?.order_id) {
    const { data: order } = await (db.from("orders") as any).select("order_number").eq("id", intent.order_id).single();
    return { ok: true, orderNumber: order?.order_number, intentId: intent.id, rzpOrderId: intent.rzp_order_id ?? "", amountPaise: 0, keyId: "" };
  }
  if (intent?.payment_id) {
    // Money is in but the order isn't yet (the callback was lost): finish it now.
    const done = await confirmOnlinePayment({ rzpOrderId: intent.rzp_order_id ?? "", rzpPaymentId: intent.rzp_payment_id ?? "", trusted: true });
    if (!done.ok) return { ok: false, code: done.code, message: done.message };
    return { ok: true, orderNumber: done.orderNumber, intentId: intent.id, rzpOrderId: intent.rzp_order_id ?? "", amountPaise: 0, keyId: "" };
  }

  const items = sanitizePreviewItems(checkout.items);
  // A line the pricing would skip must not be in the order either.
  if (items.length !== checkout.items.length) return { ok: false, code: "INVALID_REQUEST", message: orderErrorMessage("INVALID_REQUEST") };
  if (items.length > MAX_CHECKOUT_LINES) return { ok: false, code: "INVALID_REQUEST", message: "Your cart has too many lines." };

  // Same checks place_order makes, before any money is taken.
  const preview = await previewCheckout({ userId: user.id, items, couponCode: input.couponCode });
  if (preview.unavailable.length > 0) {
    return { ok: false, code: "ITEM_UNAVAILABLE", message: orderErrorMessage("ITEM_UNAVAILABLE", { sku: preview.unavailable[0] }) };
  }
  if (preview.priceChanges.length > 0) {
    return { ok: false, code: "PRICE_CHANGED", message: orderErrorMessage("PRICE_CHANGED"), priceChanges: preview.priceChanges };
  }
  if (preview.belowMinimum.length > 0) {
    return { ok: false, code: "BELOW_MIN_ORDER_QUANTITY", message: orderErrorMessage("BELOW_MIN_ORDER_QUANTITY", preview.belowMinimum[0]) };
  }
  if (preview.orderValue < preview.minOrderValue) {
    return { ok: false, code: "BELOW_MIN_ORDER_VALUE", message: orderErrorMessage("BELOW_MIN_ORDER_VALUE", { min: preview.minOrderValue }) };
  }
  if (preview.couponError) return { ok: false, code: preview.couponError.code, message: preview.couponError.message };

  const amount = preview.totals.total;
  if (!(amount > 0)) return { ok: false, code: "INVALID_REQUEST", message: "Nothing to pay for this order." };

  // Same attempt with another cart or amount: the earlier Razorpay order may still be paid, so its cart
  // is kept and the browser starts a new attempt. (Round trip: jsonb drops undefined and reorders keys.)
  if (intent && (Number(intent.amount) !== amount || !isDeepStrictEqual(intent.checkout, JSON.parse(JSON.stringify(checkout))))) {
    return newAttempt;
  }
  if (intent?.rzp_order_id) {
    return { ok: true, intentId: intent.id, rzpOrderId: intent.rzp_order_id, amountPaise: toPaise(amount), keyId: razorpayKeyId() };
  }

  if (!intent) {
    const { data: created, error } = await intents(db)
      .insert({ user_id: user.id, idempotency_key: input.idempotencyKey, checkout, amount })
      .select("*")
      .single();
    if (error) throw error;
    intent = created as PaymentIntentRow;
  }

  const rzpOrder = await createRzpOrder(amount, intent.id, { intent_id: intent.id, user_id: user.id });
  const { data: linked, error: linkErr } = await intents(db)
    .update({ rzp_order_id: rzpOrder.id, updated_at: new Date().toISOString() })
    .eq("id", intent.id)
    .is("rzp_order_id", null)
    .select("id");
  if (linkErr) throw linkErr;
  if (!linked?.length) throw new Error("Another request already opened this payment."); // double click: the other one is shown

  return { ok: true, intentId: intent.id, rzpOrderId: rzpOrder.id, amountPaise: rzpOrder.amount, keyId: razorpayKeyId() };
}

export type ConfirmOutcome =
  | { ok: true; orderId: string; orderNumber: string }
  | { ok: false; code: string; message: string; refunded?: boolean };

/**
 * Turns a paid intent into an order. `trusted` = the caller already proved the event came from
 * Razorpay (signed webhook); otherwise the checkout signature must check out.
 */
export async function confirmOnlinePayment(params: {
  rzpOrderId: string;
  rzpPaymentId: string;
  signature?: string;
  trusted?: boolean;
  /** When set (browser callback), the intent must belong to this user. */
  userId?: string;
}): Promise<ConfirmOutcome> {
  const { rzpOrderId, rzpPaymentId } = params;
  if (!rzpOrderId || !rzpPaymentId) return { ok: false, code: "INVALID_REQUEST", message: "Payment details are missing." };
  if (!params.trusted && !verifyPaymentSignature(rzpOrderId, rzpPaymentId, params.signature ?? "")) {
    return { ok: false, code: "BAD_SIGNATURE", message: "We couldn't verify this payment. If money was taken, it will be confirmed shortly." };
  }

  const db = createAdminClient();
  const { data } = await intents(db).select("*").eq("rzp_order_id", rzpOrderId).maybeSingle();
  const intent = data as PaymentIntentRow | null;
  if (!intent || (params.userId && intent.user_id !== params.userId)) {
    return { ok: false, code: "INTENT_NOT_FOUND", message: "This payment does not match a checkout." };
  }

  if (intent.order_id) {
    const { data: order } = await (db.from("orders") as any).select("order_number").eq("id", intent.order_id).single();
    return { ok: true, orderId: intent.order_id, orderNumber: order?.order_number ?? "" };
  }
  if (intent.status === "refunded") {
    // Normally done already; sends it if the server stopped between deciding to refund and refunding.
    if (intent.payment_id) await refundUnplaced(intent, intent.payment_id, rzpPaymentId, "Order could not be placed.");
    return { ok: false, code: "REFUNDED", message: intent.error ?? "This payment was refunded.", refunded: true };
  }

  // Never trust the browser for the amount or status: ask Razorpay.
  let payment = await fetchRzpPayment(rzpPaymentId);
  if (payment.order_id !== rzpOrderId || payment.currency !== "INR" || payment.amount !== toPaise(Number(intent.amount))) {
    console.error("[confirmOnlinePayment] payment does not match intent", { intent: intent.id, rzpPaymentId });
    return { ok: false, code: "PAYMENT_MISMATCH", message: "This payment does not match your order total. Please contact us." };
  }
  if (payment.status === "authorized") payment = await captureRzpPayment(payment.id, payment.amount);
  if (payment.status !== "captured") {
    await intents(db).update({ status: "failed", error: payment.error_description ?? `Payment ${payment.status}`, updated_at: new Date().toISOString() })
      .eq("id", intent.id).is("payment_id", null);
    return { ok: false, code: "PAYMENT_NOT_CAPTURED", message: "The payment did not go through. You have not been charged." };
  }

  const receipt = await recordGatewayPayment(intent.id, payment.id, fromPaise(payment.amount));
  if (receipt.error) {
    console.error("[confirmOnlinePayment] receipt failed", intent.id, receipt.error.code);
    return { ok: false, code: "RECEIPT_FAILED", message: "Your payment was received but we couldn't finish the order. We'll confirm it shortly." };
  }

  const { checkout } = intent;
  const placed = await placeCustomerOrder({
    user: { id: intent.user_id, email: checkout.email },
    items: checkout.items,
    shippingAddress: checkout.shippingAddress,
    notes: checkout.notes,
    couponCode: checkout.couponCode,
    idempotencyKey: intent.idempotency_key,
  }, { paidAmount: fromPaise(payment.amount) });

  if (placed.ok) {
    await (db.from("orders") as any).update({ payment_mode: "online" }).eq("id", placed.orderId);
    await intents(db).update({ status: "order_placed", order_id: placed.orderId, error: null, updated_at: new Date().toISOString() }).eq("id", intent.id);
    return { ok: true, orderId: placed.orderId, orderNumber: placed.orderNumber };
  }

  // Paid, but the order can't be placed. The webhook and the browser both get here, and the other one may
  // have just placed it (which can be why this one was refused, e.g. a one-use coupon): an existing order wins.
  // Otherwise the payment is claimed for refund; from then on the database refuses an order for it.
  const { data: orderRow } = await (db.from("orders") as any)
    .select("id, order_number, total_amount")
    .eq("idempotency_key", intent.idempotency_key)
    .eq("user_id", intent.user_id)
    .maybeSingle();
  if (orderRow && toPaise(Number(orderRow.total_amount)) === payment.amount) {
    await intents(db).update({ status: "order_placed", order_id: orderRow.id, error: null, updated_at: new Date().toISOString() }).eq("id", intent.id);
    return { ok: true, orderId: orderRow.id, orderNumber: orderRow.order_number };
  }
  const { data: claimed, error: claimErr } = await intents(db)
    .update({ status: "refunded", error: placed.message, updated_at: new Date().toISOString() })
    .eq("id", intent.id)
    .is("order_id", null)
    .select("id");
  if (claimErr) throw claimErr;
  if (!claimed?.length) {
    const { data: now } = await intents(db).select("order_id").eq("id", intent.id).single();
    const { data: order } = await (db.from("orders") as any).select("order_number").eq("id", now?.order_id).single();
    return { ok: true, orderId: now?.order_id, orderNumber: order?.order_number ?? "" };
  }

  const message = await refundUnplaced(intent, receipt.data.id, payment.id, placed.message);
  return { ok: false, code: placed.code, message, refunded: true };
}

/** Sends back the whole payment of an intent that can't become an order. Safe to repeat. Returns the customer's message. */
async function refundUnplaced(intent: PaymentIntentRow, paymentId: string, rzpPaymentId: string, reason: string): Promise<string> {
  const db = createAdminClient();
  const amount = Number(intent.amount);
  const refund = await issueRefund(
    { request_id: intent.id, payment_id: paymentId, amount, reason: `Order could not be placed: ${reason}`, method: "razorpay" },
    null
  );
  // Razorpay can refuse a refund that was recorded fine.
  const sent = refund.ok && refund.refund.status !== "failed";
  const message = sent
    ? `${reason} Your payment of ₹${amount.toLocaleString("en-IN")} is being refunded to the original payment method.`
    : `${reason} Your payment of ₹${amount.toLocaleString("en-IN")} will be refunded; our team has been notified.`;
  if (refund.ok && !refund.created) return intent.error ?? message;
  await intents(db).update({ error: message, updated_at: new Date().toISOString() }).eq("id", intent.id);
  await notifyAll([
    {
      role: "admin",
      title: sent ? "Online payment refunded" : "Refund needed by hand",
      message: sent
        ? `An online payment of ₹${amount.toLocaleString("en-IN")} (${rzpPaymentId}) was refunded: ${reason}`
        : `Online payment ₹${amount.toLocaleString("en-IN")} (${rzpPaymentId}) could not become an order (${reason}) and the automatic refund failed: ${refund.ok ? refund.refund.error ?? "declined by Razorpay" : refund.message}`,
      type: "payment",
      link: "/admin/payments",
      metadata: { intent_id: intent.id, refund_id: refund.ok ? refund.refund.id : null },
    },
    { userId: intent.user_id, title: sent ? "Payment refunded" : "Payment will be refunded", message, type: "payment", link: "/dashboard/payments", metadata: { intent_id: intent.id } },
  ]);
  return message;
}
