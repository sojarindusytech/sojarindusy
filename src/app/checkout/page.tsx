"use client";

import React, { useState, useEffect } from "react";
import { useCart } from "@/context/CartContext";
import { createCustomerOrder } from "@/actions/order";
import { confirmCheckoutPayment, getCheckoutPaymentOptions, startCheckoutPayment } from "@/actions/online-payment";
import { getCurrentUserProfile } from "@/actions/auth";
import { Profile } from "@/types/database.types";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  ShoppingBag,
  Building2,
  MapPin,
  Phone,
  Mail,
  ShieldCheck,
  CheckCircle2,
  ArrowLeft,
  Loader2,
  Lock,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { CouponBox } from "@/components/checkout/CouponBox";
import { useCheckoutCoupon } from "@/components/checkout/useCheckoutCoupon";
import { useCheckoutPreview } from "@/components/checkout/useCheckoutPreview";
import { gstLabel } from "@/lib/order-pricing";
import { formatInr } from "@/lib/pricing";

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
  const canSubmit = isApproved && !isSubmitting && !coupon.isApplying && !coupon.isRefreshing;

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
    } else if (code === "PAYMENT_REQUIRED") {
      setPayMethod("online");
    }
    toast.error(error || "We couldn't place your order. Please try again.");
  };

  /** Razorpay: open a gateway order for the cart, then place the order once the payment is confirmed. */
  const payOnline = async (orderItems: { variantId: string; quantity: number; unit_price: number; specifications?: Record<string, unknown> }[], notes: string) => {
    const attemptId = checkoutAttemptId;
    let started: Awaited<ReturnType<typeof startCheckoutPayment>>;
    try {
      const [res] = await Promise.all([
        startCheckoutPayment({
          items: orderItems.map((i) => ({ variantId: i.variantId, quantity: i.quantity, unitPrice: i.unit_price, specifications: i.specifications })),
          shippingAddress: deliveryAddress,
          notes: notes || null,
          couponCode: coupon.appliedCode,
          idempotencyKey: attemptId,
        }),
        loadRazorpayScript(),
      ]);
      started = res;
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
  // render before the saved cart is read, which would otherwise flash "Your Cart is Empty".
  if (isLoadingProfile || !isLoaded) {
    return (
      <div className="min-h-screen bg-slate-50/50 py-8 px-4 sm:px-6" role="status" aria-label="Loading checkout">
        <div className="container mx-auto max-w-5xl" aria-hidden="true">
          <div className="flex h-4 items-center mb-6"><Skeleton className="h-3 w-28" /></div>
          <div className="flex items-center justify-between mb-8 pb-4 border-b border-slate-200">
            <div className="space-y-2">
              <Skeleton className="h-8 sm:h-9 w-72 max-w-[70vw]" />
              <Skeleton className="h-3 w-80 max-w-[80vw] bg-slate-100" />
            </div>
            <Skeleton className="hidden sm:block h-7 w-36 rounded-full bg-emerald-50" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-6">
              {[4, 3].map((rows, i) => (
                <div key={i} className="p-5 border border-slate-200 bg-white rounded-xl space-y-3">
                  <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                    <Skeleton className="h-4 w-4" />
                    <Skeleton className="h-4 w-48" />
                  </div>
                  {Array.from({ length: rows }).map((_, r) => (
                    <Skeleton key={r} className={`h-9 ${r % 2 ? "w-full" : "w-5/6"} bg-slate-100`} />
                  ))}
                </div>
              ))}
            </div>
            <div className="lg:col-span-5">
              <div className="p-5 border border-slate-200 bg-white rounded-xl space-y-4">
                <Skeleton className="h-4 w-36" />
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="flex gap-3">
                    <Skeleton className="h-12 w-12 rounded-lg bg-slate-100" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-3 w-3/4" />
                      <Skeleton className="h-3 w-1/3 bg-slate-100" />
                    </div>
                  </div>
                ))}
                <div className="space-y-2 border-t border-slate-100 pt-4">
                  {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-3 w-full bg-slate-100" />)}
                  <Skeleton className="h-5 w-full" />
                </div>
                <Skeleton className="h-10 w-full rounded-lg bg-blue-100/70" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4">
        <div className="h-16 w-16 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-4">
          <ShoppingBag className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 mb-2">Your Cart is Empty</h2>
        <p className="text-xs text-slate-500 max-w-sm mb-6">
          You haven&apos;t added any SKUs to your order yet. Browse our tooling catalog to select products.
        </p>
        <Link href="/products">
          <Button className="bg-[#024AE5] hover:bg-[#024AE5]/90 text-white text-xs h-9 shadow-none">
            Browse Product Catalog
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/50 py-8 px-4 sm:px-6">
      <div className="container mx-auto max-w-5xl">
        {/* Header Navigation */}
        <div className="flex items-center gap-2 mb-6">
          <Link
            href="/products"
            className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#024AE5] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Products
          </Link>
        </div>

        <div className="flex items-center justify-between mb-8 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              B2B Purchase Order Checkout
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Verify registered billing details, delivery location, and confirm order placement.
            </p>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <ShieldCheck className="h-4 w-4 text-emerald-600" /> GST Tax Invoice
          </span>
        </div>

        {!isApproved && (
          <div role="status" className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            <p className="font-bold">Your account is awaiting approval</p>
            <p className="mt-1">
              You can place orders once an administrator approves your business account.{" "}
              <Link href="/pending-approval" className="font-semibold underline">
                Check your status
              </Link>
            </p>
          </div>
        )}

        <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Delivery & Client Info */}
          <div className="lg:col-span-7 space-y-6">
            {/* Registered Company Card */}
            <Card className="p-5 border border-slate-200 shadow-none bg-white rounded-xl space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-[#024AE5]" />
                  <h3 className="font-bold text-sm text-slate-900">
                    Registered Enterprise Details
                  </h3>
                </div>
                {profile?.gstin && (
                  <span className="text-[11px] font-mono font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                    GSTIN: {profile.gstin}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block text-[12px]">Company Name</span>
                  <span className="font-semibold text-slate-800">
                    {profile?.company_name || "Industrial Client"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[12px]">Authorized Contact</span>
                  <span className="font-semibold text-slate-800">
                    {profile ? `${profile.title} ${profile.first_name} ${profile.last_name}` : "Purchasing Agent"}
                  </span>
                </div>
                <div className="flex items-center gap-1 text-slate-600">
                  <Mail className="h-3.5 w-3.5 text-slate-400" />
                  <span>{userEmail}</span>
                </div>
                <div className="flex items-center gap-1 text-slate-600">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  <span>{profile?.mobile || "-"}</span>
                </div>
              </div>
            </Card>

            {/* Delivery Location & Reference Details */}
            <Card className="p-5 border border-slate-200 shadow-none bg-white rounded-xl space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <MapPin className="h-4 w-4 text-[#024AE5]" />
                <h3 className="font-bold text-sm text-slate-900">Delivery & Site Destination</h3>
              </div>

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">
                    Factory / Warehouse Shipping Address *
                  </Label>
                  <Textarea
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Enter complete delivery address with PIN code, landmark, and gate number..."
                    className="min-h-[85px] text-xs border-slate-200 bg-slate-50/50 focus-visible:bg-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-700">
                      Client PO / Work Order # (Optional)
                    </Label>
                    <Input
                      type="text"
                      value={poNumber}
                      onChange={(e) => setPoNumber(e.target.value)}
                      placeholder="e.g. PO-2026-9812"
                      className="h-9 text-xs border-slate-200 bg-slate-50/50 focus-visible:bg-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-700">
                      Delivery Instructions (Optional)
                    </Label>
                    <Input
                      type="text"
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                      placeholder="e.g. Urgent dispatch via Blue Dart"
                      className="h-9 text-xs border-slate-200 bg-slate-50/50 focus-visible:bg-white"
                    />
                  </div>
                </div>
              </div>
            </Card>
          </div>

          {/* Right Column: Order Summary & Placement */}
          <div className="lg:col-span-5 space-y-6">
            <Card className="p-5 border border-slate-200 shadow-none bg-white rounded-xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4 text-[#024AE5]" />
                  Order Summary ({items.length} SKUs)
                </h3>
              </div>

              {/* Items List */}
              <div className="space-y-3 max-h-60 overflow-y-auto divide-y divide-slate-100 pr-1">
                {items.map((item) => (
                  <div key={item.variantId} className="pt-3 first:pt-0 flex justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{item.title}</p>
                      <p className="font-mono text-[12px] font-semibold text-[#024AE5] mt-0.5">
                        {item.sku}
                      </p>
                      <p className="text-[12px] text-slate-500 mt-0.5">
                        Qty: <span className="font-bold text-slate-700">{item.quantity} units</span> × ₹{item.unitPrice.toFixed(2)}
                      </p>
                    </div>
                    <div className="text-right font-mono font-bold text-slate-900 shrink-0">
                      ₹{(item.unitPrice * item.quantity).toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>

              <CouponBox
                applied={coupon.applied}
                error={coupon.error}
                isApplying={coupon.isApplying}
                isRefreshing={coupon.isRefreshing}
                disabled={!isApproved || isSubmitting}
                onApply={coupon.apply}
                onRemove={coupon.remove}
              />

              {/* Price Breakdown */}
              <div className="space-y-2 pt-3 border-t border-slate-100 text-xs">
                <div className="flex items-center justify-between text-slate-600">
                  <span>Subtotal (Excl. Tax)</span>
                  <span className="font-mono font-medium">{formatInr(totals.subtotal)}</span>
                </div>
                {coupon.applied && totals.discount > 0 && (
                  <div className="flex items-center justify-between text-emerald-700">
                    <span>
                      Discount (<span className="font-mono font-semibold">{coupon.applied.code}</span>)
                    </span>
                    <span className="font-mono font-semibold">−{formatInr(totals.discount)}</span>
                  </div>
                )}
                {serverTotals?.gstMode !== "none" && (
                  <div className="flex items-center justify-between text-slate-600">
                    <span>
                      {isEstimate ? "GST (estimated at 18%)" : gstLabel(serverTotals.gstMode)}
                      {totals.discount > 0 && <span className="block text-[11px] text-slate-400">on {formatInr(totals.taxable)}</span>}
                    </span>
                    <span className="font-mono font-medium">{formatInr(totals.gst)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-slate-600">
                  <span>Shipping & Factory Handling</span>
                  <span className="font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded text-[11px]">
                    To Be Billed / Freight Collect
                  </span>
                </div>
                <div className="flex items-center justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-200">
                  <span>Total Payable</span>
                  <span className="flex items-center gap-1.5 font-mono text-lg text-[#024AE5]">
                    {preview.isLoading && !coupon.applied && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" aria-label="Updating totals" />
                    )}
                    {formatInr(totals.total)}
                  </span>
                </div>
              </div>

              {/* How to pay: only when the customer has a choice */}
              {payOptions.online && !payOptions.mustPayOnline && (
                <fieldset className="space-y-2 pt-3 border-t border-slate-100" disabled={isSubmitting}>
                  <legend className="text-xs font-semibold text-slate-900 mb-2">Payment</legend>
                  {([
                    ["online", "Pay now", "UPI, cards or net banking via Razorpay"],
                    ["credit", "Pay later on credit terms", "Billed with the invoice as per your credit terms"],
                  ] as const).map(([value, title, hint]) => (
                    <label
                      key={value}
                      className={`flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer ${payMethod === value ? "border-[#024AE5] bg-blue-50/40" : "border-slate-200"}`}
                    >
                      <input
                        type="radio"
                        name="payMethod"
                        value={value}
                        checked={payMethod === value}
                        onChange={() => setPayMethod(value)}
                        className="mt-0.5"
                      />
                      <span>
                        <span className="block text-xs font-semibold text-slate-900">{title}</span>
                        <span className="block text-[11px] text-slate-500">{hint}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>
              )}

              {/* Place Order Button */}
              <Button
                type="submit"
                disabled={!canSubmit}
                className="w-full bg-[#024AE5] hover:bg-[#024AE5]/90 text-white font-bold text-sm h-11 shadow-none gap-2 cursor-pointer mt-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{isConfirming ? "Confirming payment..." : payMethod === "online" ? "Opening payment..." : "Processing Order..."}</span>
                  </>
                ) : payMethod === "online" ? (
                  <>
                    <Lock className="h-4 w-4" />
                    <span>Pay {formatInr(totals.total)} securely</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{payOptions.online ? "Place Order on Credit Terms" : "Confirm & Place Order"}</span>
                  </>
                )}
              </Button>

              <p className="text-[11px] text-slate-400 text-center leading-relaxed">
                {payMethod === "online"
                  ? "Payments are processed securely by Razorpay. If an order can't be placed after payment, the amount is refunded automatically."
                  : "By placing this order, you authorize Sojar Solutions to process and allocate inventory as per B2B procurement terms."}
              </p>
            </Card>
          </div>
        </form>
      </div>
    </div>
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
