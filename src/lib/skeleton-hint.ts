"use client";

import { useSyncExternalStore } from "react";

/**
 * Which placeholder the next catalogue page should show. A /products/... address can be a
 * category with sub-categories, a category with only products, or a single product, and that
 * is only known once the page has loaded. The link that was clicked already knows, so it
 * carries data-skeleton="categories|products|product" and the click sets this hint (see
 * TopProgressBar). No request is made; a direct visit simply has no hint.
 */
export type SkeletonHint = "categories" | "products" | "product";

let hint: SkeletonHint | null = null;
const listeners = new Set<() => void>();

export function setSkeletonHint(next: string | null | undefined) {
  const value = next === "categories" || next === "products" || next === "product" ? next : null;
  if (value === hint) return;
  hint = value;
  listeners.forEach((l) => l());
}

export function useSkeletonHint(): SkeletonHint | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => hint,
    () => null
  );
}
