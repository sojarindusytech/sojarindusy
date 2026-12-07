import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CatalogSearch } from "@/components/storefront/CatalogSearch";

/**
 * Shared layout for the catalogue pages (/products, a category, a made-to-order product) and
 * their loading placeholders (CatalogSkeletons), so a skeleton is the same size as its page.
 */
export const CATALOG_CONTAINER = "container mx-auto max-w-7xl px-4 sm:px-6";
export const CATALOG_HEADER_PAD = "py-5 sm:py-8";
export const CATALOG_HEADER_ROW = "flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-10";
export const CATALOG_BODY = `${CATALOG_CONTAINER} py-6 sm:py-10 space-y-10 sm:space-y-12`;
export const CATEGORY_GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5";
export const PRODUCT_GRID = "grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4";

export interface Crumb {
  label: string;
  href?: string;
  /** data-skeleton for the link (lib/skeleton-hint.ts). */
  skeleton?: string;
}

/** Breadcrumb, title and intro at the top of a catalogue page, with the search box beside them. */
export function CatalogHeader({
  crumbs,
  title,
  description,
  search,
}: {
  crumbs: Crumb[];
  title: string;
  description?: string | null;
  /** Shows the search box, filled with this text ("" for empty). */
  search?: string;
}) {
  return (
    // Above the page body, so the search results list isn't covered by the cards.
    <div className="relative z-20 border-b border-slate-200 bg-white">
      <div className={`${CATALOG_CONTAINER} ${CATALOG_HEADER_PAD}`}>
        <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-slate-500 sm:mb-4 sm:text-sm">
          {crumbs.map((c, i) => (
            <React.Fragment key={`${c.label}-${i}`}>
              {i > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />}
              {c.href && i < crumbs.length - 1 ? (
                <Link href={c.href} data-skeleton={c.skeleton} className="max-w-[12rem] truncate hover:text-[#024AE5]">
                  {c.label}
                </Link>
              ) : (
                <span aria-current="page" className="max-w-[14rem] truncate font-medium text-slate-900">
                  {c.label}
                </span>
              )}
            </React.Fragment>
          ))}
        </nav>

        <div className={CATALOG_HEADER_ROW}>
          <div className="min-w-0 max-w-2xl">
            <h1 className="break-words text-2xl font-bold tracking-tight text-balance text-slate-900 sm:text-3xl">{title}</h1>
            {description && <p className="mt-1.5 text-sm leading-relaxed text-slate-600 sm:text-base">{description}</p>}
          </div>
          {search !== undefined && <CatalogSearch key={search} large defaultValue={search} className="lg:w-96 lg:shrink-0" />}
        </div>
      </div>
    </div>
  );
}

/** Title row above a grid, with the number of cards in it. */
export function CatalogSectionHeading({ title, count }: { title: string; count: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="min-w-0 truncate text-lg font-bold text-slate-900 sm:text-xl">{title}</h2>
      <span className="shrink-0 text-sm text-slate-500">
        {count} {count === 1 ? "item" : "items"}
      </span>
    </div>
  );
}

/** Message box for a catalogue page with nothing to list. */
export function CatalogEmpty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white px-4 py-16 text-center sm:py-20">
      <p className="text-base font-semibold text-slate-900">{title}</p>
      {children && <div className="mt-1.5 max-w-md text-sm text-slate-500">{children}</div>}
    </div>
  );
}
