"use client";

import { useMemo, useState, useTransition } from "react";
import toast from "react-hot-toast";
import { createCommercialQuote, getQuoteFormData, type QuoteFormData } from "@/actions/quote";
import { computeInvoice, financialYear, formatInvoiceNumber, stateCodeOf } from "@/lib/invoice";
import { INDIAN_STATES } from "@/lib/indian-states";
import { useFormData } from "@/lib/use-form-data";
import type { CommercialQuote } from "@/types/database.types";
import { DocNumberField, DocSection, DocTotals, LineItemsEditor, blankLine, filledLines, toLinePayload, type LineRow } from "@/components/admin/documents/DocParts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";

const NONE = "__none__";
const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (days: number) => isoDay(new Date(Date.now() + days * 86400000));

/** Create a quotation. The parent mounts it only while open. */
export function QuoteFormModal({
  onOpenChange,
  onCreated,
}: {
  onOpenChange: (open: boolean) => void;
  onCreated: (quote: CommercialQuote) => void;
}) {
  // Cached (prefetched by the quotes page), so the dropdowns are ready on open.
  const data = useFormData(getQuoteFormData);
  const [pending, startTransition] = useTransition();

  const [rfqId, setRfqId] = useState(NONE);
  const [customerId, setCustomerId] = useState(NONE);
  const [company, setCompany] = useState("");
  const [contact, setContact] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [gstin, setGstin] = useState("");
  const [address, setAddress] = useState("");
  const [supply, setSupply] = useState("");
  const [quoteDate, setQuoteDate] = useState(isoDay(new Date()));
  const [validUntil, setValidUntil] = useState(addDays(30));
  const [gstEnabled, setGstEnabled] = useState(true);
  const [manual, setManual] = useState(false);
  const [manualNumber, setManualNumber] = useState("");
  const [paymentTerms, setPaymentTerms] = useState("");
  const [deliveryTerms, setDeliveryTerms] = useState("");
  const [notes, setNotes] = useState("");
  const [rows, setRows] = useState<LineRow[]>([blankLine()]);

  // Sales Settings defaults, applied once the data is here (at once when cached).
  // Done during render so there is no empty first paint.
  const [appliedData, setAppliedData] = useState<QuoteFormData | null>(null);
  if (data && !appliedData) {
    setAppliedData(data);
    if (data.settings) {
      setGstEnabled(data.settings.gst_billing_enabled);
      setSupply(`${data.settings.state_code}-${data.settings.state_name}`);
      setValidUntil(addDays(data.settings.quote_validity_days));
      setPaymentTerms(data.settings.quote_payment_terms ?? "");
      setDeliveryTerms(data.settings.quote_delivery_terms ?? "");
    }
  }

  const settings = data?.settings;
  const defaultRate = settings?.default_gst_rate ?? 18;

  const pickCustomer = (id: string) => {
    setCustomerId(id);
    const c = data?.customers.find((x) => x.id === id);
    if (!c) return;
    setCompany(c.company_name); setContact(c.contact_name); setEmail(c.email); setMobile(c.mobile);
    setGstin(c.gstin ?? ""); setAddress(c.address);
    if (c.place_of_supply) setSupply(c.place_of_supply);
  };

  // Linking an RFQ fills the client and seeds one line from the requested item.
  const pickRfq = (id: string) => {
    setRfqId(id);
    const r = data?.rfqs.find((x) => x.id === id);
    if (!r) return;
    const linked = r.user_id ? data?.customers.find((c) => c.id === r.user_id) : undefined;
    if (linked) pickCustomer(linked.id);
    else {
      setCustomerId(NONE);
      setCompany(r.company_name ?? ""); setContact(r.contact_person ?? ""); setEmail(r.email ?? ""); setMobile(r.mobile ?? "");
    }
    setRows([blankLine({ name: r.item_name, description: `Qty requested: ${r.quantity}`, quantity: String(parseInt(r.quantity, 10) || 1) })]);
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
    ? formatInvoiceNumber(settings.quote_prefix, financialYear(), settings.quote_fy === financialYear() ? settings.quote_next_number : 1, settings.quote_pad)
    : "";

  const submit = (status: "draft" | "sent") =>
    startTransition(async () => {
      const res = await createCommercialQuote({
        customerId: customerId === NONE ? null : customerId,
        rfqId: rfqId === NONE ? null : rfqId,
        company_name: company,
        contact_person: contact,
        email,
        mobile,
        gstin,
        address,
        placeOfSupply: supply || null,
        quoteDate,
        validUntil,
        gstEnabled,
        paymentTerms,
        deliveryTerms,
        adminNotes: notes,
        status,
        manualNumber: manual ? manualNumber : null,
        lines: filled.map(toLinePayload),
      });
      if (res.success) {
        toast.success(`Quotation ${res.quote.quote_number} created.`);
        onCreated(res.quote);
      } else {
        toast.error(res.error);
      }
    });

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle>New Quotation</DialogTitle>
          <DialogDescription>Itemised estimate with discounts and GST. Pick an RFQ to quote it directly.</DialogDescription>
        </DialogHeader>

        {data && data.rfqs.length > 0 && (
          <div className="space-y-1.5">
            <Label>Quote an RFQ (optional)</Label>
            <Select value={rfqId} onValueChange={(v) => (v === NONE ? setRfqId(NONE) : pickRfq(v))}>
              <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-white max-h-64">
                <SelectItem value={NONE} className="text-xs italic">Not linked to an RFQ</SelectItem>
                {data.rfqs.map((r) => (
                  <SelectItem key={r.id} value={r.id} className="text-xs">
                    {r.rfq_number} · {r.company_name} · {r.item_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-[12px] text-slate-500">The RFQ is marked Quoted once this quotation is created.</p>
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-5">
          <DocSection title="Client">
            <Select value={customerId} onValueChange={(v) => (v === NONE ? setCustomerId(NONE) : pickCustomer(v))}>
              <SelectTrigger className="h-9 text-xs"><SelectValue placeholder={data ? "Select customer" : "Loading customers…"} /></SelectTrigger>
              <SelectContent className="bg-white max-h-64">
                <SelectItem value={NONE} className="text-xs italic">Enter details manually</SelectItem>
                {data?.customers.map((c) => (
                  <SelectItem key={c.id} value={c.id} className="text-xs">{c.company_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input placeholder="Company name *" value={company} onChange={(e) => setCompany(e.target.value)} className="h-9 text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <Input placeholder="Contact person" value={contact} onChange={(e) => setContact(e.target.value)} className="h-9 text-xs" />
              <Input placeholder="Mobile" value={mobile} onChange={(e) => setMobile(e.target.value)} className="h-9 text-xs" />
              <Input placeholder="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="h-9 text-xs" />
              <Input placeholder="GSTIN" value={gstin} onChange={(e) => setGstin(e.target.value)} className="h-9 text-xs uppercase" />
            </div>
            <Textarea placeholder="Address" rows={2} value={address} onChange={(e) => setAddress(e.target.value)} className="text-xs" />
          </DocSection>

          <DocSection title="Quotation Details">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label>Date</Label>
                <Input type="date" value={quoteDate} onChange={(e) => setQuoteDate(e.target.value)} className="h-9 text-xs" />
              </div>
              <div className="space-y-1.5">
                <Label>Valid until</Label>
                <Input type="date" value={validUntil} min={quoteDate} onChange={(e) => setValidUntil(e.target.value)} className="h-9 text-xs" />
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
              <input type="checkbox" checked={gstEnabled} onChange={(e) => setGstEnabled(e.target.checked)} className="h-4 w-4 accent-[#024AE5]" />
              Quote with GST {gstEnabled && !computed.intraState ? <span className="font-normal text-slate-500">(inter-state: IGST)</span> : null}
            </label>
            <DocNumberField
              label="quotation number"
              manual={manual}
              onManualChange={setManual}
              value={manualNumber}
              onValueChange={setManualNumber}
              preview={autoPreview}
              placeholder="e.g. SI/QT/25-26/04"
            />
          </DocSection>
        </div>

        <LineItemsEditor
          rows={rows}
          setRows={setRows}
          amounts={computed.lines.map((l) => l.amount)}
          gstEnabled={gstEnabled}
          defaultRate={defaultRate}
          priceLabel="Rate"
        />

        <div className="grid md:grid-cols-2 gap-5">
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Payment terms</Label>
              <Input value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} className="h-9 text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label>Delivery terms</Label>
              <Input value={deliveryTerms} onChange={(e) => setDeliveryTerms(e.target.value)} className="h-9 text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label>Internal notes (not printed)</Label>
              <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="text-xs" />
            </div>
          </div>
          <DocTotals totals={computed.totals} intraState={computed.intraState} gstEnabled={gstEnabled} className="sm:w-full self-end" />
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>Cancel</Button>
          <Button variant="outline" onClick={() => submit("draft")} disabled={pending}>Save as Draft</Button>
          <Button onClick={() => submit("sent")} disabled={pending}>{pending ? "Creating..." : "Create & Mark Sent"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
