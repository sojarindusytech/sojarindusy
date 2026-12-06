import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";

/**
 * Shared layout for the catalogue pages (/products, a category, a made-to-order product) and
 * their loading placeholders (CatalogSkeletons), so a skeleton is the same size as its page.
 */
export const CATALOG_CONTAINER = "container mx-auto max-w-6xl px-4 sm:px-6";
export const CATALOG_HEADER_PAD = "pt-5 pb-7 sm:pt-8 sm:pb-10";
export const CATALOG_BODY = `${CATALOG_CONTAINER} py-6 sm:py-10 space-y-8 sm:space-y-12`;
export const CATEGORY_GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5";
export const PRODUCT_GRID = "grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 lg:gap-6";

export interface Crumb {
  label: string;
  href?: string;
  /** data-skeleton for the link (lib/skeleton-hint.ts). */
  skeleton?: string;
}

/** Breadcrumb, eyebrow, title and intro at the top of a catalogue page. */
export function CatalogHeader({
  crumbs,
  title,
  description,
  eyebrow,
  image,
}: {
  crumbs: Crumb[];
  title: string;
  description?: string | null;
  eyebrow?: string;
  /** Faint background picture (category image). */
  image?: string | null;
}) {
  return (
    <div className="relative overflow-hidden border-b border-slate-200 bg-white">
      {image && (
        <div className="absolute inset-0">
          <Image src={image} alt="" fill sizes="100vw" className="object-cover opacity-[0.03] mix-blend-multiply" priority />
        </div>
      )}
      <div className={`${CATALOG_CONTAINER} ${CATALOG_HEADER_PAD} relative`}>
        <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs font-medium text-slate-500 sm:mb-6">
          {crumbs.map((c, i) => (
            <React.Fragment key={`${c.label}-${i}`}>
              {i > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0" />}
              {c.href && i < crumbs.length - 1 ? (
                <Link href={c.href} data-skeleton={c.skeleton} className="max-w-[12rem] truncate hover:text-[#024AE5]">
                  {c.label}
                </Link>
              ) : (
                <span aria-current="page" className="max-w-[14rem] truncate font-semibold text-slate-800">
                  {c.label}
                </span>
              )}
            </React.Fragment>
          ))}
        </nav>

        <div className="max-w-2xl">
          {eyebrow && (
            <span className="mb-3 inline-flex rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#024AE5]">
              {eyebrow}
            </span>
          )}
          <h1 className="text-2xl font-extrabold tracking-tight text-balance text-slate-900 sm:text-3xl lg:text-4xl">{title}</h1>
          {description && <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:mt-3 sm:text-base">{description}</p>}
        </div>
      </div>
    </div>
  );
}

/** Title row above a grid: icon, title, optional count pill, bottom rule. */
export function CatalogSectionHeading({ icon: Icon, title, count }: { icon: LucideIcon; title: string; count?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
      <h2 className="flex min-w-0 items-center gap-2 text-base font-bold text-slate-900 sm:text-lg">
        <Icon className="h-4 w-4 shrink-0 text-[#024AE5] sm:h-5 sm:w-5" />
        <span className="truncate">{title}</span>
      </h2>
      {count && (
        <span className="shrink-0 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#024AE5]">
          {count}
        </span>
      )}
    </div>
  );
}
