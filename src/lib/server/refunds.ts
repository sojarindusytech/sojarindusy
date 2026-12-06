import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { recordRefund, setRefundStatus, type RecordRefundPayload, type RefundRow } from "@/lib/server/rpc";
import { createRzpRefund, RazorpayError } from "@/lib/server/razorpay";
import type { DbAppError } from "@/lib/server/db-error";

const inr = (n: unknown) => `₹${(Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function refundErrorMessage(error: DbAppError): string {
  switch (error.code) {
    case "OVER_REFUNDED":
      return `Only ${inr(error.detail.refundable)} of this payment can still be refunded.`;
    case "PAYMENT_NOT_REFUNDABLE":
      return "This receipt can't be refunded through Razorpay (it is cancelled or was not an online payment).";
    case "PAYMENT_NOT_FOUND":
      return "Receipt not found.";
    case "ADMIN_REQUIRED":
      return "Administrator access required.";
    case "INVALID_REQUEST":
      return "Enter an amount and a reason (at least 3 characters).";
    case "BOOKS_LOCKED":
      return "The books are locked for this date. Unlock them in Sales Settings to record the refund.";
    default:
      return "The refund could not be recorded. Please try again.";
  }
}

export type IssueRefundOutcome =
  | { ok: true; refund: RefundRow; created: boolean }
  | { ok: false; message: string };

/**
 * Records a refund, then (method 'razorpay') sends it to Razorpay. Idempotent on request_id:
 * only the call that created the row talks to Razorpay, so a retry never refunds twice.
 *
 * Razorpay answers pending / processed / failed; a pending refund is settled later by the
 * refund.processed / refund.failed webhook (matched by notes.refund_id).
 */
export async function issueRefund(payload: RecordRefundPayload, actorId: string | null): Promise<IssueRefundOutcome> {
  const { data, error } = await recordRefund(payload, actorId);
  if (error) return { ok: false, message: refundErrorMessage(error) };

  let refund = data.refund;
  if (!data.created || refund.method !== "razorpay" || refund.status !== "pending") {
    return { ok: true, refund, created: data.created };
  }

  const { data: pay } = await (createAdminClient().from("payments") as any)
    .select("reference")
    .eq("id", refund.payment_id)
    .single();
  const rzpPaymentId = (pay as { reference: string | null } | null)?.reference;

  try {
    if (!rzpPaymentId) throw new RazorpayError("The receipt has no Razorpay payment id.", 400);
    const rz = await createRzpRefund(rzpPaymentId, Number(refund.amount), {
      refund_id: refund.id,
      refund_number: refund.refund_number,
    });
    const status = rz.status === "processed" ? "processed" : rz.status === "failed" ? "failed" : "pending";
    const updated = await setRefundStatus(refund.id, status, rz.id, status === "failed" ? "Razorpay declined the refund." : null);
    if (updated.data) refund = updated.data;
  } catch (err) {
    // A clear refusal (4xx) means no money moved: fail the refund so the amount is free again.
    // A timeout or 5xx is ambiguous: leave it pending for the webhook to settle.
    if (err instanceof RazorpayError && err.status >= 400 && err.status < 500) {
      const updated = await setRefundStatus(refund.id, "failed", null, err.message);
      if (updated.data) refund = updated.data;
    } else {
      console.error("[issueRefund] Razorpay call failed; refund left pending", refund.refund_number, err);
    }
  }
  return { ok: true, refund, created: true };
}
