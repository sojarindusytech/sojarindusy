import { CategoryCard, subCategoryCounts } from "@/components/storefront/CategoryCard";
import { ProductCard } from "@/components/storefront/ProductCard";
import {
  CATALOG_BODY,
  CATEGORY_GRID,
  PRODUCT_GRID,
  CatalogEmpty,
  CatalogHeader,
  CatalogSectionHeading,
} from "@/components/storefront/CatalogHeader";
import { compareCategories } from "@/lib/category-order";
import type { Metadata } from "next";
import Link from "next/link";
import { fetchCategoriesTree } from "@/actions/category";
import { pageMetadata } from "@/lib/seo";
import { withEnquiryCategories } from "@/lib/enquiry-products";
import { getProductsByIds } from "@/lib/server/catalog";
import { cleanCatalogQuery, findInCatalog } from "@/lib/server/catalog-search";
import { getStorefrontViewer, toStorefrontProducts } from "@/lib/server/storefront";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ q?: string | string[] }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const q = cleanCatalogQuery((await searchParams).q);
  return pageMetadata({
    title: q ? `Results for “${q}”` : "Carbide Cutting Tools Catalogue",
    description:
      "Browse solid carbide end mills, drills, oscillating blades and custom carbide wear parts by Sojar Solutions. Compare sizes and request a quote.",
    path: "/products",
    // Search results are not pages of their own; the products they link to are.
    noindex: !!q,
  });
}

/** Most products (and SKU matches) a search lists. */
const MAX_RESULTS = 60;

export default async function ProductsPage({ searchParams }: Props) {
  const q = cleanCatalogQuery((await searchParams).q);
  if (q) return <SearchResults q={q} />;

  const { flatCategories } = await fetchCategoriesTree();
  const subCounts = subCategoryCounts(flatCategories);
  const rootCategories = withEnquiryCategories(
    flatCategories.filter((c) => !c.parent_id && c.is_active).sort(compareCategories),
    (c) => ({ ...c, parent_id: null, is_active: true })
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <CatalogHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Products" }]}
        title="Products"
        description="Solid carbide end mills, drills, inserts and custom CNC tooling."
        search=""
      />

      <div className={CATALOG_BODY}>
        {rootCategories.length > 0 ? (
          <section className="space-y-4 sm:space-y-5">
            <CatalogSectionHeading title="Shop by category" count={rootCategories.length} />
            <div className={CATEGORY_GRID}>
              {rootCategories.map((sub) => (
                <CategoryCard key={sub.id} category={sub} href={`/products/${sub.slug}`} subCount={subCounts[sub.id] ?? 0} />
              ))}
            </div>
          </section>
        ) : (
          <CatalogEmpty title="No categories yet" />
        )}
      </div>
    </div>
  );
}

/** /products?q=...: every matching category and product family (by name or by one of its SKUs). */
async function SearchResults({ q }: { q: string }) {
  const [matches, viewer, { flatCategories }] = await Promise.all([
    findInCatalog(q, MAX_RESULTS),
    getStorefrontViewer(),
    fetchCategoriesTree(),
  ]);
  const ids = [...new Set([...matches.products.map((p) => p.id), ...matches.skus.map((s) => s.product.id)])];
  const products = toStorefrontProducts(await getProductsByIds(ids), viewer);
  const subCounts = subCategoryCounts(flatCategories);

  return (
    <div className="min-h-screen bg-slate-50">
      <CatalogHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Products", href: "/products" }, { label: "Search" }]}
        title={`Results for “${q}”`}
        search={q}
      />

      <div className={CATALOG_BODY}>
        {matches.categories.length > 0 && (
          <section className="space-y-4 sm:space-y-5">
            <CatalogSectionHeading title="Categories" count={matches.categories.length} />
            <div className={CATEGORY_GRID}>
              {matches.categories.map(({ category, path }) => (
                <CategoryCard key={category.id} category={category} href={`/products/${path}`} subCount={subCounts[category.id] ?? 0} />
              ))}
            </div>
          </section>
        )}

        {products.length > 0 && (
          <section className="space-y-4 sm:space-y-5">
            <CatalogSectionHeading title="Products" count={products.length} />
            <div className={PRODUCT_GRID}>
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}

        {matches.categories.length === 0 && products.length === 0 && (
          <CatalogEmpty title={`Nothing found for “${q}”`}>
            Check the spelling or try fewer words.{" "}
            <Link href="/products" className="font-semibold text-[#024AE5] hover:underline">
              Browse all categories
            </Link>{" "}
            or{" "}
            <Link href="/contact" className="font-semibold text-[#024AE5] hover:underline">
              contact us
            </Link>
            .
          </CatalogEmpty>
        )}
      </div>
    </div>
  );
}
