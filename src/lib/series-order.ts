/**
 * Brochure order for product families, used everywhere products are listed (category pages,
 * header menu, admin): lowest series number first; products without a number come after,
 * newest first (the order used before series numbers existed).
 */
export function compareProductSeries(
  a: { series_no?: number | string | null; created_at?: string | null },
  b: { series_no?: number | string | null; created_at?: string | null }
): number {
  const sa = a.series_no === null || a.series_no === undefined || a.series_no === "" ? null : Number(a.series_no);
  const sb = b.series_no === null || b.series_no === undefined || b.series_no === "" ? null : Number(b.series_no);
  if (sa !== null && sb !== null && sa !== sb) return sa - sb;
  if (sa !== null && sb === null) return -1;
  if (sa === null && sb !== null) return 1;
  return new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime();
}

/** A typed series number from a form: blank = none; otherwise a number ≥ 0, else an error. */
export function parseSeriesNo(raw: unknown): { value: number | null } | { error: string } {
  const v = typeof raw === "number" ? String(raw) : typeof raw === "string" ? raw.trim() : "";
  if (v === "") return { value: null };
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return { error: "Series number must be zero or more (e.g. 12 or 12.5)." };
  return { value: Math.round(n * 1000) / 1000 };
}
