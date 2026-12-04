"use client";

import { DocumentViewer } from "@/components/common/DocumentViewer";
import { useMemo, useState } from "react";
import { Download, Eye, ReceiptIndianRupee as Receipt, Search } from "lucide-react";
import type { InvoiceListRow } from "@/actions/invoice";
import type { DebitNoteListRow } from "@/actions/debit-note";
import { debitNoteReasonLabel } from "@/lib/debit-notes";
import { Card } from "@/components/ui/card";
import { IconAction } from "@/components/common/IconAction";

import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DateRangeFilter, useDateRangeFilter } from "@/components/common/DateRangeFilter";
import { isWithinDateRange } from "@/lib/date-range";
import { useUrlState } from "@/lib/use-url-state";

const inr = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (iso: string) => iso.split("-").reverse().join("-");

/** The document open in the PDF viewer: an invoice or a debit note. */
interface Viewing {
  id: string;
  number: string;
  date: string;
  pdfUrl: string;
}

export function CustomerInvoicesView({
  invoices,
  debitNotes = [],
}: {
  invoices: InvoiceListRow[];
  debitNotes?: DebitNoteListRow[];
}) {
  const [viewing, setViewing] = useState<Viewing | null>(null);

  const [search, setSearch] = useUrlState("q");
  const [kind, setKind] = useUrlState("type", "all");
  const dates = useDateRangeFilter();
  const q = search.trim().toLowerCase();
  const shownInvoices = useMemo(
    () =>
      invoices.filter(
        (i) =>
          (kind === "all" || (kind === "gst") === !!i.gst_enabled) &&
          isWithinDateRange(i.invoice_date, dates.range, dates.from, dates.to) &&
          (!q || [i.invoice_number, i.po_number].some((v) => v?.toLowerCase().includes(q)))
      ),
    [invoices, kind, dates.range, dates.from, dates.to, q]
  );
  const shownNotes = useMemo(
    () =>
      debitNotes.filter(
        (d) =>
          isWithinDateRange(d.debit_note_date, dates.range, dates.from, dates.to) &&
          (!q || [d.debit_note_number, d.invoice_number].some((v) => v?.toLowerCase().includes(q)))
      ),
    [debitNotes, dates.range, dates.from, dates.to, q]
  );
  const filtering = !!q || kind !== "all" || dates.range !== "all";

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">Invoices</h1>
        <p className="text-xs text-slate-500">
          Tax invoices are issued once your order is delivered. Use them for accounting and Input Tax Credit (ITC).
        </p>
      </div>

      <Card className="p-3 bg-white border border-slate-200 shadow-none rounded-xl">
          <div className="flex flex-col lg:flex-row lg:items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                aria-label="Search invoices"
                placeholder="Search invoice # or PO…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 h-9 text-xs bg-slate-50/50 border-slate-200 focus:bg-white"
              />
            </div>
            <Select value={kind} onValueChange={setKind}>
              <SelectTrigger className="h-9 text-xs bg-slate-50/50 border-slate-200 w-full lg:w-[150px]" aria-label="Invoice type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="all" className="text-xs">All types</SelectItem>
                <SelectItem value="gst" className="text-xs">Tax invoice</SelectItem>
                <SelectItem value="plain" className="text-xs">Invoice (no GST)</SelectItem>
              </SelectContent>
            </Select>
            <DateRangeFilter state={dates} />
          </div>
          {filtering && (
            <p className="mt-2 text-[12px] text-slate-500">
              Showing {shownInvoices.length} of {invoices.length} invoices
              {debitNotes.length > 0 && `, ${shownNotes.length} of ${debitNotes.length} debit notes`}
            </p>
          )}
        </Card>

      <Card className="border-slate-200 bg-white shadow-none rounded-xl overflow-hidden">
        <div className="overflow-x-auto [scrollbar-width:thin]">
          <Table className="min-w-[650px]">
            <TableHeader className="bg-slate-50">
              <TableRow className="text-xs">
                <TableHead className="font-bold text-slate-700">Invoice #</TableHead>
                <TableHead className="font-bold text-slate-700">Date</TableHead>
                <TableHead className="font-bold text-slate-700">PO / Order</TableHead>
                <TableHead className="font-bold text-slate-700">Type</TableHead>
                <TableHead className="font-bold text-slate-700">Total (₹)</TableHead>
                <TableHead className="font-bold text-slate-700 text-right pr-4">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.length > 0 && shownInvoices.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-10 text-slate-500 text-xs">No invoices match these filters.</TableCell>
                </TableRow>
              ) : invoices.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-14 text-slate-500 text-xs">
                    <div className="space-y-2">
                      <Receipt className="h-8 w-8 text-slate-300 mx-auto" />
                      <p className="font-semibold text-slate-700 text-sm">No Invoices Yet</p>
                      <p className="text-slate-400 max-w-sm mx-auto leading-relaxed text-[12px]">
                        Your invoice appears here once an order reaches <strong>Delivered</strong> status.
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                shownInvoices.map((inv) => (
                  <TableRow key={inv.id} className="text-xs hover:bg-slate-50">
                    <TableCell className="font-mono font-bold text-[#024AE5] whitespace-nowrap">{inv.invoice_number}</TableCell>
                    <TableCell className="text-slate-500 whitespace-nowrap">{fmtDate(inv.invoice_date)}</TableCell>
                    <TableCell className="text-slate-600">{inv.po_number || "—"}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-[11px]">{inv.gst_enabled ? "Tax Invoice" : "Invoice"}</Badge>
                    </TableCell>
                    <TableCell className="font-mono font-bold text-slate-900">{inr(Number(inv.total_amount))}</TableCell>
                    <TableCell className="text-right pr-4 whitespace-nowrap">
                      <IconAction
                        label="View invoice"
                        onClick={() => setViewing({ id: inv.id, number: inv.invoice_number, date: inv.invoice_date, pdfUrl: `/api/invoices/${inv.id}/pdf` })}
                      >
                        <Eye />
                      </IconAction>
                      <IconAction label="Download invoice" href={`/api/invoices/${inv.id}/pdf?download=1`}><Download /></IconAction>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {shownNotes.length > 0 && (
        <div className="space-y-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Debit Notes</h2>
            <p className="text-xs text-slate-500">
              Additional amounts charged against an invoice (for example a revised price or freight). Claim the GST on them as Input Tax Credit like an invoice.
            </p>
          </div>
          <Card className="border-slate-200 bg-white shadow-none rounded-xl overflow-hidden">
            <div className="overflow-x-auto [scrollbar-width:thin]">
              <Table className="min-w-[650px]">
                <TableHeader className="bg-slate-50">
                  <TableRow className="text-xs">
                    <TableHead className="font-bold text-slate-700">Debit Note #</TableHead>
                    <TableHead className="font-bold text-slate-700">Date</TableHead>
                    <TableHead className="font-bold text-slate-700">Against Invoice</TableHead>
                    <TableHead className="font-bold text-slate-700">Reason</TableHead>
                    <TableHead className="font-bold text-slate-700">Amount (₹)</TableHead>
                    <TableHead className="font-bold text-slate-700 text-right pr-4">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shownNotes.map((dn) => (
                    <TableRow key={dn.id} className="text-xs hover:bg-slate-50">
                      <TableCell className="font-mono font-bold text-[#024AE5] whitespace-nowrap">{dn.debit_note_number}</TableCell>
                      <TableCell className="text-slate-500 whitespace-nowrap">{fmtDate(dn.debit_note_date)}</TableCell>
                      <TableCell className="text-slate-600 font-mono whitespace-nowrap">{dn.invoice_number}</TableCell>
                      <TableCell className="text-slate-600">{debitNoteReasonLabel(dn.reason)}</TableCell>
                      <TableCell className="font-mono font-bold text-slate-900">{inr(Number(dn.total_amount))}</TableCell>
                      <TableCell className="text-right pr-4 whitespace-nowrap">
                        <IconAction
                          label="View debit note"
                          onClick={() => setViewing({ id: dn.id, number: dn.debit_note_number, date: dn.debit_note_date, pdfUrl: `/api/debit-notes/${dn.id}/pdf` })}
                        >
                          <Eye />
                        </IconAction>
                        <IconAction label="Download debit note" href={`/api/debit-notes/${dn.id}/pdf?download=1`}><Download /></IconAction>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        </div>
      )}

      <DocumentViewer doc={viewing ? { key: viewing.id, title: viewing.number, subtitle: fmtDate(viewing.date), src: viewing.pdfUrl } : null} onClose={() => setViewing(null)} />
    </div>
  );
}
