"use client";

import { useState } from "react";
import { addSingleSku } from "@/actions/product-management";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { GstRateSelect } from "./GstRateSelect";
import { normalizeHsn } from "@/lib/invoice";

interface AddSkuModalProps {
  isOpen: boolean;
  onClose: () => void;
  productId: string;
  availableAttributes?: { id: string; name: string }[];
  availableTags?: { id: string; name: string }[];
}

export function AddSkuModal({ isOpen, onClose, productId, availableAttributes, availableTags }: AddSkuModalProps) {
  const activeAttributes = availableAttributes || availableTags || [];
  const [sku, setSku] = useState("");
  const [diameter, setDiameter] = useState("");
  const [fluteLength, setFluteLength] = useState("");
  const [overallLength, setOverallLength] = useState("");
  const [shankDiameter, setShankDiameter] = useState("");
  const [listPrice, setListPrice] = useState("");
  const [stockQuantity, setStockQuantity] = useState("0");
  const [minQuantity, setMinQuantity] = useState("0");
  const [triggerQuantity, setTriggerQuantity] = useState("0");
  const [minOrderQuantity, setMinOrderQuantity] = useState("1");
  // "" = no SKU-level GST %, use the Sales Settings default.
  const [gstRate, setGstRate] = useState("");
  const [hsnCode, setHsnCode] = useState("");
  const [selectedAttributeName, setSelectedAttributeName] = useState<string>("none");
  const [isLoading, setIsLoading] = useState(false);

  // Auto-ordering computes order size as min_quantity - trigger_quantity, so a
  // min at or below the trigger silently disables ordering for this SKU. Both
  // fields are in this form, so block the save rather than storing dead config.
  const triggerMisconfigured =
    Number(triggerQuantity) > 0 && Number(minQuantity) <= Number(triggerQuantity);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sku.trim()) {
      toast.error("SKU Code is required.");
      return;
    }
    if (triggerMisconfigured) {
      toast.error("Minimum SKU Quantity must be greater than Trigger Quantity.");
      return;
    }
    if (!normalizeHsn(hsnCode).ok) {
      toast.error("HSN code must be 4 to 8 digits.");
      return;
    }

    setIsLoading(true);
    const specs: any = {};
    if (selectedAttributeName && selectedAttributeName !== "none") {
      specs.Attribute = selectedAttributeName;
      specs.Tag = selectedAttributeName; // backward compatibility
    }

    const result = await addSingleSku(productId, {
      sku,
      diameter: diameter ? parseFloat(diameter) : null,
      flute_length: fluteLength ? parseFloat(fluteLength) : null,
      overall_length: overallLength ? parseFloat(overallLength) : null,
      shank_diameter: shankDiameter ? parseFloat(shankDiameter) : null,
      list_price: parseFloat(listPrice) || 0,
      stock_quantity: parseInt(stockQuantity, 10) || 0,
      min_quantity: Math.max(0, parseInt(minQuantity, 10) || 0),
      trigger_quantity: Math.max(0, parseInt(triggerQuantity, 10) || 0),
      min_order_quantity: Math.max(1, parseInt(minOrderQuantity, 10) || 1),
      gst_rate: gstRate === "" ? null : Number(gstRate),
      hsn_code: hsnCode.trim() || null,
      specifications: specs,
    });
    setIsLoading(false);

    if (result.error) {
      toast.error(result.error);
    } else {
      toast.success("SKU added successfully.");
      // Reset form
      setSku("");
      setDiameter("");
      setFluteLength("");
      setOverallLength("");
      setShankDiameter("");
      setListPrice("");
      setStockQuantity("0");
      setMinQuantity("0");
      setTriggerQuantity("0");
      setMinOrderQuantity("1");
      setGstRate("");
      setHsnCode("");
      setSelectedAttributeName("none");
      onClose();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl bg-white p-4 sm:p-6">
        <DialogHeader className="pb-3 border-b border-slate-200">
          <DialogTitle className="text-xl font-bold text-slate-900">
            Add New SKU
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Manually add a single SKU variant to this product family.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-700">SKU Code <span className="text-red-500">*</span></Label>
            <Input
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="e.g. SIH55E2A04050-1.0"
              className="h-9 text-xs border-slate-200"
              required
            />
          </div>

          {activeAttributes && activeAttributes.length > 0 && (
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Attribute Assignment</Label>
              <Select value={selectedAttributeName} onValueChange={setSelectedAttributeName}>
                <SelectTrigger className="h-9 text-xs border-slate-200">
                  <SelectValue placeholder="Select Attribute" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none" className="text-xs italic text-slate-400">-- No Attribute --</SelectItem>
                  {activeAttributes.map((t) => (
                    <SelectItem key={t.id} value={t.name} className="text-xs font-medium">{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Diameter (D)</Label>
              <Input
                type="number"
                step="0.01"
                value={diameter}
                onChange={(e) => setDiameter(e.target.value)}
                className="h-9 text-xs border-slate-200"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Flute Length (H)</Label>
              <Input
                type="number"
                step="0.01"
                value={fluteLength}
                onChange={(e) => setFluteLength(e.target.value)}
                className="h-9 text-xs border-slate-200"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Overall Length (L)</Label>
              <Input
                type="number"
                step="0.01"
                value={overallLength}
                onChange={(e) => setOverallLength(e.target.value)}
                className="h-9 text-xs border-slate-200"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Shank Dia (D2)</Label>
              <Input
                type="number"
                step="0.01"
                value={shankDiameter}
                onChange={(e) => setShankDiameter(e.target.value)}
                className="h-9 text-xs border-slate-200"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700 whitespace-nowrap">List Price (₹)</Label>
              <Input
                type="number"
                step="0.01"
                value={listPrice}
                onChange={(e) => setListPrice(e.target.value)}
                className="h-9 text-xs border-slate-200"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700 whitespace-nowrap">Stock Quantity</Label>
              <Input
                type="number"
                value={stockQuantity}
                onChange={(e) => setStockQuantity(e.target.value)}
                className="h-9 text-xs border-slate-200"
              />
            </div>
          </div>

          {/* Tax: used on invoices. Blank GST % falls back to the Sales Settings default. */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700 whitespace-nowrap">GST %</Label>
              <GstRateSelect value={gstRate} onChange={setGstRate} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700 whitespace-nowrap">HSN Code</Label>
              <Input
                inputMode="numeric"
                maxLength={8}
                value={hsnCode}
                onChange={(e) => setHsnCode(e.target.value.replace(/\D/g, ""))}
                placeholder="e.g. 82090010"
                className="h-9 text-xs border-slate-200"
              />
            </div>
          </div>

          {/* The three quantity settings share a row so they read as one group. */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700 whitespace-nowrap">Minimum SKU Quantity</Label>
              <Input
                type="number"
                min="0"
                step="1"
                value={minQuantity}
                onChange={(e) => setMinQuantity(e.target.value)}
                placeholder="0"
                className="h-9 text-xs border-slate-200"
              />
              <p className="text-[11px] text-slate-400 leading-tight">Restock target level</p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700 whitespace-nowrap">Trigger Quantity</Label>
              <Input
                type="number"
                min="0"
                step="1"
                value={triggerQuantity}
                onChange={(e) => setTriggerQuantity(e.target.value)}
                placeholder="0"
                className="h-9 text-xs border-slate-200"
              />
              <p className="text-[11px] text-slate-400 leading-tight">Auto-order fires at or below this. 0 = off</p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700 whitespace-nowrap">Minimum Order Quantity</Label>
              <Input
                type="number"
                min="1"
                step="1"
                value={minOrderQuantity}
                onChange={(e) => setMinOrderQuantity(e.target.value)}
                placeholder="1"
                className="h-9 text-xs border-slate-200"
              />
              <p className="text-[11px] text-slate-400 leading-tight">Customer&apos;s minimum purchase quantity. Defaults to 1.</p>
            </div>
          </div>

          {triggerMisconfigured ? (
            <p className="text-[12px] text-red-600" role="alert">
              Minimum SKU Quantity must be greater than Trigger Quantity, otherwise
              auto-ordering cannot work for this SKU.
            </p>
          ) : null}

          <div className="modal-actions flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isLoading}
              className="h-9 text-xs shadow-none border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading || triggerMisconfigured}
              className="h-9 text-xs shadow-none bg-[#024AE5] hover:bg-[#024AE5]/90 text-white px-6"
            >
              {isLoading && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
              Save SKU
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
