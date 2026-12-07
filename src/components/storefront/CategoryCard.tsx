import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Folder } from "lucide-react";
import { ImagePlaceholder } from "@/components/common/ImagePlaceholder";
import type { Category } from "@/types/database.types";

/**
 * A category tile: picture, name and an arrow. Product cards (ProductCard) have series chips, a SKU
 * count and "View details" instead. subCount only picks the loading placeholder; it isn't shown.
 */
export function CategoryCard({ category, href, subCount }: { category: Category; href: string; subCount: number }) {
  const hasSubs = subCount > 0;
  return (
    <Link
      href={href}
      // Tells the loading placeholder what the next page holds (lib/skeleton-hint.ts).
      data-skeleton={hasSubs ? "categories" : "products"}
      className="group block h-full rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#024AE5]"
    >
      <div className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-all group-hover:border-[#024AE5]/50 group-hover:shadow-md">
        <div className="relative aspect-square w-full overflow-hidden border-b border-slate-100 bg-slate-50">
          {category.image_url ? (
            <Image
              src={category.image_url}
              alt={category.name}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 240px"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <ImagePlaceholder icon={Folder} label="No Image" />
          )}
        </div>
        <div className="flex flex-1 items-start justify-between gap-2 p-3 sm:p-4">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold leading-snug text-slate-900 transition-colors group-hover:text-[#024AE5] sm:text-base">{category.name}</h3>
            {category.description && (
              <p className="mt-1 hidden text-xs leading-relaxed text-slate-500 sm:line-clamp-2">{category.description}</p>
            )}
          </div>
          <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition-all group-hover:translate-x-0.5 group-hover:text-[#024AE5]" />
        </div>
      </div>
    </Link>
  );
}

/** How many active sub-categories each category has (for CategoryCard's footer and hint). */
export function subCategoryCounts(categories: Pick<Category, "id" | "parent_id" | "is_active">[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const c of categories) if (c.parent_id && c.is_active) counts[c.parent_id] = (counts[c.parent_id] ?? 0) + 1;
  return counts;
}
