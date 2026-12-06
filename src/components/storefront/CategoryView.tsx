import React from "react";
import { CategoryCard } from "@/components/storefront/CategoryCard";
import { Package, FolderOpen } from "lucide-react";
import { Category, Product } from "@/types/database.types";
import { ProductCard } from "@/components/storefront/ProductCard";
import {
  CATALOG_BODY,
  CATEGORY_GRID,
  PRODUCT_GRID,
  CatalogHeader,
  CatalogSectionHeading,
} from "@/components/storefront/CatalogHeader";

interface CategoryViewProps {
  category: Category;
  subCategories: Category[];
  /** Active sub-categories per category id (card footer + loading hint). */
  subCounts?: Record<string, number>;
  products: Product[];
  breadcrumb: Category[];
}

export function CategoryView({ category, subCategories, subCounts = {}, products, breadcrumb }: CategoryViewProps) {
  const fullCategoryPath = breadcrumb.map((c) => c.slug).join("/");

  return (
    <div className="min-h-screen bg-slate-50">
      <CatalogHeader
        image={category.image_url}
        title={category.name}
        description={category.description}
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Products", href: "/products" },
          ...breadcrumb.map((c, idx) => ({
            label: c.name,
            href: `/products/${breadcrumb.slice(0, idx + 1).map((b) => b.slug).join("/")}`,
            skeleton: "categories",
          })),
        ]}
      />

      <div className={CATALOG_BODY}>
        {/* Sub-categories: a section of its own, so it never blends into the product grid */}
        {subCategories.length > 0 && (
          <section className="space-y-4">
            <CatalogSectionHeading
              icon={FolderOpen}
              title={`Categories${products.length > 0 ? ` in ${category.name}` : ""}`}
              count={`${subCategories.length} ${subCategories.length === 1 ? "Category" : "Categories"}`}
            />
            <div className={CATEGORY_GRID}>
              {subCategories.map((sub) => (
                <CategoryCard
                  key={sub.id}
                  category={sub}
                  href={fullCategoryPath ? `/products/${fullCategoryPath}/${sub.slug}` : `/products/${sub.slug}`}
                  subCount={subCounts[sub.id] ?? 0}
                />
              ))}
            </div>
          </section>
        )}

        {/* Products Section */}
        {(products.length > 0 || subCategories.length === 0) && (
          <section className="space-y-4 sm:space-y-6">
            {products.length > 0 && (
              <CatalogSectionHeading
                icon={Package}
                title={`Products${subCategories.length > 0 ? ` in ${category.name}` : ""}`}
                count={`${products.length} ${products.length === 1 ? "Product Family" : "Product Families"}`}
              />
            )}

            {products.length > 0 ? (
              <div className={PRODUCT_GRID}>
                {products.map((item) => (
                  <ProductCard key={item.id} product={item} categoryPath={fullCategoryPath} />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white px-4 py-16 text-center sm:py-20">
                <Package className="mb-2 h-10 w-10 text-slate-300" />
                <p className="text-sm font-medium text-slate-600">No products found for this category.</p>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
