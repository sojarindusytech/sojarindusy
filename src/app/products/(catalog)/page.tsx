import { CategoryCard, subCategoryCounts } from "@/components/storefront/CategoryCard";
import { CATALOG_BODY, CATEGORY_GRID, CatalogHeader, CatalogSectionHeading } from "@/components/storefront/CatalogHeader";
import { compareCategories } from "@/lib/category-order";
import { Folder } from "lucide-react";
import type { Metadata } from "next";
import { fetchCategoriesTree } from "@/actions/category";
import { withEnquiryCategories } from "@/lib/enquiry-products";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Industrial Product Catalog | Sojar Solutions",
  description:
    "Browse high-precision solid carbide cutting tools, CNC end mills, fasteners, and engineered tooling components by Sojar Solutions.",
};

export default async function ProductsPage() {
  const { flatCategories } = await fetchCategoriesTree();

  // Show root categories
  const subCounts = subCategoryCounts(flatCategories);
  const rootCategories = withEnquiryCategories(
    flatCategories.filter((c) => !c.parent_id && c.is_active).sort(compareCategories),
    (c) => ({ ...c, parent_id: null, is_active: true })
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <CatalogHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Products" }]}
        eyebrow="Precision Engineering Catalog"
        title="Product Catalog & Tooling Families"
        description="Explore our comprehensive range of solid carbide end mills, drills, inserts, and custom CNC tooling manufactured to aerospace and automotive precision standards."
      />

      <div className={CATALOG_BODY}>
        {rootCategories.length > 0 ? (
          <section className="space-y-4">
            <CatalogSectionHeading
              icon={Folder}
              title="Browse by Category"
              count={`${rootCategories.length} ${rootCategories.length === 1 ? "Category" : "Categories"}`}
            />
            <div className={CATEGORY_GRID}>
              {rootCategories.map((sub) => (
                <CategoryCard key={sub.id} category={sub} href={`/products/${sub.slug}`} subCount={subCounts[sub.id] ?? 0} />
              ))}
            </div>
          </section>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white px-4 py-16 text-center text-slate-500 sm:py-20">
            <Folder className="mb-2 h-10 w-10 text-slate-300" />
            <p className="text-sm font-medium text-slate-600">No categories found in the catalog.</p>
          </div>
        )}
      </div>
    </div>
  );
}
