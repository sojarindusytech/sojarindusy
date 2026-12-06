"use client";

import { DocumentViewer } from "@/components/common/DocumentViewer";
import { useMemo, useState } from "react";
import { Download, Eye, Search, Wallet } from "lucide-react";
import type { Payment } from "@/types/database.types";
import type { RefundRow } from "@/actions/refund";
import { PAYMENT_MODES, allocationLabel, modeLabel } from "@/lib/payments";

import { Card } from "@/components/ui/card";
import { IconAction } from "@/components/common/IconAction";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DateRangeFilter, useDateRangeFilter } from "@/components/common/DateRangeFilter";
import { isWithinDateRange } from "@/lib/date-range";
import { useUrlState } from "@/lib/use-url-state";

const inr = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (iso: string) => iso.split("-").reverse().join("-");

function appliedTo(p: Payment): string {
  // The admin's note on an "other" line is internal; customers just see "Other".
  const parts = (p.allocations ?? []).map((a) => allocationLabel({ ...a, note: null }));
  return parts.length ? parts.join(", ") : "—";
}

/** The signed-in customer's receipts, with the same PDF the admin issues. */
export function CustomerPaymentsView({ payments, refunds = [] }: { payments: Payment[]; refunds?: RefundRow[] }) {
  const [viewing, setViewing] = useState<Payment | null>(null);

  const [search, setSearch] = useUrlState("q");
  const [mode, setMode] = useUrlState("mode", "all");
  const dates = useDateRangeFilter();
  const q = search.trim().toLowerCase();
  const shown = useMemo(
    () =>
      payments.filter(
        (p) =>
          (mode === "all" || p.mode === mode) &&
          isWithinDateRange(p.payment_date, dates.range, dates.from, dates.to) &&
          (!q || p.receipt_number.toLowerCase().includes(q) || appliedTo(p).toLowerCase().includes(q) || (p.reference ?? "").toLowerCase().includes(q))
      ),
    [payments, mode, dates.range, dates.from, dates.to, q]
  );
  const usedModes = PAYMENT_MODES.filter((m) => payments.some((p) => p.mode === m.value));
  const total = shown.reduce((s, p) => s + p.amount, 0);
  const filtering = !!q || mode !== "all" || dates.range !== "all";

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Payments & Receipts</h1>
          <p className="text-xs text-slate-500">Payments we have received from you, and the invoices they were applied to.</p>
        </div>
        {payments.length > 0 && (
          <div className="text-right">
            <div className="text-[12px] font-bold uppercase tracking-wider text-slate-500">{filtering ? "Received (filtered)" : "Total received"}</div>
            <div className="text-lg font-bold text-[#024AE5]">{inr(total)}</div>
          </div>
        )}
      </div>

        <Card className="p-3 bg-white border border-slate-200 shadow-none rounded-xl">
          <div className="flex flex-col lg:flex-row lg:items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                aria-label="Search receipts"
                placeholder="Search receipt #, invoice or reference…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 h-9 text-xs bg-slate-50/50 border-slate-200 focus:bg-white"
              />
            </div>
            <Select value={mode} onValueChange={setMode}>
              <SelectTrigger className="h-9 text-xs bg-slate-50/50 border-slate-200 w-full lg:w-[170px]" aria-label="Payment mode">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="all" className="text-xs">All modes</SelectItem>
                {usedModes.map((m) => (
                  <SelectItem key={m.value} value={m.value} className="text-xs">{modeLabel(m.value).replace(/ \(.*\)$/, "")}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <DateRangeFilter state={dates} />
          </div>
          {filtering && <p className="mt-2 text-[12px] text-slate-500">Showing {shown.length} of {payments.length} receipts</p>}
        </Card>

      <Card className="border-slate-200 bg-white shadow-none rounded-xl overflow-hidden">
        <div className="overflow-x-auto [scrollbar-width:thin]">
          <Table className="min-w-[680px]">
            <TableHeader className="bg-slate-50">
              <TableRow className="text-xs whitespace-nowrap">
                <TableHead className="font-bold text-slate-700">Receipt #</TableHead>
                <TableHead className="font-bold text-slate-700">Date</TableHead>
                <TableHead className="font-bold text-slate-700">Mode</TableHead>
                <TableHead className="font-bold text-slate-700">Applied To</TableHead>
                <TableHead className="font-bold text-slate-700 text-right">Amount</TableHead>
                <TableHead className="font-bold text-slate-700 text-right pr-4">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.length > 0 && shown.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-10 text-slate-500 text-xs">No receipts match these filters.</TableCell>
                </TableRow>
              ) : payments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-14 text-slate-500 text-xs">
                    <div className="space-y-2">
                      <Wallet className="h-8 w-8 text-slate-300 mx-auto" />
                      <p className="font-semibold text-slate-700 text-sm">No payments yet</p>
                      <p className="text-slate-400 max-w-sm mx-auto leading-relaxed text-[12px]">Receipts appear here when we record a payment from you.</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                shown.map((p) => (
                  <TableRow key={p.id} className="text-xs hover:bg-slate-50 whitespace-nowrap">
                    <TableCell className="font-mono font-bold text-[#024AE5]">{p.receipt_number}</TableCell>
                    <TableCell className="text-slate-500">{fmtDate(p.payment_date)}</TableCell>
                    <TableCell className="text-slate-600">{modeLabel(p.mode).replace(/ \(.*\)$/, "")}</TableCell>
                    <TableCell className="text-slate-600 max-w-[220px] truncate" title={appliedTo(p)}>{appliedTo(p)}</TableCell>
                    <TableCell className="font-mono font-bold text-slate-900 text-right">{inr(p.amount)}</TableCell>
                    <TableCell className="text-right pr-4">
                      <IconAction label="View receipt" onClick={() => setViewing(p)}><Eye /></IconAction>
                      <IconAction label="Download receipt" href={`/api/payments/${p.id}/pdf?download=1`}><Download /></IconAction>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {refunds.length > 0 && (
        <Card className="border border-slate-200 shadow-none rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900">Refunds</h2>
            <p className="text-[12px] text-slate-500">Money sent back to you. Online refunds reach your card or UPI in 5-7 working days.</p>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow className="text-xs">
                  <TableHead className="font-bold text-slate-700 pl-4">Refund No.</TableHead>
                  <TableHead className="font-bold text-slate-700">Date</TableHead>
                  <TableHead className="font-bold text-slate-700">Reason</TableHead>
                  <TableHead className="font-bold text-slate-700">Status</TableHead>
                  <TableHead className="font-bold text-slate-700 text-right pr-4">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {refunds.map((r) => (
                  <TableRow key={r.id} className="text-xs whitespace-nowrap">
                    <TableCell className="font-mono font-bold text-slate-800 pl-4">{r.refund_number}</TableCell>
                    <TableCell className="text-slate-500">{fmtDate(r.refund_date)}</TableCell>
                    <TableCell className="text-slate-600 max-w-[260px] truncate" title={r.reason}>{r.reason}</TableCell>
                    <TableCell className={r.status === "processed" ? "text-emerald-700 font-semibold" : "text-amber-700 font-semibold"}>
                      {r.status === "processed" ? "Refunded" : "In progress"}
                    </TableCell>
                    <TableCell className="font-mono font-bold text-slate-900 text-right pr-4">{inr(Number(r.amount))}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      <DocumentViewer doc={viewing ? { key: viewing.id, title: viewing.receipt_number, subtitle: fmtDate(viewing.payment_date), src: `/api/payments/${viewing.id}/pdf` } : null} onClose={() => setViewing(null)} />
    </div>
  );
}
