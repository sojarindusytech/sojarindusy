import { Card } from "@/components/ui/card";
import { Clock, Headphones, Mail, MapPin, Phone, Truck } from "lucide-react";
import { COMPANY_CONTACT } from "@/lib/company";

const linkRow =
  "flex items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-800 hover:border-[#024AE5]/40 hover:bg-blue-50/50 transition-colors";

function Contacts({ subject }: { subject: string }) {
  return (
    <div className="space-y-2">
      {COMPANY_CONTACT.phones.map((p) => (
        <a key={p.href} href={p.href} className={linkRow}>
          <Phone className="h-3.5 w-3.5 text-slate-400" />
          {p.label}
        </a>
      ))}
      <a href={`mailto:${COMPANY_CONTACT.email}?subject=${encodeURIComponent(subject)}`} className={`${linkRow} break-all`}>
        <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        {COMPANY_CONTACT.email}
      </a>
    </div>
  );
}

export function CustomerSupportView() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">Support</h1>
        <p className="text-xs text-slate-500">Questions about tools, orders, deliveries or documents? Call or email us.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-6 bg-white border border-slate-200 shadow-none rounded-xl space-y-4">
          <h2 className="flex items-center gap-2 font-semibold text-sm text-slate-900">
            <Headphones className="h-4 w-4 text-[#024AE5]" />
            Tooling & technical help
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Tool selection, cutting speeds and feeds, materials, or a custom tool to your drawing.
          </p>
          <Contacts subject="Technical query" />
        </Card>

        <Card className="p-6 bg-white border border-slate-200 shadow-none rounded-xl space-y-4">
          <h2 className="flex items-center gap-2 font-semibold text-sm text-slate-900">
            <Truck className="h-4 w-4 text-[#024AE5]" />
            Orders, dispatch & documents
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Delivery status, courier details, e-way bills, invoices and payments. Please mention your order or invoice number.
          </p>
          <Contacts subject="Order / dispatch query" />
        </Card>
      </div>

      <Card className="p-5 bg-white border border-slate-200 shadow-none rounded-xl grid gap-3 sm:grid-cols-2 text-xs text-slate-600">
        <div className="flex items-start gap-2.5">
          <MapPin className="h-4 w-4 shrink-0 text-slate-400 mt-0.5" />
          <span>{COMPANY_CONTACT.address}</span>
        </div>
        <div className="flex items-center gap-2.5">
          <Clock className="h-4 w-4 shrink-0 text-slate-400" />
          <span>{COMPANY_CONTACT.hours}</span>
        </div>
      </Card>
    </div>
  );
}
