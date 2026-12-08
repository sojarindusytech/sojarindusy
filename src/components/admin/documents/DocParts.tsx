"use client";

import { useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import type { InvoiceSkuHit } from "@/actions/invoice";
import { Highlight } from "@/components/common/Highlight";
import { useSkuSearch } from "@/components/admin/useSkuSearch";
import { SkuSearchStatus } from "@/components/admin/SkuSearchStatus";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Shared pieces of the document forms (invoice, quote, debit note, PO, RFQ, credit note). */

export const inr = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Section title used by every document form. */
export function DocSection({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-3", className)}>
      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">{title}</h3>
      {children}
    </div>
  );
}

/** "Enter … number manually" toggle with the auto-number preview. */
export function DocNumberField({
  label,
  manual,
  onManualChange,
  value,
  onValueChange,
  preview,
  placeholder,
  alwaysManual = false,
}: {
  /** e.g. "invoice number" */
  label: string;
  manual: boolean;
  onManualChange: (v: boolean) => void;
  value: string;
  onValueChange: (v: string) => void;
  /** Next automatic number, or null when only the server knows it. */
  preview: string | null;
  placeholder: string;
  /** Editing an issued document: the number is always typed. */
  alwaysManual?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      {alwaysManual ? (
        <p className="text-xs font-semibold text-slate-800 first-letter:uppercase">{label}</p>
      ) : (
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
          <input type="checkbox" checked={manual} onChange={(e) => onManualChange(e.target.checked)} className="h-4 w-4 accent-[#024AE5]" />
          Enter {label} manually
        </label>
      )}
      {manual || alwaysManual ? (
        <Input placeholder={placeholder} value={value} onChange={(e) => onValueChange(e.target.value)} className="h-9 text-xs font-mono" />
      ) : (
        <p className="text-[12px] text-slate-500">
          {preview === null ? (
            "The next number from Sales Settings is assigned automatically."
          ) : (
            <>
              Next number: <span className="font-mono font-bold text-slate-800">{preview || "…"}</span>
            </>
          )}
        </p>
      )}
    </div>
  );
}

/** SKU search box with a results list. Enter adds the first hit, so items go in without the mouse. */
export function SkuPicker({
  onPick,
  placeholder = "Search SKU to add…",
  showStock = false,
  className,
}: {
  onPick: (hit: InvoiceSkuHit) => void;
  placeholder?: string;
  showStock?: boolean;
  className?: string;
}) {
  const [query, setQuery] = useState("");
  const { hits, loading } = useSkuSearch(query);
  const pick = (h: InvoiceSkuHit) => {
    onPick(h);
    setQuery("");
  };
  return (
    <div className={cn("relative", className)}>
      <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
      <Input
        placeholder={placeholder}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && hits[0]) {
            e.preventDefault();
            pick(hits[0]);
          } else if (e.key === "Escape") setQuery("");
        }}
        className="pl-8 h-9 text-xs"
      />
      {query.trim() && (
        <div className="absolute z-20 mt-1 w-full max-h-56 overflow-auto rounded-lg border border-slate-200 bg-white shadow-lg">
          {(loading || hits.length === 0) && <SkuSearchStatus loading={loading} />}
          {hits.map((h, i) => (
            <button
              key={h.id}
              type="button"
              onClick={() => pick(h)}
              className={cn("w-full text-left px-3 py-2 hover:bg-blue-50 text-xs", i === 0 && "bg-slate-50")}
            >
              <span className="font-bold text-slate-900"><Highlight text={h.sku} query={query} /></span>
              <span className="text-slate-500"> · {h.size}{h.size !== h.title && ` · ${h.title}`} · {inr(h.list_price)}</span>
              {showStock && <span className={h.available > 0 ? "text-emerald-700" : "text-rose-600"}> · {h.available} available</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export interface LineRow {
  key: number;
  name: string;
  sku: string;
  description: string;
  hsn: string;
  quantity: string;
  unitPrice: string;
  discountPct: string;
  /** "" = use the default rate */
  gstRate: string;
  /** Units that can still be sold (catalogue lines picked in this session); undefined = unknown. */
  available?: number;
}

let rowKey = 0;
export const blankLine = (over: Partial<LineRow> = {}): LineRow => ({
  key: ++rowKey, name: "", sku: "", description: "", hsn: "", quantity: "1", unitPrice: "", discountPct: "", gstRate: "", ...over,
});

/** A catalogue SKU as a line: price, HSN and GST from the SKU. */
export const lineFromSku = (hit: InvoiceSkuHit): LineRow =>
  blankLine({
    name: hit.sku, sku: hit.sku, description: hit.size, hsn: hit.hsn_code ?? "",
    unitPrice: String(hit.list_price), gstRate: hit.gst_rate === null ? "" : String(hit.gst_rate), available: hit.available,
  });

/** Lines that have a name, in the shape computeInvoice and the save actions take. */
export const filledLines = (rows: LineRow[]) => rows.filter((r) => r.name.trim());
export const toLinePayload = (r: LineRow) => ({
  name: r.name, sku: r.sku || null, description: r.description || null, hsn: r.hsn || null,
  quantity: Number(r.quantity), unitPrice: Number(r.unitPrice), discountPct: Number(r.discountPct) || 0,
  gstRate: r.gstRate === "" ? null : Number(r.gstRate),
});

/** Items section of invoice and quotation: SKU search, editable lines, add custom line. */
export function LineItemsEditor({
  rows,
  setRows,
  amounts,
  gstEnabled,
  defaultRate,
  priceLabel = "Price",
  showStock = false,
}: {
  rows: LineRow[];
  setRows: React.Dispatch<React.SetStateAction<LineRow[]>>;
  /** Computed amount per filled line, in filledLines() order. */
  amounts: number[];
  gstEnabled: boolean;
  defaultRate: number;
  priceLabel?: string;
  /** Show the SKU's sellable stock and warn when a quantity is above it. */
  showStock?: boolean;
}) {
  const patch = (key: number, p: Partial<LineRow>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));
  const filled = filledLines(rows);
  const add = (hit: InvoiceSkuHit) =>
    setRows((rs) => {
      const row = lineFromSku(hit);
      // Replace a still-empty first row instead of leaving it dangling.
      return rs.length === 1 && !rs[0].name && !rs[0].unitPrice ? [row] : [...rs, row];
    });

  return (
    <div className="space-y-2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Items</h3>
        <SkuPicker onPick={add} showStock={showStock} className="sm:w-96" />
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full text-xs min-w-[860px]">
          <thead className="bg-slate-50 text-[12px] uppercase tracking-wider text-slate-500">
            <tr>
              <th className="text-left p-2">Item</th>
              <th className="p-2 w-28">HSN / SAC</th>
              <th className="p-2 w-20">Qty</th>
              <th className="p-2 w-28">{priceLabel}</th>
              <th className="p-2 w-20">Disc %</th>
              <th className="p-2 w-20">GST %</th>
              <th className="text-right p-2 w-28">Amount</th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const i = filled.findIndex((x) => x.key === r.key);
              return (
                <tr key={r.key} className="border-t border-slate-100 align-top">
                  <td className="p-1.5">
                    <Input placeholder="Item name / SKU" value={r.name} onChange={(e) => patch(r.key, { name: e.target.value })} className="h-8 text-xs" />
                    <Input placeholder="Description (optional)" value={r.description} onChange={(e) => patch(r.key, { description: e.target.value })} className="h-7 text-[12px] mt-1 text-slate-500" />
                  </td>
                  <td className="p-1.5"><Input placeholder="HSN / SAC" value={r.hsn} onChange={(e) => patch(r.key, { hsn: e.target.value })} className="h-8 text-xs font-mono" /></td>
                  <td className="p-1.5">
                    <Input type="number" min={0} value={r.quantity} onChange={(e) => patch(r.key, { quantity: e.target.value })} className="h-8 text-xs" />
                    {showStock && r.sku && r.available !== undefined && Number(r.quantity) > r.available ? (
                      <p className="text-[11px] text-rose-600 mt-0.5 leading-tight">Only {r.available} available</p>
                    ) : null}
                  </td>
                  <td className="p-1.5"><Input type="number" min={0} step="0.01" value={r.unitPrice} onChange={(e) => patch(r.key, { unitPrice: e.target.value })} className="h-8 text-xs" /></td>
                  <td className="p-1.5"><Input type="number" min={0} max={100} step="0.01" value={r.discountPct} onChange={(e) => patch(r.key, { discountPct: e.target.value })} className="h-8 text-xs" /></td>
                  <td className="p-1.5"><Input type="number" min={0} max={100} step="0.01" placeholder={String(defaultRate)} disabled={!gstEnabled} value={r.gstRate} onChange={(e) => patch(r.key, { gstRate: e.target.value })} className="h-8 text-xs" /></td>
                  <td className="p-1.5 text-right font-semibold text-slate-900 pt-3">{i >= 0 && amounts[i] !== undefined ? inr(amounts[i]) : "—"}</td>
                  <td className="p-1.5 pt-2">
                    <button type="button" aria-label="Remove item" disabled={rows.length === 1} onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} className="text-slate-400 hover:text-red-600 disabled:opacity-30">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => setRows((rs) => [...rs, blankLine()])}>
        <Plus className="h-3.5 w-3.5" /> Add custom line
      </Button>
    </div>
  );
}

/** Taxable / CGST+SGST or IGST / round off / total. */
export function DocTotals({
  totals,
  intraState,
  gstEnabled,
  className,
}: {
  totals: { taxableTotal: number; cgstTotal: number; sgstTotal: number; igstTotal: number; roundOff: number; total: number };
  intraState: boolean;
  gstEnabled: boolean;
  className?: string;
}) {
  const row = (label: string, v: number) => (
    <div className="flex justify-between"><span className="text-slate-500">{label}</span><span>{inr(v)}</span></div>
  );
  return (
    <div className={cn("w-full sm:w-72 space-y-1 text-xs", className)}>
      {row("Taxable amount", totals.taxableTotal)}
      {gstEnabled && (intraState ? <>{row("CGST", totals.cgstTotal)}{row("SGST", totals.sgstTotal)}</> : row("IGST", totals.igstTotal))}
      {row("Round off", totals.roundOff)}
      <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-slate-900"><span>Total</span><span>{inr(totals.total)}</span></div>
    </div>
  );
}
