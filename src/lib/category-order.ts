/**
 * The one order categories appear in everywhere (menus, storefront, product upload, admin):
 * by Display Order, then by name read the way people read it, so "2 Flutes" comes before
 * "10 Flutes" and "M3" before "M12" (plain text sorting would put "10" before "2").
 */
const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

export function compareCategories(
  a: { display_order?: number | null; name?: string | null },
  b: { display_order?: number | null; name?: string | null }
): number {
  return (Number(a.display_order) || 0) - (Number(b.display_order) || 0) || collator.compare(a.name ?? "", b.name ?? "");
}
