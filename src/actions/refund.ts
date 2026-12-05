"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, requireUser } from "@/lib/auth-guard";
import { recordAudit } from "@/lib/server/audit";
import { createNotification } from "@/lib/server/notifications";
import { issueRefund } from "@/lib/server/refunds";
import { razorpayEnabled } from "@/lib/server/razorpay";
import type { RefundRow } from "@/lib/server/rpc";

export type { RefundRow };

export interface OrderPaymentInfo {
  /** Razorpay keys are set: refunds can go back to the card / UPI. */
  gateway: boolean;
  payment: {
    paymentId: string;
    receiptNumber: string;
    rzpPaymentId: string | null;
    paid: number;
    refunded: number;
    refundPending: number;
    refundable: number;
  } | null;
  refunds: RefundRow[];
}

/** An order's online payment and its refunds (admin order view). */
export async function getOrderPaymentInfo(orderId: string): Promise<OrderPaymentInfo> {
  await requireAdmin();
  const db = createAdminClient();
  const [{ data: sum }, { data: refunds }] = await Promise.all([
    (db.from("order_payment_summary" as never) as any).select("*").eq("order_id", orderId).maybeSingle(),
    (db.from("refunds" as never) as any).select("*").eq("order_id", orderId).order("created_at", { ascending: false }),
  ]);
  const s = sum as Record<string, unknown> | null;
  return {
    gateway: razorpayEnabled(),
    payment: s
      ? {
          paymentId: String(s.payment_id),
          receiptNumber: String(s.receipt_number),
          rzpPaymentId: (s.rzp_payment_id as string | null) ?? null,
          paid: Number(s.paid),
          refunded: Number(s.refunded),
          refundPending: Number(s.refund_pending),
          refundable: Number(s.refundable),
        }
      : null,
    refunds: ((refunds as RefundRow[]) ?? []).map((r) => ({ ...r, amount: Number(r.amount) })),
  };
}

/**
 * Refund (part of) an order's online payment. Always started by an admin. method 'razorpay'
 * sends the money back to the card / UPI; 'manual' records money already paid back another way.
 */
export async function refundOrderPayment(input: {
  orderId: string;
  paymentId: string;
  amount: number;
  reason: string;
  method: "razorpay" | "manual";
  /** One per refund form opening (crypto.randomUUID()): a double click refunds once. */
  requestId: string;
  creditNoteId?: string | null;
}): Promise<{ success: true; refund: RefundRow } | { success: false; error: string }> {
  let actorId: string;
  try {
    actorId = (await requireAdmin()).userId;
  } catch {
    return { success: false, error: "Administrator access required." };
  }
  if (input.method === "razorpay" && !razorpayEnabled()) {
    return { success: false, error: "Razorpay is not configured. Record a manual refund instead." };
  }
  const amount = Math.round(Number(input.amount) * 100) / 100;
  if (!(amount > 0)) return { success: false, error: "Enter an amount greater than zero." };

  const outcome = await issueRefund(
    {
      request_id: input.requestId,
      payment_id: input.paymentId,
      amount,
      reason: (input.reason ?? "").trim(),
      method: input.method,
      order_id: input.orderId,
      credit_note_id: input.creditNoteId ?? null,
    },
    actorId
  );
  if (!outcome.ok) return { success: false, error: outcome.message };
  const { refund } = outcome;

  if (outcome.created) {
    await recordAudit({
      action: "refund.create",
      entity: "refund",
      entityId: refund.id,
      summary: `Refund ${refund.refund_number} of ₹${amount.toLocaleString("en-IN")} (${refund.method}, ${refund.status}): ${refund.reason}`,
      actor: { userId: actorId },
    });
    if (refund.user_id && refund.status !== "failed") {
      await createNotification({
        userId: refund.user_id,
        title: "Refund issued",
        message:
          refund.method === "razorpay"
            ? `A refund of ₹${amount.toLocaleString("en-IN")} is on its way to your original payment method (usually 5-7 working days).`
            : `A refund of ₹${amount.toLocaleString("en-IN")} has been paid to you.`,
        type: "payment",
        link: "/dashboard/payments",
        metadata: { refund_id: refund.id, order_id: input.orderId },
      });
    }
  }

  revalidatePath("/admin/orders");
  revalidatePath("/admin/payments-received");
  revalidatePath("/admin/party-ledger", "layout");
  revalidatePath("/admin/general-ledger");
  revalidatePath("/dashboard/payments");
  if (refund.status === "failed") return { success: false, error: refund.error ?? "Razorpay declined the refund." };
  return { success: true, refund };
}

/** The signed-in customer's refunds. */
export async function fetchMyRefunds(): Promise<RefundRow[]> {
  const ctx = await requireUser();
  const { data } = await (createAdminClient().from("refunds" as never) as any)
    .select("*")
    .eq("user_id", ctx.userId)
    .neq("status", "failed")
    .order("created_at", { ascending: false });
  return ((data as RefundRow[]) ?? []).map((r) => ({ ...r, amount: Number(r.amount) }));
}
