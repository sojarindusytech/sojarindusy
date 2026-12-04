"use client";

import { useMemo, useState, useTransition } from "react";
import toast from "react-hot-toast";
import { createManualInvoice, updateInvoice, getInvoiceFormData, type InvoiceFormCustomer } from "@/actions/invoice";
import { computeInvoice, formatInvoiceNumber, financialYear, stateCodeOf, needsEwayBill, EWAY_BILL_PORTAL_URL, EWAY_BILL_THRESHOLD } from "@/lib/invoice";
import { INDIAN_STATES } from "@/lib/indian-states";
import { useFormData } from "@/lib/use-form-data";
import type { CommercialQuote, Invoice } from "@/types/database.types";
import { DocNumberField, DocSection, DocTotals, LineItemsEditor, blankLine, filledLines, toLinePayload, type LineRow } from "@/components/admin/documents/DocParts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";

const CUSTOM = "__custom__";
const today = () => new Date().toISOString().slice(0, 10);

interface Props {
  onOpenChange: (open: boolean) => void;
  onSaved: (invoice: Invoice) => void;
  /** Present = edit this invoice; absent = create a new one. */
  invoice?: Invoice;
  /** Create a new invoice pre-filled from this quotation (customer, lines, GST). */
  fromQuote?: CommercialQuote;
}

export function InvoiceFormModal({ onOpenChange, onSaved, invoice, fromQuote }: Props) {
  const editing = !!invoice;
  // What the fields start from: the invoice being edited, or the quotation being converted.
  const seed = invoice ?? (fromQuote
    ? {
        user_id: fromQuote.user_id ?? null,
        bill_to: { name: fromQuote.company_name, address: fromQuote.address ?? "", contact: fromQuote.mobile || fromQuote.contact_person || null, gstin: fromQuote.gstin ?? null },
        place_of_supply: fromQuote.place_of_supply ?? null,
        po_number: null,
        gst_enabled: fromQuote.gst_enabled,
        items: fromQuote.items,
      }
    : undefined);
  // Cached (prefetched by the invoices page), so the form opens filled.
  const data = useFormData(getInvoiceFormData);
  const [pending, startTransition] = useTransition();

  const [customerId, setCustomerId] = useState<string>(seed?.user_id ?? CUSTOM);
  // Edit only re-links the invoice to a customer the admin deliberately picks.
  const [customerPicked, setCustomerPicked] = useState(false);
  const [name, setName] = useState(seed?.bill_to.name ?? "");
  const [address, setAddress] = useState(seed?.bill_to.address ?? "");
  const [contact, setContact] = useState(seed?.bill_to.contact ?? "");
  const [gstin, setGstin] = useState(seed?.bill_to.gstin ?? "");
  const [supply, setSupply] = useState(seed?.place_of_supply ?? "");
  const [date, setDate] = useState(invoice?.invoice_date ?? today());
  const [po, setPo] = useState(seed?.po_number ?? "");
  const [gstEnabled, setGstEnabled] = useState(seed?.gst_enabled ?? true);
  const [manual, setManual] = useState(editing);
  const [manualNumber, setManualNumber] = useState(invoice?.invoice_number ?? "");
  const [rows, setRows] = useState<LineRow[]>(() =>
    seed
      ? seed.items.map((l) =>
          blankLine({
            name: l.name, sku: l.sku ?? "", description: l.description ?? "", hsn: l.hsn ?? "",
            quantity: String(l.quantity), unitPrice: String(l.unitPrice),
            discountPct: l.discountPct ? String(l.discountPct) : "",
            // Lines of a non-GST invoice have rate 0; leave blank so turning GST on uses the default.
            gstRate: seed.gst_enabled ? String(l.gstRate) : "",
          })
        )
      : [blankLine()]
  );

  // A new invoice takes GST and place of supply from Sales Settings once they are here
  // (at once when cached). Done during render so there is no empty first paint.
  const [applied, setApplied] = useState(false);
  if (data && !applied) {
    setApplied(true);
    if (!editing && !fromQuote && data.settings) {
      setGstEnabled(data.settings.gst_billing_enabled ?? true);
      setSupply(`${data.settings.state_code}-${data.settings.state_name}`);
    }
  }

  const settings = data?.settings;
  // A new invoice takes its GST default from Sales Settings: don't let it be saved before that has loaded.
  const ready = editing || data !== null;
  const defaultRate = settings?.default_gst_rate ?? 18;

  const pickCustomer = (id: string) => {
    setCustomerId(id);
    setCustomerPicked(true);
    const c: InvoiceFormCustomer | undefined = data?.customers.find((x) => x.id === id);
    if (!c) return;
    setName(c.company_name); setAddress(c.address); setContact(c.mobile); setGstin(c.gstin ?? "");
    if (c.place_of_supply) setSupply(c.place_of_supply);
  };

  const filled = filledLines(rows);
  const computed = useMemo(
    () =>
      computeInvoice({
        items: filled.map(toLinePayload),
        gstEnabled,
        defaultGstRate: defaultRate,
        sellerStateCode: settings?.state_code,
        placeOfSupplyStateCode: stateCodeOf(supply),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, gstEnabled, defaultRate, settings?.state_code, supply]
  );

  const autoPreview = settings
    ? formatInvoiceNumber(settings.invoice_prefix, financialYear(), settings.invoice_fy === financialYear() ? settings.invoice_next_number : 1, settings.invoice_pad)
    : "";

  const submit = () =>
    startTransition(async () => {
      const payload = {
        // Edit: only send a customer the admin chose in this session (see customerPicked).
        customerId: customerId === CUSTOM || (editing && !customerPicked) ? null : customerId,
        billTo: { name, address, contact, gstin },
        placeOfSupply: supply || null,
        invoiceDate: date,
        poNumber: po,
        gstEnabled,
        manualNumber: manual ? manualNumber : null,
        lines: filled.map(toLinePayload),
      };
      const res = invoice ? await updateInvoice(invoice.id, payload) : await createManualInvoice(payload);
      if (res.success) {
        toast.success(`Invoice ${res.invoice.invoice_number} ${editing ? "updated" : "created"}.`);
        if (needsEwayBill(Number(res.invoice.total_amount))) {
          toast(`Invoice ${res.invoice.invoice_number} is above ₹${EWAY_BILL_THRESHOLD.toLocaleString("en-IN")}: create an E-Way Bill for this consignment on the government portal.`, { icon: "⚠️", duration: 9000 });
        }
        onSaved(res.invoice);
      } else {
        toast.error(res.error);
      }
    });

  const t = computed.totals;

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle>{editing ? `Edit Invoice ${invoice.invoice_number}` : fromQuote ? `Invoice from Quotation ${fromQuote.quote_number}` : "New Invoice"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Changes replace the issued invoice and its PDF. Totals are recalculated."
              : fromQuote
              ? "Customer, items and GST are copied from the quotation. Review them, then create the invoice."
              : "For offline or verbal sales. Order invoices are created automatically on delivery."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid md:grid-cols-2 gap-5">
          <DocSection title="Bill To">
            <Select value={customerId} onValueChange={(v) => (v === CUSTOM ? setCustomerId(CUSTOM) : pickCustomer(v))}>
              <SelectTrigger className="h-9 text-xs"><SelectValue placeholder={data ? "Select customer" : "Loading customers…"} /></SelectTrigger>
              <SelectContent className="bg-white max-h-64">
                <SelectItem value={CUSTOM} className="text-xs italic">Enter details manually</SelectItem>
                {data?.customers.map((c) => (
                  <SelectItem key={c.id} value={c.id} className="text-xs">{c.company_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input placeholder="Customer / company name *" value={name} onChange={(e) => setName(e.target.value)} className="h-9 text-xs" />
            <Textarea placeholder="Address" rows={2} value={address} onChange={(e) => setAddress(e.target.value)} className="text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <Input placeholder="Contact no." value={contact} onChange={(e) => setContact(e.target.value)} className="h-9 text-xs" />
              <Input placeholder="GSTIN" value={gstin} onChange={(e) => setGstin(e.target.value)} className="h-9 text-xs uppercase" />
            </div>
          </DocSection>

          <DocSection title="Invoice Details">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label>Date</Label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9 text-xs" />
              </div>
              <div className="space-y-1.5">
                <Label>PO number</Label>
                <Input placeholder="e.g. VERBAL" value={po} onChange={(e) => setPo(e.target.value)} className="h-9 text-xs" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Place of supply</Label>
              <Select value={supply} onValueChange={setSupply}>
                <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select state" /></SelectTrigger>
                <SelectContent className="bg-white max-h-64">
                  {INDIAN_STATES.map((s) => (
                    <SelectItem key={s.code} value={`${s.code}-${s.name}`} className="text-xs">{s.code}-{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
              <input type="checkbox" checked={gstEnabled} disabled={!ready} onChange={(e) => setGstEnabled(e.target.checked)} className="h-4 w-4 accent-[#024AE5]" />
              Bill with GST {gstEnabled && !computed.intraState ? <span className="font-normal text-slate-500">(inter-state: IGST)</span> : null}
            </label>
            <DocNumberField
              label="invoice number"
              manual={manual}
              onManualChange={setManual}
              value={manualNumber}
              onValueChange={setManualNumber}
              preview={autoPreview}
              placeholder="e.g. SI/INV/25-26/04"
              alwaysManual={editing}
            />
          </DocSection>
        </div>

        <LineItemsEditor
          rows={rows}
          setRows={setRows}
          amounts={computed.lines.map((l) => l.amount)}
          gstEnabled={gstEnabled}
          defaultRate={defaultRate}
          showStock={settings?.invoice_reduces_stock !== false}
        />

        <DocTotals totals={t} intraState={computed.intraState} gstEnabled={gstEnabled} className="ml-auto" />

        {needsEwayBill(t.total) && (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <span aria-hidden>⚠️</span>
            <span>
              This invoice is above ₹{EWAY_BILL_THRESHOLD.toLocaleString("en-IN")}, so an E-Way Bill is also needed for the goods movement.{" "}
              <a href={EWAY_BILL_PORTAL_URL} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
                Open the E-Way Bill portal
              </a>
              . You can still create the invoice.
            </span>
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>Cancel</Button>
          <Button onClick={submit} disabled={pending || !ready}>{pending ? (editing ? "Saving..." : "Creating...") : editing ? "Save Changes" : "Create Invoice"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
