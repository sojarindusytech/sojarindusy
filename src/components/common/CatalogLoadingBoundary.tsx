"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import ProductsLoading from "@/app/products/(catalog)/loading";
import CatalogPathLoading from "@/app/products/[...slug]/loading";

/**
 * Shows the catalogue skeleton the moment a /products link is opened.
 *
 * Next.js downloads a route's loading.tsx when it prefetches the link. A click before that finished
 * (scroll down, click at once) had no skeleton to show: the page was empty and the footer moved up
 * under the header. This boundary is in the root layout, so its skeleton is already in the browser.
 */
export function CatalogLoadingBoundary({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "";
  if (pathname !== "/products" && !pathname.startsWith("/products/")) return children;
  return (
    // Keyed by address: React only shows the fallback of a new boundary during a navigation.
    <Suspense key={pathname} fallback={pathname === "/products" ? <ProductsLoading /> : <CatalogPathLoading />}>
      {children}
    </Suspense>
  );
}
