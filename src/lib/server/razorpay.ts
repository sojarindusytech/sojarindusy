import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Razorpay REST client (https://razorpay.com/docs/api/). Plain fetch with Basic auth, no SDK.
 * Amounts cross this boundary in rupees; Razorpay works in paise.
 *
 * Online payment switches itself on when RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are set.
 * Until then checkout keeps the pay-later purchase order flow and refunds can only be recorded by hand.
 */
const API = "https://api.razorpay.com/v1";

export function razorpayEnabled(): boolean {
  return !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

/** Public key id, handed to Checkout.js in the browser. */
export function razorpayKeyId(): string {
  return process.env.RAZORPAY_KEY_ID ?? "";
}

export const toPaise = (rupees: number) => Math.round(rupees * 100);
export const fromPaise = (paise: number) => Math.round(paise) / 100;

export class RazorpayError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
  }
}

async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const id = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!id || !secret) throw new RazorpayError("Razorpay is not configured.", 503);

  const res = await fetch(API + path, {
    method,
    headers: {
      Authorization: "Basic " + Buffer.from(`${id}:${secret}`).toString("base64"),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const json = (await res.json().catch(() => ({}))) as { error?: { description?: string; code?: string } } & T;
  if (!res.ok) {
    throw new RazorpayError(json.error?.description || `Razorpay request failed (${res.status}).`, res.status, json.error?.code);
  }
  return json;
}

export interface RzpOrder {
  id: string;
  amount: number;
  currency: string;
  status: "created" | "attempted" | "paid";
}

export interface RzpPayment {
  id: string;
  order_id: string | null;
  amount: number;
  currency: string;
  status: "created" | "authorized" | "captured" | "refunded" | "failed";
  method?: string;
  error_description?: string | null;
}

export interface RzpRefund {
  id: string;
  payment_id: string;
  amount: number;
  status: "pending" | "processed" | "failed";
  notes?: Record<string, string>;
}

export const createRzpOrder = (amountRupees: number, receipt: string, notes: Record<string, string>) =>
  call<RzpOrder>("POST", "/orders", { amount: toPaise(amountRupees), currency: "INR", receipt: receipt.slice(0, 40), notes });

export const fetchRzpPayment = (paymentId: string) => call<RzpPayment>("GET", `/payments/${encodeURIComponent(paymentId)}`);

/** Only needed when the account does not auto-capture; capturing a captured payment is refused, so check first. */
export const captureRzpPayment = (paymentId: string, amountPaise: number) =>
  call<RzpPayment>("POST", `/payments/${encodeURIComponent(paymentId)}/capture`, { amount: amountPaise, currency: "INR" });

export const createRzpRefund = (paymentId: string, amountRupees: number, notes: Record<string, string>) =>
  call<RzpRefund>("POST", `/payments/${encodeURIComponent(paymentId)}/refund`, {
    amount: toPaise(amountRupees),
    speed: "normal",
    notes,
  });

function safeEqualHex(expected: string, given: string): boolean {
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(given ?? "", "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Checkout success handler: signature = HMAC_SHA256(order_id|payment_id, key secret). */
export function verifyPaymentSignature(orderId: string, paymentId: string, signature: string): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return false;
  const expected = createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
  return safeEqualHex(expected, signature);
}

/** Webhook: X-Razorpay-Signature = HMAC_SHA256(raw body, webhook secret). */
export function verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeEqualHex(expected, signature);
}
