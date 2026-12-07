import "server-only";
import { fetchCategoriesTree } from "@/actions/category";
import { withEnquiryCategories } from "@/lib/enquiry-products";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Category } from "@/types/database.types";

export interface CatalogMatches {
  categories: { category: Category; path: string }[];
  products: { id: string; title: string; slug: string }[];
  skus: { sku: string; product: { id: string; title: string; slug: string } }[];
}

/** Trimmed search text without LIKE wildcards. "" when too short to search. */
export function cleanCatalogQuery(raw: unknown): string {
  const q = typeof raw === "string" ? raw.replace(/[%*\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) : "";
  return q.length < 2 ? "" : q;
}

/**
 * Public catalogue search: active categories and products whose name has every word, and live
 * SKUs containing the text. Names and codes only, never prices or stock.
 */
export async function findInCatalog(q: string, limit: number): Promise<CatalogMatches> {
  if (!q) return { categories: [], products: [], skus: [] };
  const words = q.toLowerCase().split(" ");
  const db = createAdminClient();

  let byTitle = db.from("products").select("id, title, slug").eq("is_active", true);
  for (const w of words) byTitle = byTitle.ilike("title", `%${w}%`);

  const [{ flatCategories }, products, skus] = await Promise.all([
    fetchCategoriesTree(),
    byTitle.order("title").limit(limit),
    db
      .from("product_variants")
      .select("sku, product:products!inner(id, title, slug, is_active)")
      .eq("is_archived", false)
      .eq("product.is_active", true)
      .ilike("sku", `%${q}%`)
      .order("sku")
      .limit(limit),
  ]);
  if (products.error) console.error("[findInCatalog] products:", products.error.message);
  if (skus.error) console.error("[findInCatalog] skus:", skus.error.message);

  const all = withEnquiryCategories<Category>(flatCategories, (c) => ({ ...c, parent_id: null, is_active: true, created_at: "" }));
  const byId = new Map(all.map((c) => [c.id, c]));
  /** "end-mills/flat-end-mills", or null when the category or one above it is hidden. */
  const pathOf = (c: Category): string | null => {
    const slugs: string[] = [];
    for (let cur: Category | undefined = c; cur && slugs.length < 20; cur = cur.parent_id ? byId.get(cur.parent_id) : undefined) {
      if (!cur.is_active) return null;
      slugs.unshift(cur.slug);
    }
    return slugs.join("/");
  };

  return {
    categories: all
      .filter((c) => words.every((w) => c.name.toLowerCase().includes(w)))
      .flatMap((category) => {
        const path = pathOf(category);
        return path ? [{ category, path }] : [];
      })
      .slice(0, limit),
    products: (products.data ?? []) as CatalogMatches["products"],
    skus: (skus.data ?? []) as unknown as CatalogMatches["skus"],
  };
}
