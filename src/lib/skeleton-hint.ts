"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { ENQUIRY_PRODUCTS } from "@/lib/enquiry-products";

/**
 * Which placeholder the next catalogue page should show. A /products/... address can be a
 * category with sub-categories, a category with only products, or a single product, and that
 * is only known once the page has loaded. The link that was clicked already knows, so it
 * carries data-skeleton="categories|products|product" and the click records it here, together
 * with the address it is for (see TopProgressBar). No request is made.
 *
 * The hint is tied to its address instead of being cleared on navigation: Next.js changes the
 * URL while the placeholder is still showing, and clearing the hint then swapped the product
 * placeholder for the category one just before the page arrived. A Back / Forward or typed
 * address doesn't match, so it gets the default placeholder.
 */
export type SkeletonHint = "categories" | "products" | "product" | "enquiry";

let hint: { kind: SkeletonHint; path: string } | null = null;
const listeners = new Set<() => void>();

/** "/products/a/b/" and "/products/a/b?x=1" are the same page. */
const normalize = (path: string) => (path.split(/[?#]/)[0].replace(/\/+$/, "") || "/");

export function setSkeletonHint(kind: string | null | undefined, href?: string) {
  const path = href ? normalize(new URL(href, window.location.href).pathname) : "";
  // Enquiry pages are known by their address, whatever link (card, menu, breadcrumb) led there.
  if (path.startsWith("/products/") && ENQUIRY_PRODUCTS[path.split("/").pop()!]) kind = "enquiry";
  const valid = kind === "categories" || kind === "products" || kind === "product" || kind === "enquiry";
  const next = valid && path ? { kind: kind as SkeletonHint, path } : null;
  if (next?.kind === hint?.kind && next?.path === hint?.path) return;
  hint = next;
  listeners.forEach((l) => l());
}

/** The hint for the page being loaded, or null when there is none for this address. */
export function useSkeletonHint(): SkeletonHint | null {
  const current = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => hint,
    () => null
  );
  const pathname = usePathname();
  return current && pathname && normalize(pathname) === current.path ? current.kind : null;
}
