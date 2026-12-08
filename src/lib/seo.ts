import type { Metadata } from "next";
import type { Category, Product } from "@/types/database.types";
import { ENQUIRY_PRODUCTS } from "@/lib/enquiry-products";

export const SITE_NAME = "Sojar Solutions";
export const SHARE_IMAGE = "/assets/images/share.png";
export const SITE_DESCRIPTION =
  "Manufacturer of solid carbide end mills, drills, oscillating blades and custom carbide wear parts in Vapi, India. Browse sizes and request a quote.";

/** Public address of the site. A localhost value left in the live settings is ignored. */
export const SITE_URL = (() => {
  const set = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (set && !/\b(localhost|127\.0)/.test(set)) {
    return new URL(set.startsWith("http") ? set : `https://${set}`).origin;
  }
  return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL || "sojarindusy.vercel.app"}`;
})();

export const absoluteUrl = (path: string) => new URL(path, SITE_URL).href;

/** One line, cut at a word so search results don't cut it mid-word. */
export function metaDescription(text: string, max = 160): string {
  const line = text.replace(/\s+/g, " ").trim();
  if (line.length <= max) return line;
  return `${line.slice(0, max - 1).replace(/\s+\S*$/, "").replace(/[\s,;:.-]+$/, "")}…`;
}

/** Title, description, the one address search engines should list, and the link preview. */
export function pageMetadata(page: {
  title: string;
  description: string;
  path: string;
  image?: string | null;
  noindex?: boolean;
}): Metadata {
  const title = page.title.includes(SITE_NAME) ? page.title : `${page.title} | ${SITE_NAME}`;
  const description = metaDescription(page.description);
  return {
    title,
    description,
    alternates: { canonical: page.path },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_IN",
      title,
      description,
      url: page.path,
      images: [page.image || SHARE_IMAGE],
    },
    ...(page.noindex && { robots: { index: false, follow: true } }),
  };
}

/** short_description is plain text, or a JSON map with one text per series. */
export function shortDescriptionText(raw: string | null | undefined): string {
  if (!raw?.startsWith("{")) return raw || "";
  try {
    const text = Object.values(JSON.parse(raw)).find((v) => typeof v === "string" && v.trim() !== "");
    return (text as string) || "";
  } catch {
    return raw;
  }
}

// Catalogue addresses -------------------------------------------------------------------------------
// A product opens under any category path (/products/<anything>/<slug>), so search engines need one.

/** Top category first, down to this one. [] when the category is not in the list. */
function trailOf(id: string, categories: Category[]): Category[] {
  const trail: Category[] = [];
  let current = categories.find((c) => c.id === id);
  while (current && !trail.includes(current)) {
    trail.unshift(current);
    const parentId = current.parent_id;
    current = categories.find((c) => c.id === parentId);
  }
  return trail;
}

const slugPath = (trail: Category[]) => trail.map((c) => c.slug).join("/");

/** The deepest trail among these categories; equally deep ones by name, so it never changes between visits. */
export function categoryTrail(ids: string[], categories: Category[]): Category[] {
  return (
    ids
      .map((id) => trailOf(id, categories))
      .sort((a, b) => b.length - a.length || slugPath(a).localeCompare(slugPath(b)))[0] ?? []
  );
}

export const catalogPath = (trail: Category[], productSlug?: string) =>
  ["/products", ...trail.map((c) => c.slug), ...(productSlug ? [productSlug] : [])].join("/");

/** Two slugs can open the same made-to-order page; the first one listed is its address. */
export const enquiryPath = (slug: string) =>
  `/products/${Object.keys(ENQUIRY_PRODUCTS).find((s) => ENQUIRY_PRODUCTS[s] === ENQUIRY_PRODUCTS[slug]) ?? slug}`;

export function productDescription(product: Product): string {
  return (
    product.description?.trim() ||
    shortDescriptionText(product.short_description).trim() ||
    `${product.title} by ${SITE_NAME}, India. See all sizes and SKU codes and request a quote.`
  );
}

/** Many categories are named only "2 Flutes", so the one above is part of the title. */
export function categoryTitle(category: Category, trail: Category[]): string {
  const parent = trail[trail.length - 2];
  return parent ? `${category.name} - ${parent.name}` : category.name;
}

export function categoryDescription(category: Category, trail: Category[]): string {
  const own = category.description?.trim() ?? "";
  // Short notes such as "End Mill Group" say nothing in a search result.
  return own.length >= 50
    ? own
    : `${categoryTitle(category, trail)} by ${SITE_NAME}, carbide tool manufacturer in India. Compare products and sizes and request a quote.`;
}

// Structured data -----------------------------------------------------------------------------------

export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "/" }, { name: "Products", path: "/products" }, ...items].map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: absoluteUrl(c.path),
    })),
  };
}

export const trailCrumbs = (trail: Category[]) =>
  trail.map((c, i) => ({ name: c.name, path: catalogPath(trail.slice(0, i + 1)) }));

/** Never add price or stock here: they are for approved customers only, and this is public. */
export function productLd(product: Product, path: string) {
  const images = (product.images ?? []).map((i) => i.url).filter(Boolean);
  return {
    "@type": "Product",
    name: product.title,
    description: productDescription(product),
    url: absoluteUrl(path),
    ...(images.length > 0 && { image: images.map(absoluteUrl) }),
    brand: { "@type": "Brand", name: SITE_NAME },
  };
}
