"use client";

import { catalogSearch } from "@/actions/search";
import { HeaderSearch } from "@/components/common/HeaderSearch";

const resultsHref = (q: string) => `/products?q=${encodeURIComponent(q)}`;

/** Store search (categories, products, SKUs), in the site header and on the catalogue pages. Enter opens the full results. */
export function CatalogSearch({
  large,
  defaultValue,
  autoFocus,
  className,
  onNavigate,
}: {
  /** Catalogue page size; the site header owns the Ctrl+K shortcut. */
  large?: boolean;
  defaultValue?: string;
  autoFocus?: boolean;
  className?: string;
  onNavigate?: () => void;
}) {
  return (
    <HeaderSearch
      search={catalogSearch}
      resultsHref={resultsHref}
      placeholder={large ? "Search by product, category or SKU" : "Search products or SKU"}
      large={large}
      shortcut={!large}
      defaultValue={defaultValue}
      autoFocus={autoFocus}
      className={className}
      onNavigate={onNavigate}
    />
  );
}
