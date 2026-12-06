import { Skeleton } from "@/components/ui/skeleton";
import { CATALOG_CONTAINER, CATALOG_HEADER_PAD, CATEGORY_GRID, PRODUCT_GRID } from "@/components/storefront/CatalogHeader";

/** Placeholders shaped like the real catalogue cards, shown while a catalogue page loads. */

/** Same height as the real breadcrumb row (text-xs line, 16px); margin to match the page it stands in for. */
export function BreadcrumbSkeleton({ parts = 3, className = "mb-6" }: { parts?: number; className?: string }) {
  return (
    <div className={`flex h-4 items-center gap-2 ${className}`}>
      {Array.from({ length: parts }).map((_, i) => (
        <Skeleton key={i} className={`h-3 ${i === parts - 1 ? "w-24" : "w-12"}`} />
      ))}
    </div>
  );
}

/** Section title row above category and product grids (CatalogSectionHeading). */
export function SectionHeadingSkeleton({ badge = true }: { badge?: boolean }) {
  return (
    <div className="flex h-9 items-center justify-between gap-3 border-b border-slate-200 pb-3 sm:h-10">
      <div className="flex items-center gap-2">
        <Skeleton className="h-4 w-4 rounded sm:h-5 sm:w-5" />
        <Skeleton className="h-5 w-40 sm:w-56" />
      </div>
      {badge && <Skeleton className="h-5 w-24 rounded-full bg-blue-100/70" />}
    </div>
  );
}

/** Header of a catalogue page (CatalogHeader): breadcrumb, optional eyebrow, title, intro. */
export function CatalogHeaderSkeleton({ parts = 3, eyebrow = false, lines = 2 }: { parts?: number; eyebrow?: boolean; lines?: number }) {
  return (
    <div className="border-b border-slate-200 bg-white">
      <div className={`${CATALOG_CONTAINER} ${CATALOG_HEADER_PAD}`}>
        <BreadcrumbSkeleton parts={parts} className="mb-4 sm:mb-6" />
        <div className="max-w-2xl">
          {eyebrow && <Skeleton className="mb-3 h-[22px] w-48 rounded-full bg-blue-100/70" />}
          <Skeleton className="h-8 w-3/4 sm:h-9 lg:h-10" />
          <div className="mt-2 space-y-2 sm:mt-3">
            {Array.from({ length: lines }).map((_, i) => (
              <Skeleton key={i} className={`h-4 bg-slate-100 ${i === lines - 1 ? "w-2/3" : "w-full"}`} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Same shape as a category card: square image, centred name and one line of text. */
export function CategoryCardSkeleton() {
  return (
    <div className="h-full rounded-xl border border-slate-200 bg-white overflow-hidden">
      <Skeleton className="w-full aspect-square rounded-none" />
      <div className="p-3 sm:p-3.5 flex flex-col items-center gap-2">
        <Skeleton className="h-3 w-2/3" />
        <Skeleton className="h-2.5 w-1/2 bg-slate-100" />
      </div>
    </div>
  );
}

/** Same shape as a product card: square image, badges, title, description, footer. */
export function ProductCardSkeleton() {
  return (
    <div className="h-full rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white overflow-hidden">
      <Skeleton className="w-full aspect-square rounded-none" />
      <div className="p-3 sm:p-5 space-y-3">
        <div className="flex gap-1.5">
          <Skeleton className="h-4 w-14 bg-blue-100/70" />
          <Skeleton className="h-4 w-12 bg-blue-100/70" />
        </div>
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-full bg-slate-100" />
        <Skeleton className="h-3 w-5/6 bg-slate-100" />
        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-3 w-20" />
        </div>
      </div>
    </div>
  );
}

export function CategoryGridSkeleton({ count = 10 }: { count?: number }) {
  return (
    <div className={CATEGORY_GRID}>
      {Array.from({ length: count }).map((_, i) => <CategoryCardSkeleton key={i} />)}
    </div>
  );
}

export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className={PRODUCT_GRID}>
      {Array.from({ length: count }).map((_, i) => <ProductCardSkeleton key={i} />)}
    </div>
  );
}

/** Screen-reader text for a skeleton screen (the shapes themselves are hidden from them). */
export function LoadingAnnouncement({ label }: { label: string }) {
  return (
    <p role="status" className="sr-only">
      {label}
    </p>
  );
}

/**
 * Same shape as the product page with the SKU table (ProductDetailsClient): gallery and details,
 * the Overview / SKU tabs, attribute pills, then the wide SKU table (filter row, dark header row,
 * rows) and its pagination, so nothing jumps when the real page replaces it.
 */
export function ProductDetailSkeleton() {
  const cols = ["w-24", "w-10", "w-10", "w-10", "w-10", "w-14", "w-16", "w-12", "w-28"];
  return (
    <div className="min-h-screen bg-white pb-20">
      <div className="container mx-auto max-w-7xl px-4 sm:px-6 pt-6">
        <BreadcrumbSkeleton parts={5} className="mb-8" />

        {/* Hero: gallery left, title / badge / Download + Share / description right */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 mb-12 items-start">
          <div className="space-y-6">
            <Skeleton className="w-full aspect-square rounded-xl" />
            <div className="flex gap-4 pb-2">
              {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-24 shrink-0 rounded-lg bg-slate-100" />)}
            </div>
          </div>
          <div className="flex flex-col">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-4">
              <div className="flex-1 space-y-2.5">
                <Skeleton className="h-8 sm:h-9 w-4/5" />
                <Skeleton className="h-5 w-28 rounded-full bg-emerald-100/70" />
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Skeleton className="h-9 w-36 rounded-lg bg-blue-100/70" />
                <Skeleton className="h-9 w-9 rounded-lg" />
              </div>
            </div>
            <div className="space-y-2 max-w-xl mb-8">
              <Skeleton className="h-4 w-full bg-slate-100" />
              <Skeleton className="h-4 w-11/12 bg-slate-100" />
              <Skeleton className="h-4 w-4/5 bg-slate-100" />
              <Skeleton className="h-4 w-2/3 bg-slate-100" />
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-8 border-b border-slate-200 mb-8 pb-3">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-4 w-32 bg-blue-100/70" />
        </div>

        {/* Attribute pills */}
        <div className="flex flex-wrap items-center gap-2.5 mb-6">
          {["w-14", "w-24", "w-20", "w-24", "w-16"].map((w, i) => <Skeleton key={i} className={`h-8 ${w} rounded-full`} />)}
        </div>

        {/* SKU table: filter row, dark header row, rows */}
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs mb-4">
          <div className="flex items-center gap-4 px-4 py-2.5 border-b border-slate-100 bg-slate-50/60 overflow-hidden">
            {cols.map((w, i) => <Skeleton key={i} className={`h-7 ${i === cols.length - 1 ? "w-48" : w} shrink-0 rounded-md bg-slate-100`} />)}
          </div>
          <div className="flex items-center gap-4 px-4 py-3.5 bg-[#0F172A] overflow-hidden">
            {cols.map((w, i) => <div key={i} className={`h-3 ${w} shrink-0 rounded bg-white/20`} />)}
          </div>
          {Array.from({ length: 8 }).map((_, r) => (
            <div key={r} className="flex items-center gap-4 px-4 py-3 border-t border-slate-100 overflow-hidden">
              {cols.map((w, i) =>
                i === cols.length - 1 ? (
                  <div key={i} className="flex shrink-0 items-center gap-2">
                    <Skeleton className="h-8 w-20 rounded-md bg-slate-100" />
                    <Skeleton className="h-8 w-20 rounded-md bg-blue-100/70" />
                  </div>
                ) : (
                  <Skeleton key={i} className={`h-4 ${w} shrink-0 ${i === 0 ? "" : "bg-slate-100"}`} />
                )
              )}
            </div>
          ))}
        </div>

        {/* Pagination */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-16">
          <Skeleton className="h-4 w-40 bg-slate-100" />
          <div className="flex gap-1.5">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-8 w-8 rounded-md" />)}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Same shape as EnquiryProductPage: header, square image, paragraphs, Enquiry Now button. */
export function EnquiryPageSkeleton() {
  return (
    <div className="min-h-screen bg-white">
      <CatalogHeaderSkeleton parts={3} lines={1} />
      <div className={`${CATALOG_CONTAINER} py-6 sm:py-10 lg:py-12`}>
        <div className="grid grid-cols-1 items-start gap-6 sm:gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
          <Skeleton className="aspect-square w-full rounded-sm" />
          <div className="space-y-4 sm:space-y-5">
            {[0, 1, 2].map((p) => (
              <div key={p} className="space-y-2">
                <Skeleton className="h-4 w-full bg-slate-100" />
                <Skeleton className="h-4 w-full bg-slate-100" />
                <Skeleton className="h-4 w-2/3 bg-slate-100" />
              </div>
            ))}
            <Skeleton className="h-11 w-40 rounded-sm bg-blue-100/70" />
          </div>
        </div>
      </div>
    </div>
  );
}
