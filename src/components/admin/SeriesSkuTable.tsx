"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Pencil, Trash2 } from "lucide-react";
import { deleteSku } from "@/actions/product-management";
import { EditSkuModal } from "@/components/admin/EditSkuModal";
import { ConfirmActionDialog } from "@/components/common/ConfirmActionDialog";
import { formatInr } from "@/lib/pricing";
import type { ProductVariant } from "@/types/database.types";

const num = (v: number | null | undefined) => (v == null ? "–" : String(v));

/**
 * A product's existing SKUs (one series, or the ones without a series) inside the product edit
 * form, each editable and deletable in place. Saves straight away, like the products table.
 */
export function SeriesSkuTable({
  variants,
  attributes,
  onSaved,
  onRemoved,
}: {
  variants: ProductVariant[];
  attributes: { id: string; name: string }[];
  onSaved: (v: ProductVariant) => void;
  onRemoved: (id: string) => void;
}) {
  const [editing, setEditing] = useState<ProductVariant | null>(null);
  const [removing, setRemoving] = useState<ProductVariant | null>(null);

  if (variants.length === 0) return null;

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200">
      <div className="max-h-80 overflow-auto">
        <table className="w-full min-w-[640px] text-xs">
          <thead className="sticky top-0 z-10 bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2">SKU</th>
              <th className="px-2 py-2 text-right">D</th>
              <th className="px-2 py-2 text-right">H</th>
              <th className="px-2 py-2 text-right">L</th>
              <th className="px-2 py-2 text-right">D2</th>
              <th className="px-2 py-2 text-right">Price</th>
              <th className="px-2 py-2 text-right">Stock</th>
              <th className="px-3 py-2 text-right">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {variants.map((v) => (
              <tr key={v.id} className="hover:bg-slate-50/70">
                <td className="px-3 py-2 font-mono font-semibold text-slate-800">{v.sku}</td>
                <td className="px-2 py-2 text-right tabular-nums">{num(v.diameter)}</td>
                <td className="px-2 py-2 text-right tabular-nums">{num(v.flute_length)}</td>
                <td className="px-2 py-2 text-right tabular-nums">{num(v.overall_length)}</td>
                <td className="px-2 py-2 text-right tabular-nums">{num(v.shank_diameter)}</td>
                <td className="px-2 py-2 text-right tabular-nums">{formatInr(Number(v.list_price) || 0)}</td>
                <td className="px-2 py-2 text-right tabular-nums">{v.stock_quantity}</td>
                <td className="px-3 py-1.5">
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => setEditing(v)}
                      title={`Edit ${v.sku}`}
                      className="rounded-md p-1.5 text-slate-500 hover:bg-blue-50 hover:text-[#024AE5]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRemoving(v)}
                      title={`Delete ${v.sku}`}
                      className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <EditSkuModal
          isOpen
          variant={editing}
          onSaved={onSaved}
          onClose={() => setEditing(null)}
          availableAttributes={attributes}
          availableTags={attributes}
        />
      )}

      <ConfirmActionDialog
        open={!!removing}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Delete SKU ${removing?.sku ?? ""}?`}
        description="If this SKU has stock history it is archived instead: hidden from the store, its logs kept."
        confirmLabel="Delete SKU"
        busyLabel="Deleting…"
        onConfirm={async () => {
          const r = await deleteSku(removing!.id);
          if (r.error) return { error: r.error };
          toast.success(r.archived ? "SKU archived (history and logs preserved)." : "SKU deleted.");
          onRemoved(removing!.id);
        }}
      />
    </div>
  );
}
