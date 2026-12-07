"use client";

import { useLayoutEffect } from "react";
import { CatalogHeaderSkeleton, CategoryGridSkeleton, LoadingAnnouncement, SectionHeadingSkeleton } from "@/components/storefront/CatalogSkeletons";
import { CATALOG_BODY } from "@/components/storefront/CatalogHeader";

/** /products while it loads: same layout as the catalogue (header, then the category cards). */
export default function ProductsLoading() {
  // The placeholder is about one screen tall. If the old page was scrolled down, the browser keeps
  // that scroll, the page is now short, so the view lands on the footer. Next.js only scrolls up on
  // some link clicks, never on Back / Forward. Start the placeholder at the top.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <div className="min-h-screen bg-slate-50">
      <LoadingAnnouncement label="Loading the product catalogue…" />
      <div aria-hidden="true">
        <CatalogHeaderSkeleton parts={2} search />
        <div className={CATALOG_BODY}>
          <div className="space-y-4 sm:space-y-5">
            <SectionHeadingSkeleton />
            <CategoryGridSkeleton count={10} />
          </div>
        </div>
      </div>
    </div>
  );
}
