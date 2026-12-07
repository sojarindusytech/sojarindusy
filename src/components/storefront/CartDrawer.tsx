"use client";

import { useCart } from "@/context/CartContext";
import { Button } from "@/components/ui/button";
import { ArrowRight, FileDown, Loader2, ShoppingBag, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createCartQuote } from "@/actions/quote";
import { getMinOrderValue } from "@/actions/checkout";
import { CartLineItem } from "@/components/checkout/CartLineItem";
import { useCheckoutPreview } from "@/components/checkout/useCheckoutPreview";
import { MinOrderNotice } from "@/components/checkout/MinOrderNotice";
import { formatInr } from "@/lib/pricing";
import toast from "react-hot-toast";
import { cn } from "@/lib/utils";

export function CartDrawer() {
  const {
    items,
    subtotal,
    gstAmount,
    totalAmount,
    isCartOpen,
    setIsCartOpen,
    applyPriceChanges,
  } = useCart();
  const router = useRouter();
  // Live stock for the lines. The server answers approved customers only; others see no stock.
  const { stock } = useCheckoutPreview(items, isCartOpen, applyPriceChanges);

  const [isQuoting, setIsQuoting] = useState(false);

  // Only a warning here: the cart's GST is an estimate, so checkout (exact totals) does the blocking.
  const [minOrderValue, setMinOrderValue] = useState(0);
  useEffect(() => {
    if (!isCartOpen) return;
    getMinOrderValue().then(setMinOrderValue).catch(() => {});
  }, [isCartOpen]);

  useEffect(() => {
    if (!isCartOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setIsCartOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isCartOpen, setIsCartOpen]);

  // Creates a real, numbered quotation on the server (prices come from the database) and downloads its PDF.
  const handleDownloadQuote = async () => {
    if (items.length === 0) {
      toast.error("Cart is empty. Add items to generate a quotation.");
      return;
    }
    setIsQuoting(true);
    const res = await createCartQuote(items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })));
    setIsQuoting(false);

    if (!res.success) {
      toast.error(res.error);
      if (res.needsLogin) {
        setIsCartOpen(false);
        router.push("/login");
      }
      return;
    }

    toast.success(`Quotation ${res.quoteNumber} ready.`);
    const link = document.createElement("a");
    link.href = `/api/quotes/${res.quoteId}/pdf?download=1`;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const goTo = (path: string) => {
    setIsCartOpen(false);
    router.push(path);
  };

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex justify-end transition-all duration-300",
        isCartOpen ? "visible pointer-events-auto" : "invisible pointer-events-none delay-300"
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "fixed inset-0 bg-slate-900/40 transition-opacity duration-300 ease-in-out",
          isCartOpen ? "opacity-100" : "opacity-0"
        )}
        onClick={() => setIsCartOpen(false)}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        className={cn(
          "relative z-10 flex h-dvh w-full max-w-md flex-col bg-white shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
          isCartOpen ? "translate-x-0" : "translate-x-full"
        )}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-6">
          <h2 id="cart-title" className="text-lg font-bold text-slate-900">
            Your cart
            {items.length > 0 && (
              <span className="ml-2 font-sans text-sm font-normal text-slate-500">
                {items.length} {items.length === 1 ? "item" : "items"}
              </span>
            )}
          </h2>
          <button
            type="button"
            aria-label="Close cart"
            onClick={() => setIsCartOpen(false)}
            className="-mr-1.5 cursor-pointer rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <ShoppingBag className="h-8 w-8" />
            </div>
            <p className="text-lg font-bold text-slate-900">Your cart is empty</p>
            <p className="mb-6 mt-1 max-w-xs text-sm text-slate-500">Add products to place an order or download a quotation.</p>
            <Button
              onClick={() => goTo("/products")}
              className="h-10 cursor-pointer bg-[#024AE5] text-sm text-white shadow-none hover:bg-[#024AE5]/90"
            >
              Browse products
            </Button>
          </div>
        ) : (
          <>
            <ul className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
              {items.map((item) => (
                <CartLineItem
                  key={item.variantId}
                  item={item}
                  stock={stock[item.variantId]}
                  details={Object.entries(item.specifications ?? {})
                    .filter(([k, v]) => v && k !== "ShortDescription" && k !== "Tag")
                    .map(([k, v]) => `${k}: ${v}`)
                    .join(" · ")}
                />
              ))}
            </ul>

            <div className="shrink-0 space-y-4 border-t border-slate-200 px-4 py-4 sm:px-6 sm:py-5">
              <dl className="space-y-2 text-sm text-slate-600">
                <div className="flex justify-between gap-3">
                  <dt>Subtotal</dt>
                  <dd className="tabular-nums text-slate-900">{formatInr(subtotal)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>GST (estimated at 18%)</dt>
                  <dd className="tabular-nums text-slate-900">{formatInr(gstAmount)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-3 text-base font-bold text-slate-900">
                  <dt>Estimated total</dt>
                  <dd className="text-xl tabular-nums">{formatInr(totalAmount)}</dd>
                </div>
              </dl>

              <MinOrderNotice min={minOrderValue} value={totalAmount} />

              <div className="space-y-2">
                <Button
                  type="button"
                  onClick={() => goTo("/checkout")}
                  className="h-12 w-full cursor-pointer gap-2 bg-[#024AE5] text-sm font-bold text-white shadow-none hover:bg-[#024AE5]/90"
                >
                  Checkout <ArrowRight className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleDownloadQuote}
                  disabled={isQuoting}
                  className="h-10 w-full cursor-pointer gap-2 border-slate-200 text-sm font-semibold text-slate-700 shadow-none hover:border-[#024AE5]/40 hover:text-[#024AE5]"
                >
                  {isQuoting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
                  {isQuoting ? "Preparing quotation…" : "Download quotation (PDF)"}
                </Button>
              </div>
              <p className="text-center text-xs text-slate-500">Final GST and coupons are applied at checkout. Shipping is billed separately.</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
