"use server";

import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";

export interface MenuProduct {
  slug: string;
  title: string;
  image: string | null;
}

const LIMIT = 8;

/**
 * The few products the header menu shows when a shopper hovers a category with no
 * sub-categories. Public catalogue data only (titles, slugs, a picture; no prices or stock),
 * active products only. Cached for 5 minutes for everyone, so hovering costs almost nothing.
 */
const loadMenuProducts = unstable_cache(
  async (categoryId: string): Promise<{ products: MenuProduct[]; total: number }> => {
    const db = createAdminClient();
    const { data: links, error } = await db.from("product_categories").select("product_id").eq("category_id", categoryId);
    if (error) throw new Error(error.message);
    const ids = [...new Set(((links ?? []) as { product_id: string }[]).map((l) => l.product_id))];
    if (ids.length === 0) return { products: [], total: 0 };

    const base = () =>
      db.from("products").select("slug, title, images", { count: "exact" }).in("id", ids.slice(0, 500)).eq("is_active", true);
    // Brochure order (series number, then name). Before the series migration the column is missing: name only.
    let { data, count, error: pErr } = await base().order("series_no", { ascending: true, nullsFirst: false }).order("title").limit(LIMIT);
    if (pErr?.code === "42703" || pErr?.code === "PGRST204") ({ data, count, error: pErr } = await base().order("title").limit(LIMIT));
    if (pErr) throw new Error(pErr.message);
    return {
      products: ((data ?? []) as { slug: string; title: string; images: { url?: string }[] | null }[]).map((p) => ({
        slug: p.slug,
        title: p.title,
        image: p.images?.[0]?.url ?? null,
      })),
      total: count ?? 0,
    };
  },
  ["menu-products"],
  { tags: ["catalog-menu"], revalidate: 300 }
);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function fetchMenuProducts(categoryId: string): Promise<{ products: MenuProduct[]; total: number }> {
  if (!UUID.test(categoryId)) return { products: [], total: 0 };
  try {
    return await loadMenuProducts(categoryId);
  } catch (err) {
    console.warn("[fetchMenuProducts]", err);
    return { products: [], total: 0 };
  }
}
