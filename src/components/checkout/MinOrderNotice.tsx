import { AlertTriangle } from "lucide-react";
import { formatInr } from "@/lib/pricing";

/** Warns that the order is below the minimum order value, and by how much. Nothing when it is met. */
export function MinOrderNotice({ min, value }: { min: number; value: number }) {
  if (value >= min) return null;
  return (
    <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
      <p className="flex items-start gap-2">
        <AlertTriangle className="mt-px h-4 w-4 shrink-0 text-amber-600" />
        <span>
          Add <span className="font-bold">{formatInr(min - value)}</span> more to place this order. Minimum order value is{" "}
          <span className="font-bold">{formatInr(min)}</span> (incl. GST, before coupon discount).
        </span>
      </p>
      <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-amber-200/70">
        <div className="h-full rounded-full bg-amber-500 transition-all" style={{ width: `${(value / min) * 100}%` }} />
      </div>
    </div>
  );
}
