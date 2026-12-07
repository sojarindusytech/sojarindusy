"use client";

import { useLayoutEffect } from "react";
import { CATALOG_BODY } from "@/components/storefront/CatalogHeader";
import {
  CatalogHeaderSkeleton,
  CategoryGridSkeleton,
  EnquiryPageSkeleton,
  LoadingAnnouncement,
  ProductDetailSkeleton,
  ProductGridSkeleton,
  SectionHeadingSkeleton,
} from "@/components/storefront/CatalogSkeletons";
import { useSkeletonHint } from "@/lib/skeleton-hint";
import { usePathname } from "next/navigation";
import { ENQUIRY_PRODUCTS } from "@/lib/enquiry-products";

/**
 * /products/... while it loads. The address alone can't say whether it is a category with
 * sub-categories, a category with only products, or a single product, so the link that was
 * clicked says it (data-skeleton, lib/skeleton-hint.ts). Without a hint (typed URL, Back) it
 * shows both sections, the shape that is right for most pages.
 */
export default function CatalogPathLoading() {
  const hint = useSkeletonHint();
  const pathname = usePathname() ?? "";
  // The placeholder is about one screen tall. If the old page was scrolled down, the browser keeps
  // that scroll, the page is now short, so the view lands on the footer. Next.js only scrolls up on
  // some link clicks, never on Back / Forward. Start the placeholder at the top.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Back / Forward and typed addresses carry no hint; enquiry pages are known by their address.
  if (hint === "enquiry" || ENQUIRY_PRODUCTS[pathname.replace(/\/+$/, "").split("/").pop()!]) {
    return (
      <>
        <LoadingAnnouncement label="Loading…" />
        <div aria-hidden="true"><EnquiryPageSkeleton /></div>
      </>
    );
  }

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
        <CatalogHeaderSkeleton parts={4} search />
        <div className={CATALOG_BODY}>
          {showCategories && (
            <div className="space-y-4 sm:space-y-5">
              <SectionHeadingSkeleton />
              <CategoryGridSkeleton count={hint === "categories" ? 10 : 5} />
            </div>
          )}
          {showProducts && (
            <div className="space-y-4 sm:space-y-5">
              <SectionHeadingSkeleton />
              <ProductGridSkeleton count={6} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
