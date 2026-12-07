"use client";

import React, { useState, useEffect } from "react";
import { useCart } from "@/context/CartContext";
import { createCustomerOrder } from "@/actions/order";
import { confirmCheckoutPayment, getCheckoutPaymentOptions, startCheckoutPayment } from "@/actions/online-payment";
import { getCurrentUserProfile } from "@/actions/auth";
import { Profile } from "@/types/database.types";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, CreditCard, FileText, Loader2, Lock, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { MinOrderNotice } from "@/components/checkout/MinOrderNotice";
import { CartLineItem } from "@/components/checkout/CartLineItem";
import { CouponBox } from "@/components/checkout/CouponBox";
import { useCheckoutCoupon } from "@/components/checkout/useCheckoutCoupon";
import { useCheckoutPreview } from "@/components/checkout/useCheckoutPreview";
import { gstLabel } from "@/lib/order-pricing";
import { formatInr } from "@/lib/pricing";
import { cn } from "@/lib/utils";

export default function CheckoutPage() {
  const router = useRouter();
  const { items, isLoaded, subtotal, gstAmount, totalAmount, clearCart, applyPriceChanges } = useCart();
  // One id per checkout attempt. A double click, refresh-and-resubmit or
  // network retry reuses it, and the server returns the same order instead of
  // creating a second one. It is renewed only after an order is placed.
  const [checkoutAttemptId, setCheckoutAttemptId] = useState(() => crypto.randomUUID());
  const [profile, setProfile] = useState<Profile | null>(null);
  const [userEmail, setUserEmail] = useState<string>("");
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);

  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [poNumber, setPoNumber] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  // How this order is paid. "online" = Razorpay now; "credit" = purchase order on credit terms.
  const [payOptions, setPayOptions] = useState({ online: false, mustPayOnline: false, hasCredit: false });
  const [payMethod, setPayMethod] = useState<"online" | "credit">("credit");
  const coupon = useCheckoutCoupon(items, applyPriceChanges);
  const isAdmin = profile?.role === "admin" || profile?.role === "platform_owner";
  const isApproved = !profile || isAdmin || profile.approval_status === "approved";
  const preview = useCheckoutPreview(items, !isLoadingProfile && !!profile && isApproved, applyPriceChanges);

  // The server's totals (per-SKU GST, CGST + SGST or IGST) are what the order
  // will store. The cart's own 18% figures are only shown until they arrive.
  const serverTotals = coupon.applied ?? preview.data;
  const totals = serverTotals?.totals ?? { subtotal, discount: 0, taxable: subtotal, gst: gstAmount, total: totalAmount };
  const isEstimate = !serverTotals;
  // The server checks this again when the order is placed.
  const belowMinOrder = !!serverTotals && serverTotals.orderValue < serverTotals.minOrderValue;
  // Only the server's exact total can be confirmed or paid, never the cart's estimate.
  const canSubmit = isApproved && !!serverTotals && !belowMinOrder && !isSubmitting && !coupon.isApplying && !coupon.isRefreshing;

  useEffect(() => {
    async function loadUser() {
      let redirecting = false;
      try {
        const [{ user, profile: userProfile }, options] = await Promise.all([
          getCurrentUserProfile(),
          getCheckoutPaymentOptions().catch(() => ({ online: false, mustPayOnline: false, hasCredit: false })),
        ]);
        setPayOptions(options);
        setPayMethod(options.online ? "online" : "credit");
        if (!user) {
          // Keep the skeleton up while leaving, instead of flashing the checkout form.
          redirecting = true;
          router.push(`/login?redirect=${encodeURIComponent("/checkout")}`);
          return;
        }
        setUserEmail(user.email);
        if (userProfile) {
          setProfile(userProfile);
          setDeliveryAddress(
            `${userProfile.company_address || ""}, ${userProfile.city || ""}, ${userProfile.state || ""} - ${userProfile.pincode || ""}`.trim()
          );
        }
      } catch (err) {
        console.error("Error loading profile for checkout:", err);
      } finally {
        if (!redirecting) setIsLoadingProfile(false);
      }
    }
    loadUser();
  }, [router]);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();

    if (items.length === 0) {
      toast.error("Your cart is empty.");
      return;
    }

    if (!deliveryAddress.trim()) {
      toast.error("Please enter a valid factory/site delivery address.");
      return;
    }

    setIsSubmitting(true);

    const notesSummary = [
      poNumber ? `Client PO Ref: ${poNumber}` : null,
      orderNotes ? `Delivery Notes: ${orderNotes}` : null,
    ]
      .filter(Boolean)
      .join(" | ");
    const orderItems = items.map((item) => ({
      variantId: item.variantId,
      quantity: item.quantity,
      unit_price: item.unitPrice,
      specifications: item.specifications,
    }));

    if (payMethod === "online") {
      await payOnline(orderItems, notesSummary);
      return;
    }

    let result: Awaited<ReturnType<typeof createCustomerOrder>>;
    try {
      result = await createCustomerOrder({
        items: orderItems,
        shippingAddress: deliveryAddress,
        notes: notesSummary || undefined,
        idempotencyKey: checkoutAttemptId,
        couponCode: coupon.appliedCode,
      });
    } catch {
      // The attempt id is unchanged, so trying again can never create a second order.
      setIsSubmitting(false);
      toast.error("Connection problem. Please try again; your order will not be placed twice.");
      return;
    }

    setIsSubmitting(false);

    if (result.success) {
      orderPlaced(result.orderNumber ?? "", `Purchase Order #${result.orderNumber} placed successfully!`);
      return;
    }
    orderRefused(result.code, result.error, result.priceChanges);
  };

  const orderPlaced = (orderNumber: string, message: string) => {
    setCheckoutAttemptId(crypto.randomUUID());
    clearCart();
    toast.success(message);
    router.push(orderNumber ? `/dashboard/orders?q=${encodeURIComponent(orderNumber)}` : "/dashboard/orders");
  };

  const orderRefused = (code: string | undefined, error: string | undefined, priceChanges?: { variantId: string; newPrice: number }[]) => {
    if (code === "PRICE_CHANGED" && priceChanges?.length) {
      // Show the customer the current prices before they confirm again.
      applyPriceChanges(priceChanges);
    } else if (code === "COUPON_CHANGED" && coupon.appliedCode) {
      // The admin edited the coupon: show the new discount before they confirm again.
      coupon.apply(coupon.appliedCode);
    } else if (code?.startsWith("COUPON_")) {
      coupon.reject(error || "This coupon can no longer be used.");
    } else if (code === "PAYMENT_REQUIRED" || (code === "CREDIT_LIMIT_EXCEEDED" && payOptions.online)) {
      setPayMethod("online");
    }
    toast.error(error || "We couldn't place your order. Please try again.");
  };

  /** Razorpay: open a gateway order for the cart, then place the order once the payment is confirmed. */
  const payOnline = async (orderItems: { variantId: string; quantity: number; unit_price: number; specifications?: Record<string, unknown> }[], notes: string) => {
    let attemptId = checkoutAttemptId;
    const start = () =>
      startCheckoutPayment({
        items: orderItems.map((i) => ({ variantId: i.variantId, quantity: i.quantity, unitPrice: i.unit_price, specifications: i.specifications })),
        shippingAddress: deliveryAddress,
        notes: notes || null,
        couponCode: coupon.appliedCode,
        idempotencyKey: attemptId,
      });
    let started: Awaited<ReturnType<typeof startCheckoutPayment>>;
    try {
      [started] = await Promise.all([start(), loadRazorpayScript()]);
      if (!started.ok && started.code === "NEW_ATTEMPT_NEEDED") {
        // The cart changed after the payment window was first opened: pay for this cart as a new attempt.
        attemptId = crypto.randomUUID();
        setCheckoutAttemptId(attemptId);
        started = await start();
      }
    } catch {
      setIsSubmitting(false);
      toast.error("Connection problem. Please try again; you will not be charged twice.");
      return;
    }
    if (!started.ok) {
      setIsSubmitting(false);
      orderRefused(started.code, started.message, started.priceChanges);
      return;
    }
    if (started.orderNumber) {
      setIsSubmitting(false);
      orderPlaced(started.orderNumber, `Payment received. Order #${started.orderNumber} placed.`);
      return;
    }
    if (!window.Razorpay) {
      setIsSubmitting(false);
      toast.error("The payment window could not load. Check your connection and try again.");
      return;
    }

    const rzp = new window.Razorpay({
      key: started.keyId,
      order_id: started.rzpOrderId,
      amount: started.amountPaise,
      currency: "INR",
      name: "Sojar Solutions",
      description: "Order payment",
      prefill: {
        name: profile ? `${profile.first_name ?? ""} ${profile.last_name ?? ""}`.trim() : undefined,
        email: userEmail || undefined,
        contact: profile?.mobile || undefined,
      },
      notes: { checkout_attempt: attemptId },
      theme: { color: "#024AE5" },
      modal: {
        ondismiss: () => setIsSubmitting(false),
      },
      handler: async (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
        setIsConfirming(true);
        try {
          const done = await confirmCheckoutPayment(resp);
          if (done.ok) {
            orderPlaced(done.orderNumber, `Payment received. Order #${done.orderNumber} placed.`);
            return;
          }
          if (done.refunded) setCheckoutAttemptId(crypto.randomUUID());
          toast.error(done.message, { duration: 10_000 });
        } catch {
          toast.error("Your payment is being confirmed. If money was taken, your order will appear in a few minutes.", { duration: 10_000 });
        } finally {
          setIsConfirming(false);
          setIsSubmitting(false);
        }
      },
    });
    rzp.on("payment.failed", (r: { error?: { description?: string } }) => {
      toast.error(r.error?.description || "The payment failed. You have not been charged; please try again.");
    });
    rzp.open();
  };

  // Same layout as the page below, so nothing jumps when it fills in. Also covers the first
  // render before the saved cart is read, which would otherwise flash "Your cart is empty".
  if (isLoadingProfile || !isLoaded) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 sm:py-10" role="status" aria-label="Loading checkout">
        <div className="container mx-auto max-w-6xl" aria-hidden="true">
          <Skeleton className="mb-4 h-4 w-32" />
          <Skeleton className="mb-6 h-8 w-40 sm:mb-8 sm:h-9" />
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8">
            <div className="space-y-5">
              {[2, 3, 1].map((rows, i) => (
                <div key={i} className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
                  <div className="flex items-center gap-3">
                    <Skeleton className="h-7 w-7 rounded-full" />
                    <Skeleton className="h-5 w-40" />
                  </div>
                  {Array.from({ length: rows }).map((_, r) => (
                    <Skeleton key={r} className="h-10 w-full bg-slate-100" />
                  ))}
                </div>
              ))}
            </div>
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
              <Skeleton className="h-5 w-36" />
              {[0, 1].map((i) => (
                <div key={i} className="flex gap-3">
                  <Skeleton className="h-16 w-16 rounded-lg bg-slate-100" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2 bg-slate-100" />
                  </div>
                </div>
              ))}
              <div className="space-y-3 border-t border-slate-100 pt-4">
                {[0, 1, 2].map((i) => <Skeleton key={i} className="h-4 w-full bg-slate-100" />)}
                <Skeleton className="h-6 w-full" />
              </div>
              <Skeleton className="h-12 w-full rounded-lg bg-blue-100/70" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-slate-400">
          <ShoppingBag className="h-8 w-8" />
        </div>
        <h1 className="mb-2 text-xl font-bold text-slate-900">Your cart is empty</h1>
        <p className="mb-6 max-w-sm text-sm text-slate-500">Add products to your cart to place an order.</p>
        <Button asChild className="h-10 bg-[#024AE5] text-sm text-white shadow-none hover:bg-[#024AE5]/90">
          <Link href="/products">Browse products</Link>
        </Button>
      </div>
    );
  }

  const contactName = [profile?.title, profile?.first_name, profile?.last_name].filter(Boolean).join(" ");

  // Shown in the summary on desktop and in the bottom bar on phones.
  const submitButton = (className: string) => (
    <Button
      type="submit"
      disabled={!canSubmit}
      className={cn("h-12 cursor-pointer gap-2 bg-[#024AE5] text-sm font-bold text-white shadow-none hover:bg-[#024AE5]/90", className)}
    >
      {isSubmitting ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{isConfirming ? "Confirming payment…" : payMethod === "online" ? "Opening payment…" : "Placing order…"}</span>
        </>
      ) : payMethod === "online" ? (
        <>
          <Lock className="h-4 w-4" />
          <span>Pay {formatInr(totals.total)}</span>
        </>
      ) : (
        <span>Place order</span>
      )}
    </Button>
  );

  return (
    <div className="min-h-screen bg-slate-50 px-4 pt-6 sm:px-6 sm:pt-10 lg:pb-12">
      <div className="container mx-auto max-w-6xl">
        <Link
          href="/products"
          className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-[#024AE5]"
        >
          <ArrowLeft className="h-4 w-4" /> Continue shopping
        </Link>
        <h1 className="mb-6 text-2xl font-bold tracking-tight text-slate-900 sm:mb-8 sm:text-3xl">Checkout</h1>

        {!isApproved && (
          <div role="status" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-bold">Your account is awaiting approval</p>
            <p className="mt-1">
              You can place orders once an administrator approves your business account.{" "}
              <Link href="/pending-approval" className="font-semibold underline">
                Check your status
              </Link>
            </p>
          </div>
        )}

        <form onSubmit={handlePlaceOrder}>
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8">
            <div className="min-w-0 space-y-5">
              <CheckoutSection
                step={1}
                title="Billing details"
                action={
                  <Link href="/dashboard/profile" className="text-sm font-semibold text-[#024AE5] hover:underline">
                    View profile
                  </Link>
                }
              >
                <dl className="grid grid-cols-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
                  {[
                    ["Company", profile?.company_name],
                    ["GSTIN", profile?.gstin],
                    ["Contact person", contactName],
                    ["Mobile", profile?.mobile],
                    ["Email", userEmail],
                  ].map(([label, value]) =>
                    value ? (
                      <div key={label} className="min-w-0">
                        <dt className="text-xs text-slate-500">{label}</dt>
                        <dd className="mt-0.5 break-words font-semibold text-slate-900">{value}</dd>
                      </div>
                    ) : null
                  )}
                </dl>
              </CheckoutSection>

              <CheckoutSection step={2} title="Delivery details">
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="delivery-address" className={FIELD_LABEL}>
                      Delivery address <span className="text-rose-600">*</span>
                    </Label>
                    <Textarea
                      id="delivery-address"
                      required
                      maxLength={1000}
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Building, street, landmark, city, state and PIN code"
                      className="min-h-[88px] border-slate-200 bg-white text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="po-number" className={FIELD_LABEL}>
                        Your PO number <span className="font-normal text-slate-400">(optional)</span>
                      </Label>
                      <Input
                        id="po-number"
                        value={poNumber}
                        onChange={(e) => setPoNumber(e.target.value)}
                        maxLength={100}
                        placeholder="e.g. PO-2026-9812"
                        className="h-10 border-slate-200 bg-white text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="order-notes" className={FIELD_LABEL}>
                        Delivery instructions <span className="font-normal text-slate-400">(optional)</span>
                      </Label>
                      <Input
                        id="order-notes"
                        value={orderNotes}
                        onChange={(e) => setOrderNotes(e.target.value)}
                        maxLength={1000}
                        placeholder="e.g. Deliver at gate 2"
                        className="h-10 border-slate-200 bg-white text-sm"
                      />
                    </div>
                  </div>
                </div>
              </CheckoutSection>

              <CheckoutSection step={3} title="Payment">
                <fieldset disabled={isSubmitting} className="space-y-3">
                  <legend className="sr-only">Payment method</legend>
                  {PAY_METHODS.filter((m) =>
                    m.value === "online" ? payOptions.online : !payOptions.mustPayOnline
                  ).map(({ value, title, hint, icon: Icon }) => (
                    <label
                      key={value}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-lg border p-4 transition-colors",
                        payMethod === value ? "border-[#024AE5] bg-blue-50/50" : "border-slate-200 hover:border-slate-300"
                      )}
                    >
                      <input
                        type="radio"
                        name="payMethod"
                        value={value}
                        checked={payMethod === value}
                        onChange={() => setPayMethod(value)}
                        className="h-4 w-4 shrink-0 accent-[#024AE5]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-slate-900">{title}</span>
                        <span className="mt-0.5 block text-xs text-slate-500">{hint}</span>
                      </span>
                      <Icon className="h-5 w-5 shrink-0 text-slate-400" />
                    </label>
                  ))}
                </fieldset>
              </CheckoutSection>
            </div>

            {/* Order summary: stays in view on desktop */}
            <aside aria-label="Order summary" className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-6 lg:sticky lg:top-24">
              <div className="mb-4 flex items-baseline justify-between gap-3">
                <h2 className="text-lg font-bold text-slate-900">Order summary</h2>
                <span className="text-sm text-slate-500">
                  {items.length} {items.length === 1 ? "item" : "items"}
                </span>
              </div>

              <ul className="-mr-2 max-h-72 divide-y divide-slate-100 overflow-y-auto pr-2">
                {items.map((item) => (
                  <CartLineItem key={item.variantId} item={item} stock={preview.stock[item.variantId]} disabled={isSubmitting} />
                ))}
              </ul>

              <CouponBox
                applied={coupon.applied}
                error={coupon.error}
                isApplying={coupon.isApplying}
                isRefreshing={coupon.isRefreshing}
                disabled={!isApproved || isSubmitting}
                onApply={coupon.apply}
                onRemove={coupon.remove}
              />

              <dl className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-sm text-slate-600">
                <div className="flex justify-between gap-3">
                  <dt>Subtotal</dt>
                  <dd className="tabular-nums text-slate-900">{formatInr(totals.subtotal)}</dd>
                </div>
                {coupon.applied && totals.discount > 0 && (
                  <div className="flex justify-between gap-3 text-[#3C8B4F]">
                    <dt>Discount ({coupon.applied.code})</dt>
                    <dd className="font-semibold tabular-nums">−{formatInr(totals.discount)}</dd>
                  </div>
                )}
                {serverTotals?.gstMode !== "none" && (
                  <div className="flex justify-between gap-3">
                    <dt>{isEstimate ? "GST (estimated at 18%)" : gstLabel(serverTotals.gstMode)}</dt>
                    <dd className="tabular-nums text-slate-900">{formatInr(totals.gst)}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  <dt>Shipping</dt>
                  <dd className="text-right text-slate-900">Billed separately</dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-3.5 text-base font-bold text-slate-900">
                  <dt>Total</dt>
                  <dd className="flex items-center gap-2 text-xl tabular-nums">
                    {preview.isLoading && !coupon.applied && (
                      <Loader2 className="h-4 w-4 animate-spin text-slate-400" aria-label="Updating totals" />
                    )}
                    {formatInr(totals.total)}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 space-y-3">
                {serverTotals && <MinOrderNotice min={serverTotals.minOrderValue} value={serverTotals.orderValue} />}
                {isApproved && !serverTotals && !preview.isLoading && !coupon.isRefreshing && (
                  <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                    We couldn&apos;t confirm your total. Check your connection and refresh the page to continue.
                  </p>
                )}
                {submitButton("hidden w-full lg:flex")}
                <p className="text-center text-xs leading-relaxed text-slate-500">
                  {payMethod === "online"
                    ? "Payments are processed securely by Razorpay. If the order can't be placed after payment, the amount is refunded."
                    : "By placing this order, you authorise Sojar Solutions to process it and allocate stock."}
                </p>
              </div>
            </aside>
          </div>

          {/* Phones and tablets: total and button stay at the bottom until the footer */}
          <div className="sticky bottom-0 z-20 -mx-4 mt-5 flex items-center justify-between gap-4 border-t border-slate-200 bg-white px-4 py-3 sm:-mx-6 sm:px-6 lg:hidden">
            <div className="shrink-0">
              <p className="text-xs text-slate-500">Total</p>
              <p className="text-lg font-bold tabular-nums text-slate-900">{formatInr(totals.total)}</p>
            </div>
            {submitButton("min-w-0 max-w-xs flex-1")}
          </div>
        </form>
      </div>
    </div>
  );
}

const FIELD_LABEL = "text-sm font-medium normal-case tracking-normal text-slate-700";

const PAY_METHODS = [
  { value: "online", title: "Pay now", hint: "UPI, cards or net banking via Razorpay", icon: CreditCard },
  { value: "credit", title: "Pay later", hint: "Billed with your invoice, as per your agreed terms", icon: FileText },
] as const;

/** One numbered step of the checkout form. */
function CheckoutSection({ step, title, action, children }: { step: number; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
      <div className="mb-5 flex items-center gap-3">
        <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#024AE5] text-sm font-bold text-white">
          {step}
        </span>
        <h2 className="min-w-0 flex-1 text-lg font-bold text-slate-900">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

// ---- Razorpay Checkout.js -------------------------------------------------------------------

type RazorpayInstance = { open: () => void; on: (event: string, cb: (r: { error?: { description?: string } }) => void) => void };
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

let razorpayScript: Promise<void> | null = null;
/** Loads checkout.js once, on the first "Pay" click (not on every checkout view). */
function loadRazorpayScript(): Promise<void> {
  if (typeof window === "undefined" || window.Razorpay) return Promise.resolve();
  razorpayScript ??= new Promise<void>((resolve) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      razorpayScript = null; // allow a retry
      resolve();
    };
    document.body.appendChild(s);
  });
  return razorpayScript;
}
