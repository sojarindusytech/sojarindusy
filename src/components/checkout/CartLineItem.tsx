"use client";

import Image from "next/image";
import { Minus, Package, Plus } from "lucide-react";
import { useCart, type CartItem } from "@/context/CartContext";
import { formatInr } from "@/lib/pricing";

const STEP_BUTTON =
  "flex h-8 w-8 cursor-pointer items-center justify-center text-slate-600 hover:text-[#024AE5] disabled:pointer-events-none disabled:opacity-40";

/** One cart line (photo, name, SKU, quantity, price), shared by the cart drawer and the checkout summary. */
export function CartLineItem({
  item,
  details,
  stock,
  disabled = false,
}: {
  item: CartItem;
  details?: string;
  /** Units free to sell, when known. Ordering more is allowed; the line then says the rest ships later. */
  stock?: number;
  disabled?: boolean;
}) {
  const { updateQuantity, removeItem } = useCart();
  return (
    <li className="flex gap-3 py-4 first:pt-0">
      <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
        {item.image ? (
          <Image src={item.image} alt="" fill sizes="64px" className="object-contain p-1" />
        ) : (
          <Package className="h-6 w-6 text-slate-300" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <p className="line-clamp-2 text-sm font-semibold text-slate-900">{item.title}</p>
          <p className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">{formatInr(item.unitPrice * item.quantity)}</p>
        </div>
        <p className="mt-0.5 break-all text-xs text-slate-500">
          {item.sku} · {formatInr(item.unitPrice)} each
        </p>
        {details && <p className="mt-1 line-clamp-2 text-xs text-slate-500">{details}</p>}
        <div className="mt-2 flex items-center gap-3">
          <div className="flex items-center rounded-md border border-slate-200 bg-white">
            <button
              type="button"
              aria-label={`Decrease quantity of ${item.sku}`}
              disabled={disabled || item.quantity <= 1}
              onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
              className={STEP_BUTTON}
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-8 px-1 text-center text-sm font-semibold tabular-nums">{item.quantity}</span>
            <button
              type="button"
              aria-label={`Increase quantity of ${item.sku}`}
              disabled={disabled}
              onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
              className={STEP_BUTTON}
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <button
            type="button"
            aria-label={`Remove ${item.sku}`}
            disabled={disabled}
            onClick={() => removeItem(item.variantId)}
            className="cursor-pointer text-xs font-medium text-slate-500 hover:text-rose-600 disabled:pointer-events-none disabled:opacity-40"
          >
            Remove
          </button>
        </div>
        {stock !== undefined && item.quantity > stock && (
          <p role="status" className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-xs text-amber-900">
            {stock > 0
              ? `Only ${stock} in stock. The other ${item.quantity - stock} will take approximately 1 month to be delivered.`
              : "Out of stock. Delivery will take approximately 1 month."}
          </p>
        )}
      </div>
    </li>
  );
}
