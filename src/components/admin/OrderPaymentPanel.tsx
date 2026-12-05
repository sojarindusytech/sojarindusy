"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Loader2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getOrderPaymentInfo, refundOrderPayment, type OrderPaymentInfo } from "@/actions/refund";
import { formatInr } from "@/lib/pricing";
import { cn } from "@/lib/utils";

const STATUS_STYLE = {
  processed: "text-emerald-700",
  pending: "text-amber-700",
  failed: "text-red-600",
} as const;

/**
 * Online payment of an order (Razorpay) and its refunds. Refunds are always started here by an
 * admin: cancelled before shipping = refund only; returned after invoicing = credit note + refund.
 */
export function OrderPaymentPanel({ orderId }: { orderId: string }) {
  const [info, setInfo] = useState<OrderPaymentInfo | null>(null);
  const [form, setForm] = useState<{ amount: string; reason: string; method: "razorpay" | "manual"; requestId: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const load = () =>
    getOrderPaymentInfo(orderId)
      .then(setInfo)
      .catch(() => toast.error("Couldn't load the payment for this order."));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  if (!info) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 p-3 text-xs text-slate-500">
        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading payment…
      </div>
    );
  }
  const p = info.payment;
  if (!p) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        Online order, but no confirmed payment is linked to it yet.
      </div>
    );
  }

  const submit = async () => {
    if (!form) return;
    setSaving(true);
    const res = await refundOrderPayment({
      orderId,
      paymentId: p.paymentId,
      amount: Number(form.amount),
      reason: form.reason,
      method: form.method,
      requestId: form.requestId,
    });
    setSaving(false);
    if (!res.success) {
      toast.error(res.error);
      // A declined refund used this request id; the next try needs a new one.
      setForm((f) => (f ? { ...f, requestId: crypto.randomUUID() } : f));
      await load();
      return;
    }
    toast.success(
      res.refund.status === "processed"
        ? `Refund ${res.refund.refund_number} completed.`
        : `Refund ${res.refund.refund_number} sent to Razorpay; it will be confirmed shortly.`
    );
    setForm(null);
    await load();
  };

  return (
    <div className="rounded-xl border border-slate-200 p-3 sm:p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">Paid online · {formatInr(p.paid)}</p>
          <p className="text-slate-500 mt-0.5">
            Receipt {p.receiptNumber}
            {p.rzpPaymentId && <span className="font-mono"> · {p.rzpPaymentId}</span>}
          </p>
        </div>
        <div className="text-right">
          {p.refunded > 0 && <p className="text-emerald-700 font-medium">Refunded {formatInr(p.refunded)}</p>}
          {p.refundPending > 0 && <p className="text-amber-700 font-medium">Refund pending {formatInr(p.refundPending)}</p>}
          <p className="text-slate-500">Refundable {formatInr(p.refundable)}</p>
        </div>
      </div>

      {info.refunds.length > 0 && (
        <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {info.refunds.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="min-w-0">
                <span className="font-mono font-semibold text-slate-800">{r.refund_number}</span>
                <span className="text-slate-500"> · {r.method === "razorpay" ? "Razorpay" : "Manual"} · {r.reason}</span>
                {r.error && <span className="block text-red-600">{r.error}</span>}
              </span>
              <span className="shrink-0 font-mono">
                {formatInr(Number(r.amount))}{" "}
                <span className={cn("font-sans font-semibold capitalize", STATUS_STYLE[r.status])}>{r.status}</span>
              </span>
            </li>
          ))}
        </ul>
      )}

      {form ? (
        <div className="space-y-3 border-t border-slate-100 pt-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="refund-amount" className="text-xs">Amount (₹)</Label>
              <Input
                id="refund-amount"
                type="number"
                inputMode="decimal"
                min={0}
                max={p.refundable}
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="refund-method" className="text-xs">Send back via</Label>
              <select
                id="refund-method"
                value={form.method}
                onChange={(e) => setForm({ ...form, method: e.target.value as "razorpay" | "manual" })}
                className="h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-xs"
              >
                {info.gateway && <option value="razorpay">Razorpay (original card / UPI)</option>}
                <option value="manual">Already paid back by hand (bank transfer, cheque)</option>
              </select>
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="refund-reason" className="text-xs">Reason</Label>
            <Input
              id="refund-reason"
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="e.g. Order cancelled before dispatch / Returned against credit note CN-…"
              className="h-9 text-xs"
              maxLength={300}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setForm(null)} disabled={saving}>
              Cancel
            </Button>
            <Button
              size="sm"
              variant="primary"
              className="h-8 text-xs gap-1.5"
              onClick={submit}
              disabled={saving || !(Number(form.amount) > 0) || Number(form.amount) > p.refundable || form.reason.trim().length < 3}
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Refund {Number(form.amount) > 0 ? formatInr(Number(form.amount)) : ""}
            </Button>
          </div>
        </div>
      ) : (
        p.refundable > 0 && (
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="outline"
              className="h-8 text-xs gap-1.5 border-slate-200"
              onClick={() =>
                setForm({
                  amount: String(p.refundable),
                  reason: "",
                  method: info.gateway ? "razorpay" : "manual",
                  requestId: crypto.randomUUID(),
                })
              }
            >
              <Undo2 className="h-3.5 w-3.5" /> Refund
            </Button>
          </div>
        )
      )}
    </div>
  );
}
