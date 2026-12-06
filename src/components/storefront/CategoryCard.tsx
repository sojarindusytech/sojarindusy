import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Folder } from "lucide-react";
import { ImagePlaceholder } from "@/components/common/ImagePlaceholder";
import type { Category } from "@/types/database.types";

/**
 * A category tile, styled so it can't be mistaken for a product: muted background, a dashed
 * border that turns solid on hover, and an "Explore" link. Product cards
 * (ProductCard) have a "Product" label, SKU count and a "View Details" button instead.
 * subCount only picks the loading placeholder; it isn't shown.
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
      <div className="h-full flex flex-col overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50/60 transition-all group-hover:border-solid group-hover:border-[#024AE5]/50 group-hover:bg-white group-hover:shadow-md">
        <div className="relative w-full aspect-square overflow-hidden border-b border-slate-200/80 bg-slate-100/60">
          {category.image_url ? (
            <Image
              src={category.image_url}
              alt={category.name}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, (max-width: 1024px) 25vw, 230px"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <ImagePlaceholder icon={Folder} label="No Image" />
          )}
        </div>
        <div className="flex flex-1 flex-col items-center p-3 sm:p-3.5 text-center">
          <h3 className="text-[13px] sm:text-sm leading-snug font-bold text-slate-900 transition-colors group-hover:text-[#024AE5]">{category.name}</h3>
          {category.description && (
            <p className="mt-1 line-clamp-2 text-[11px] sm:text-[12px] leading-relaxed text-slate-500">{category.description}</p>
          )}
          <span className="mt-auto pt-2.5 inline-flex items-center gap-1 text-[12px] font-semibold text-slate-600 group-hover:text-[#024AE5]">
            Explore
            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
          </span>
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
