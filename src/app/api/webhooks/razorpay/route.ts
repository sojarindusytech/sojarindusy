import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyWebhookSignature } from "@/lib/server/razorpay";
import { confirmOnlinePayment } from "@/lib/server/checkout/online-payment";
import { setRefundStatus } from "@/lib/server/rpc";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface WebhookBody {
  event: string;
  payload: {
    payment?: { entity: { id: string; order_id: string | null; error_description?: string | null } };
    refund?: { entity: { id: string; payment_id: string; status: string; notes?: Record<string, string> | [] } };
  };
}

/**
 * Razorpay webhook. Subscribe to: payment.captured, order.paid, payment.failed,
 * refund.processed, refund.failed. Every handler is idempotent (Razorpay retries and may
 * deliver twice). A non-2xx answer makes Razorpay retry, so only real failures return 500.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyWebhookSignature(raw, req.headers.get("x-razorpay-signature"))) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  let body: WebhookBody;
  try {
    body = JSON.parse(raw) as WebhookBody;
  } catch {
    return NextResponse.json({ ok: true });
  }

  try {
    const payment = body.payload.payment?.entity;
    const refund = body.payload.refund?.entity;

    switch (body.event) {
      case "payment.captured":
      case "order.paid":
        if (payment?.order_id) {
          const outcome = await confirmOnlinePayment({ rzpOrderId: payment.order_id, rzpPaymentId: payment.id, trusted: true });
          // Not ours (another integration on the same account) or already handled: nothing to retry.
          // Paid, but the receipt wasn't stored: ask Razorpay to send it again, or the payment is lost.
          if (!outcome.ok && outcome.code === "RECEIPT_FAILED") throw new Error(`receipt not stored for ${payment.id}`);
          if (!outcome.ok && outcome.code !== "INTENT_NOT_FOUND") {
            console.warn("[razorpay webhook]", body.event, payment.id, outcome.code);
          }
        }
        break;

      case "payment.failed":
        if (payment?.order_id) {
          await (createAdminClient().from("payment_intents" as never) as any)
            .update({ status: "failed", error: payment.error_description ?? "Payment failed", updated_at: new Date().toISOString() })
            .eq("rzp_order_id", payment.order_id)
            .eq("status", "created");
        }
        break;

      case "refund.processed":
      case "refund.failed": {
        if (!refund) break;
        const notes = Array.isArray(refund.notes) ? {} : refund.notes ?? {};
        const db = createAdminClient();
        let refundId: string | null = notes.refund_id ?? null;
        if (!refundId) {
          const { data } = await (db.from("refunds" as never) as any).select("id").eq("rzp_refund_id", refund.id).maybeSingle();
          refundId = (data as { id: string } | null)?.id ?? null;
        }
        if (refundId) {
          const status = body.event === "refund.processed" ? "processed" : "failed";
          const { error } = await setRefundStatus(refundId, status, refund.id, status === "failed" ? "Razorpay could not complete the refund." : null);
          if (error && error.code !== "REFUND_NOT_FOUND") throw new Error(error.raw);
        }
        break;
      }
    }
  } catch (err) {
    console.error("[razorpay webhook]", body.event, err);
    return NextResponse.json({ error: "temporary failure" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
