import React from "react";
import { CategoryCard } from "@/components/storefront/CategoryCard";
import { Category, Product } from "@/types/database.types";
import { ProductCard } from "@/components/storefront/ProductCard";
import {
  CATALOG_BODY,
  CATEGORY_GRID,
  PRODUCT_GRID,
  CatalogEmpty,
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
        title={category.name}
        description={category.description}
        search=""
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
          <section className="space-y-4 sm:space-y-5">
            <CatalogSectionHeading title="Shop by category" count={subCategories.length} />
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
          <section className="space-y-4 sm:space-y-5">
            {products.length > 0 && <CatalogSectionHeading title="Products" count={products.length} />}

            {products.length > 0 ? (
              <div className={PRODUCT_GRID}>
                {products.map((item) => (
                  <ProductCard key={item.id} product={item} categoryPath={fullCategoryPath} />
                ))}
              </div>
            ) : (
              <CatalogEmpty title="No products in this category yet" />
            )}
          </section>
        )}
      </div>
    </div>
  );
}
