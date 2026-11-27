/** Why an uploaded SKU row was left out. */
export interface SkippedSku {
  sku: string;
  reason: "duplicate_in_file" | "already_exists" | "blank";
}

export const SKIP_REASON_LABEL: Record<SkippedSku["reason"], string> = {
  duplicate_in_file: "repeated in the file",
  already_exists: "already exists",
  blank: "no SKU code",
};

/**
 * Splits upload rows into the ones to insert and the ones to skip. A SKU is skipped when it is blank,
 * appears again later in the file (the first row wins) or already exists in the catalogue. SKU codes
 * are compared trimmed and exactly, the same way the database's unique index does.
 */
export function splitDuplicateSkus<T extends { sku: string }>(
  rows: T[],
  existing: Iterable<string>
): { keep: T[]; skipped: SkippedSku[] } {
  const taken = new Set(existing);
  const seen = new Set<string>();
  const keep: T[] = [];
  const skipped: SkippedSku[] = [];
  for (const row of rows) {
    const sku = String(row.sku ?? "").trim();
    if (!sku) skipped.push({ sku: "", reason: "blank" });
    else if (seen.has(sku)) skipped.push({ sku, reason: "duplicate_in_file" });
    else if (taken.has(sku)) {
      seen.add(sku);
      skipped.push({ sku, reason: "already_exists" });
    } else {
      seen.add(sku);
      keep.push({ ...row, sku });
    }
  }
  return { keep, skipped };
}

/** One line for a toast / banner, e.g. "Skipped 3 SKUs: A1 (already exists), B2 (repeated in the file) and 1 more." */
export function describeSkipped(skipped: SkippedSku[], show = 5): string {
  if (skipped.length === 0) return "";
  const shown = skipped.slice(0, show).map((s) => `${s.sku || "(blank)"} (${SKIP_REASON_LABEL[s.reason]})`).join(", ");
  const more = skipped.length > show ? ` and ${skipped.length - show} more` : "";
  return `Skipped ${skipped.length} SKU${skipped.length === 1 ? "" : "s"}: ${shown}${more}.`;
}
