import { Skeleton } from "@/components/ui/skeleton";

/** Placeholders shaped like the real catalogue cards, shown while a catalogue page loads. */

export function BreadcrumbSkeleton({ parts = 3 }: { parts?: number }) {
  return (
    <div className="flex items-center gap-2 mb-6">
      {Array.from({ length: parts }).map((_, i) => (
        <Skeleton key={i} className={`h-3 ${i === parts - 1 ? "w-24" : "w-12"}`} />
      ))}
    </div>
  );
}

/** Same shape as a category card: square image, centred name and one line of text. */
export function CategoryCardSkeleton() {
  return (
    <div className="h-full rounded-xl border border-slate-200 bg-white overflow-hidden">
      <Skeleton className="w-full aspect-square rounded-none" />
      <div className="p-3.5 flex flex-col items-center gap-2">
        <Skeleton className="h-3 w-2/3" />
        <Skeleton className="h-2.5 w-1/2 bg-slate-100" />
      </div>
    </div>
  );
}

/** Same shape as a product card: square image, badges, title, description, footer. */
export function ProductCardSkeleton() {
  return (
    <div className="h-full rounded-2xl border border-slate-200/90 bg-white overflow-hidden">
      <Skeleton className="w-full aspect-square rounded-none" />
      <div className="p-5 space-y-3">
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
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
      {Array.from({ length: count }).map((_, i) => <CategoryCardSkeleton key={i} />)}
    </div>
  );
}

export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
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

/** Same shape as a product page: gallery on the left, title, price and actions on the right, then the SKU table. */
export function ProductDetailSkeleton() {
  return (
    <div className="min-h-screen bg-white pb-20">
      <div className="container mx-auto max-w-7xl px-4 sm:px-6 pt-6">
        <div className="mb-8"><BreadcrumbSkeleton parts={4} /></div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 mb-12 items-start">
          <div className="space-y-6">
            <Skeleton className="w-full aspect-square rounded-xl" />
            <div className="flex gap-3">
              {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-24 rounded-lg bg-slate-100" />)}
            </div>
          </div>
          <div className="space-y-5">
            <div className="flex gap-2">
              <Skeleton className="h-5 w-24 bg-blue-100/70" />
              <Skeleton className="h-5 w-16 bg-blue-100/70" />
            </div>
            <Skeleton className="h-9 w-4/5" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-full bg-slate-100" />
              <Skeleton className="h-4 w-11/12 bg-slate-100" />
              <Skeleton className="h-4 w-3/4 bg-slate-100" />
            </div>
            <Skeleton className="h-8 w-40" />
            <div className="grid grid-cols-2 gap-3">
              {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-lg bg-slate-100" />)}
            </div>
            <div className="flex gap-3 pt-2">
              <Skeleton className="h-11 flex-1 rounded-lg bg-blue-100/70" />
              <Skeleton className="h-11 w-36 rounded-lg" />
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 overflow-hidden">
          <Skeleton className="h-11 w-full rounded-none" />
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-4 py-3 border-t border-slate-100">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 flex-1 bg-slate-100" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-8 w-24 rounded-md bg-blue-100/70" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
