"use client";

import { useState, useTransition } from "react";
import toast from "react-hot-toast";
import { createManualPurchaseOrder, getPoManufacturerOptions } from "@/actions/purchase-order";
import { type InvoiceSkuHit } from "@/actions/invoice";
import { useFormData } from "@/lib/use-form-data";
import { DocNumberField, SkuPicker } from "@/components/admin/documents/DocParts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";

/** Create a purchase order by hand. The parent mounts it only while open. */
export function PurchaseOrderFormModal({ onOpenChange, onCreated }: { onOpenChange: (open: boolean) => void; onCreated: () => void }) {
  const [pending, startTransition] = useTransition();
  const [sku, setSku] = useState<InvoiceSkuHit | null>(null);
  const [quantity, setQuantity] = useState("");
  const [notes, setNotes] = useState("");
  const [manual, setManual] = useState(false);
  const [manualNumber, setManualNumber] = useState("");
  // Cached (prefetched by the purchase orders page), so the list is ready on open.
  const options = useFormData(getPoManufacturerOptions);
  // undefined = not touched yet, so it follows the Sales Settings default; "" = no one in particular.
  const [picked, setPicked] = useState<string | undefined>(undefined);
  const manufacturerId = picked ?? options?.defaultId ?? "";

  const submit = () => {
    if (!sku) return void toast.error("Select a SKU.");
    startTransition(async () => {
      const res = await createManualPurchaseOrder({
        variantId: sku.id,
        quantity: Number(quantity),
        notes,
        manualNumber: manual ? manualNumber : null,
        manufacturerId: manufacturerId || null,
      });
      if (res.success && res.order) {
        toast.success(`Purchase order ${res.order.order_number} created.`);
        onCreated();
      } else {
        toast.error(res.error || "Failed to create purchase order.");
      }
    });
  };

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>New Purchase Order</DialogTitle>
          <DialogDescription>Order stock from the manufacturer by hand, outside the automatic low-stock trigger.</DialogDescription>
        </DialogHeader>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2 space-y-1.5">
            <Label>SKU *</Label>
            {sku ? (
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                <span><span className="font-bold text-slate-900">{sku.sku}</span><span className="text-slate-500"> · {sku.title} · {sku.available} available</span></span>
                <button type="button" className="text-[#024AE5] font-semibold cursor-pointer" onClick={() => setSku(null)}>Change</button>
              </div>
            ) : (
              <SkuPicker onPick={setSku} placeholder="Search SKU…" showStock />
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Quantity *</Label>
            <Input type="number" min={1} step={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="Units to order" className="h-9 text-xs" />
          </div>

          <div className="space-y-1.5">
            <Label>Manufacturer</Label>
            <Select value={manufacturerId || "none"} onValueChange={(v) => setPicked(v === "none" ? "" : v)} disabled={!options}>
              <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Loading…" /></SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="none" className="text-xs">All manufacturers (no one in particular)</SelectItem>
                {options?.manufacturers.map((m) => (
                  <SelectItem key={m.id} value={m.id} className="text-xs">{m.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="sm:col-span-2 space-y-1.5">
            <Label>Notes (optional)</Label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="text-xs" />
          </div>

          <div className="sm:col-span-2">
            <DocNumberField label="PO number" manual={manual} onManualChange={setManual} value={manualNumber} onValueChange={setManualNumber} preview={null} placeholder="e.g. SI/PO/25-26/04" />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>Cancel</Button>
          <Button onClick={submit} disabled={pending || !options}>{pending ? "Creating..." : "Create Purchase Order"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
