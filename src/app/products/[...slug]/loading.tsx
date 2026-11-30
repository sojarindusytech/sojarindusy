"use client";

import { Skeleton } from "@/components/ui/skeleton";
import {
  BreadcrumbSkeleton,
  CategoryGridSkeleton,
  LoadingAnnouncement,
  ProductDetailSkeleton,
  ProductGridSkeleton,
} from "@/components/storefront/CatalogSkeletons";
import { useSkeletonHint } from "@/lib/skeleton-hint";

/**
 * /products/... while it loads. The address alone can't say whether it is a category with
 * sub-categories, a category with only products, or a single product, so the link that was
 * clicked says it (data-skeleton, lib/skeleton-hint.ts). Without a hint (typed URL, Back) it
 * shows both sections, the shape that is right for most pages.
 */
export default function CatalogPathLoading() {
  const hint = useSkeletonHint();

  if (hint === "product") {
    return (
      <>
        <LoadingAnnouncement label="Loading product…" />
        <div aria-hidden="true"><ProductDetailSkeleton /></div>
      </>
    );
  }

  const showCategories = hint !== "products";
  const showProducts = hint !== "categories";

  return (
    <div className="min-h-screen bg-slate-50">
      <LoadingAnnouncement label="Loading…" />
      <div aria-hidden="true">
        <div className="bg-white border-b border-slate-200">
          <div className="container mx-auto max-w-6xl px-4 pt-8 pb-12 sm:px-6">
            <BreadcrumbSkeleton parts={4} />
            <div className="max-w-2xl space-y-3">
              <Skeleton className="h-9 w-2/3" />
              <Skeleton className="h-4 w-full bg-slate-100" />
              <Skeleton className="h-4 w-4/5 bg-slate-100" />
            </div>
          </div>
        </div>
        <div className="container mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-10">
          {showCategories && <CategoryGridSkeleton count={hint === "categories" ? 10 : 5} />}
          {showProducts && (
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <Skeleton className="h-6 w-56" />
                <Skeleton className="h-6 w-28 bg-blue-100/70" />
              </div>
              <ProductGridSkeleton count={6} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
