import type { MetadataRoute } from "next";
import { fetchCategoriesTree } from "@/actions/category";
import { ENQUIRY_PRODUCTS } from "@/lib/enquiry-products";
import { absoluteUrl, catalogPath, categoryTrail, enquiryPath } from "@/lib/seo";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const PAGES = ["/", "/products", "/about", "/contact", "/faq", "/privacy-policy"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // ponytail: Supabase returns at most 1000 rows; read in pages when the catalogue gets near that.
  const [{ flatCategories }, { data, error }] = await Promise.all([
    fetchCategoriesTree(),
    createAdminClient()
      .from("products")
      .select("slug, updated_at, product_categories(category_id)")
      .eq("is_active", true)
      .order("slug"),
  ]);
  // An error makes search engines retry; a sitemap without products would tell them they are gone.
  if (error) throw new Error(`sitemap: ${error.message}`);
  const products = data as unknown as {
    slug: string;
    updated_at: string | null;
    product_categories: { category_id: string }[];
  }[];

  return [
    ...[...PAGES, ...new Set(Object.keys(ENQUIRY_PRODUCTS).map(enquiryPath))].map((p) => ({ url: absoluteUrl(p) })),
    ...flatCategories.flatMap((c) => {
      const trail = categoryTrail([c.id], flatCategories);
      if (ENQUIRY_PRODUCTS[c.slug] || !trail.every((t) => t.is_active)) return [];
      return [{ url: absoluteUrl(catalogPath(trail)) }];
    }),
    ...products
      .filter((p) => !ENQUIRY_PRODUCTS[p.slug])
      .map((p) => ({
        url: absoluteUrl(catalogPath(categoryTrail(p.product_categories.map((l) => l.category_id), flatCategories), p.slug)),
        ...(p.updated_at && { lastModified: p.updated_at }),
      })),
  ];
}
