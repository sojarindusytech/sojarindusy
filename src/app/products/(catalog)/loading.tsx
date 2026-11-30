import { Skeleton } from "@/components/ui/skeleton";
import { BreadcrumbSkeleton, CategoryGridSkeleton, LoadingAnnouncement } from "@/components/storefront/CatalogSkeletons";

/** /products while it loads: same layout as the catalogue (hero, then the category cards). */
export default function ProductsLoading() {
  return (
    <div className="min-h-screen bg-slate-50">
      <LoadingAnnouncement label="Loading the product catalogue…" />
      <div aria-hidden="true">
        <div className="bg-white border-b border-slate-200">
          <div className="container mx-auto max-w-6xl px-4 pt-8 pb-10 sm:px-6">
            <BreadcrumbSkeleton parts={2} />
            <div className="max-w-2xl space-y-3">
              <Skeleton className="h-5 w-48 bg-blue-100/70" />
              <Skeleton className="h-9 w-3/4" />
              <Skeleton className="h-4 w-full bg-slate-100" />
              <Skeleton className="h-4 w-5/6 bg-slate-100" />
            </div>
          </div>
        </div>
        <div className="container mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-4">
          <Skeleton className="h-5 w-44" />
          <CategoryGridSkeleton count={10} />
        </div>
      </div>
    </div>
  );
}
