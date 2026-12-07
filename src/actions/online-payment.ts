"use server";

import { revalidatePath } from "next/cache";
import { guardOrError, requireApprovedCustomer } from "@/lib/auth-guard";
import {
  confirmOnlinePayment,
  paymentOptionsFor,
  startOnlinePayment,
  type ConfirmOutcome,
  type StartPaymentInput,
  type StartPaymentOutcome,
} from "@/lib/server/checkout/online-payment";

/** What the checkout shows: pay online only, choose, or the pay-later purchase order (gateway off). */
export async function getCheckoutPaymentOptions() {
  const guard = await guardOrError(requireApprovedCustomer);
  if (!guard.ctx) return { online: false, mustPayOnline: false, hasCredit: false, enforceCreditLimit: false };
  return paymentOptionsFor(guard.ctx.userId);
}

export async function startCheckoutPayment(input: StartPaymentInput): Promise<StartPaymentOutcome> {
  const guard = await guardOrError(requireApprovedCustomer);
  if (!guard.ctx) return { ok: false, code: "ACCOUNT_NOT_APPROVED", message: "Your account must be approved before placing an order." };
  try {
    return await startOnlinePayment({ id: guard.ctx.userId, email: guard.ctx.email }, input);
  } catch (err) {
    console.error("[startCheckoutPayment]", err);
    return { ok: false, code: "PAYMENT_START_FAILED", message: "We couldn't open the payment window. Please try again." };
  }
}

/** Razorpay Checkout's success handler. The webhook does the same if this never arrives. */
export async function confirmCheckoutPayment(input: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}): Promise<ConfirmOutcome> {
  const guard = await guardOrError(requireApprovedCustomer);
  if (!guard.ctx) return { ok: false, code: "ACCOUNT_NOT_APPROVED", message: "Please sign in again." };
  try {
    const outcome = await confirmOnlinePayment({
      rzpOrderId: String(input.razorpay_order_id ?? ""),
      rzpPaymentId: String(input.razorpay_payment_id ?? ""),
      signature: String(input.razorpay_signature ?? ""),
      userId: guard.ctx.userId,
    });
    if (outcome.ok) {
      revalidatePath("/dashboard");
      revalidatePath("/dashboard/orders");
      revalidatePath("/admin/orders");
      revalidatePath("/admin/payments");
    }
    return outcome;
  } catch (err) {
    console.error("[confirmCheckoutPayment]", err);
    return {
      ok: false,
      code: "CONFIRM_FAILED",
      message: "Your payment is being confirmed. If money was taken, your order will appear in a few minutes.",
    };
  }
}
