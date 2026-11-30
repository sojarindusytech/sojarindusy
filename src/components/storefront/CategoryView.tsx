import React from "react";
import { CategoryCard } from "@/components/storefront/CategoryCard";
import { Badge } from "@/components/ui/badge";
import { ChevronRight, Package, FolderOpen } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { Category, Product } from "@/types/database.types";
import { ProductCard } from "@/components/storefront/ProductCard";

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
      {/* Category Header/Banner */}
      <div className="relative bg-white border-b border-slate-200 overflow-hidden">
        {category.image_url && (
          <div className="absolute inset-0 z-0">
            <Image
              src={category.image_url}
              alt={category.name}
              fill sizes="100vw"
              className="object-cover opacity-[0.03] mix-blend-multiply"
              priority
            />
          </div>
        )}
        
        <div className="container relative z-10 mx-auto max-w-6xl px-4 pt-8 pb-12 sm:px-6">
          {/* Breadcrumbs */}
          <nav className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-8 flex-wrap">
            <Link href="/" className="hover:text-[#024AE5]">Home</Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link href="/products" className="hover:text-[#024AE5]">Products</Link>
            <ChevronRight className="h-3.5 w-3.5" />
            {breadcrumb.map((cat, idx) => (
              <React.Fragment key={cat.id}>
                {idx === breadcrumb.length - 1 ? (
                  <span className="text-slate-800 font-semibold">{cat.name}</span>
                ) : (
                  <>
                    <Link href={`/products/${breadcrumb.slice(0, idx + 1).map(c => c.slug).join('/')}`} data-skeleton="categories" className="hover:text-[#024AE5]">{cat.name}</Link>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </>
                )}
              </React.Fragment>
            ))}
          </nav>

          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900">
            {category.name}
          </h1>
          {category.description && (
            <p className="mt-4 text-lg text-slate-600 max-w-2xl">
              {category.description}
            </p>
          )}
        </div>
      </div>

      <div className="container mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-10">
        
        {/* Sub-categories: a section of its own, so it never blends into the product grid */}
        {subCategories.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <FolderOpen className="h-5 w-5 text-slate-600" />
                <h2 className="text-xl font-bold text-slate-900">Categories {products.length > 0 ? `in ${category.name}` : ""}</h2>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {subCategories.map((sub) => (
                <CategoryCard
                  key={sub.id}
                  category={sub}
                  href={fullCategoryPath ? `/products/${fullCategoryPath}/${sub.slug}` : `/products/${sub.slug}`}
                  subCount={subCounts[sub.id] ?? 0}
                />
              ))}
            </div>
          </div>
        )}

        {/* Products Section */}
        {(products.length > 0 || subCategories.length === 0) && (
          <div className="space-y-6 pt-2">
            {products.length > 0 && (
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <Package className="h-5 w-5 text-[#024AE5]" />
                  <h2 className="text-xl font-bold text-slate-900">
                    Products {subCategories.length > 0 ? `in ${category.name}` : ""}
                  </h2>
                </div>
                <Badge variant="outline" className="text-xs bg-blue-50 text-[#024AE5] border-blue-200 font-semibold px-2.5 py-1">
                  {products.length} {products.length === 1 ? "Product Family" : "Product Families"}
                </Badge>
              </div>
            )}

            {/* Products Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map((item) => (
                <ProductCard key={item.id} product={item} categoryPath={fullCategoryPath} />
              ))}

              {products.length === 0 && (
                <div className="col-span-full flex flex-col items-center justify-center py-20 text-slate-500">
                  <p>No products found for this category.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
