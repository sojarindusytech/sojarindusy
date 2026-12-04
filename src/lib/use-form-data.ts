"use client";

import { useEffect, useState } from "react";

/**
 * Shared cache for document-form data (customers, settings, open invoices…), keyed by the
 * server action that loads it. List pages call prefetchFormData() on mount, so a "New …"
 * modal opens with its dropdowns already filled. Every open still refreshes in the
 * background, so numbers and lists are never stale for long.
 */
type Loader<T> = () => Promise<T>;
const cache = new Map<Loader<unknown>, { data?: unknown; promise?: Promise<unknown> }>();

export function prefetchFormData<T>(loader: Loader<T>): Promise<T> {
  const entry = cache.get(loader) ?? {};
  if (!entry.promise) {
    entry.promise = loader()
      .then((data) => {
        entry.data = data;
        return data;
      })
      .finally(() => {
        entry.promise = undefined;
      });
    cache.set(loader, entry);
  }
  return entry.promise as Promise<T>;
}

/** Cached value right away (null on the very first load), then the fresh one. */
export function useFormData<T>(loader: Loader<T>): T | null {
  const [data, setData] = useState<T | null>(() => (cache.get(loader)?.data as T | undefined) ?? null);
  useEffect(() => {
    let live = true;
    prefetchFormData(loader)
      .then((d) => live && setData(d))
      .catch((err) => console.error("[useFormData] load failed:", err));
    return () => {
      live = false;
    };
  }, [loader]);
  return data;
}
