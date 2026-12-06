"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ChevronRight, Folder, Package } from "lucide-react";
import type { CategoryNode } from "@/types/database.types";
import { fetchMenuProducts, type MenuProduct } from "@/actions/catalog-menu";
import { cn } from "@/lib/utils";
import { ENQUIRY_PRODUCTS } from "@/lib/enquiry-products";

/** Products per category, kept for the whole visit: each category is fetched at most once. */
const productCache = new Map<string, Promise<{ products: MenuProduct[]; total: number }>>();
const loadProducts = (categoryId: string) => {
  let p = productCache.get(categoryId);
  if (!p) {
    p = fetchMenuProducts(categoryId);
    productCache.set(categoryId, p);
  }
  return p;
};

/** Hidden categories never appear in the shop menu. */
const visible = (nodes: CategoryNode[] | undefined) => (nodes ?? []).filter((n) => n.is_active !== false);

const COLUMN = "w-60 shrink-0 p-1.5";
const VIEW_ALL = "mb-1 flex items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold text-[#024AE5] hover:bg-blue-50";

/** Last column: the products of a category with no sub-categories, loaded the first time it is shown. */
function ProductColumn({ node, path, onNavigate }: { node: CategoryNode; path: string; onNavigate: () => void }) {
  const [data, setData] = useState<{ products: MenuProduct[]; total: number } | null>(null);
  useEffect(() => {
    let alive = true;
    loadProducts(node.id).then((d) => alive && setData(d));
    return () => { alive = false; };
  }, [node.id]);

  return (
    <div className={cn(COLUMN, "w-72")} role="menu" aria-label={`${node.name} products`}>
      <Link href={`/products/${path}`} prefetch={false} data-skeleton="products" onClick={onNavigate} className={VIEW_ALL}>
        <span className="truncate">View all in {node.name}</span>
        <ArrowRight className="h-3.5 w-3.5 shrink-0" />
      </Link>
      <div className="mx-2 mb-1 h-px bg-slate-100" />
      {!data ? (
        <div className="space-y-1 p-1" aria-busy="true">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center gap-2.5 px-2 py-1.5">
              <div className="h-8 w-8 animate-pulse rounded-md bg-slate-100" />
              <div className="h-3 flex-1 animate-pulse rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : data.products.length === 0 ? (
        <p className="px-3 py-3 text-xs text-slate-500">No products in this category yet.</p>
      ) : (
        <>
          {data.products.map((p) => (
            <Link
              key={p.slug}
              href={`/products/${path}/${p.slug}`}
              prefetch={false}
              data-skeleton="product"
              role="menuitem"
              title={p.title}
              onClick={onNavigate}
              className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm text-slate-700 hover:bg-blue-50 hover:text-[#024AE5]"
            >
              <span className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-slate-50">
                {p.image ? <Image src={p.image} alt="" fill sizes="32px" className="object-contain" /> : <Package className="h-4 w-4 text-slate-400" />}
              </span>
              {/* Two lines, so long product names stay readable instead of being cut off. */}
              <span className="line-clamp-2 leading-snug">{p.title}</span>
            </Link>
          ))}
          {data.total > data.products.length && (
            <Link
              href={`/products/${path}`}
              prefetch={false}
              data-skeleton="products"
              onClick={onNavigate}
              className="mt-1 block rounded-lg px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-50 hover:text-[#024AE5]"
            >
              + {data.total - data.products.length} more
            </Link>
          )}
        </>
      )}
    </div>
  );
}

/**
 * The Products dropdown as one panel of side-by-side columns (like a file browser): hovering a
 * category opens its sub-categories, or its products, in the next column. Every column lives in
 * the same panel, which shifts left as needed so it never runs off the screen.
 */
export function CategoryMenu({ categories, onNavigate }: { categories: CategoryNode[]; onNavigate: () => void }) {
  const roots = visible(categories);
  // The hovered chain: path[0] is a top-level category, path[1] one of its children, ...
  const [path, setPath] = useState<CategoryNode[]>([]);
  const pending = useRef<number | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState(0);

  useEffect(() => () => { if (pending.current) window.clearTimeout(pending.current); }, []);

  // Keep the whole panel on screen: move it left by however much it would overflow on the right.
  // Measured from the wrapper the panel hangs from, which never moves (the panel itself is shifted
  // and animated, so measuring it fed back into the result and looped). Runs only when columns change.
  useLayoutEffect(() => {
    const el = panel.current;
    const anchor = el?.parentElement;
    if (!el || !anchor) return;
    const naturalLeft = anchor.getBoundingClientRect().left;
    const overflow = naturalLeft + el.offsetWidth - (window.innerWidth - 16);
    const next = overflow > 0 ? -Math.min(overflow, Math.max(0, naturalLeft - 16)) : 0;
    setShift((prev) => (prev === next ? prev : next));
  }, [path]);

  /** Open `node` in column `level`. Hover waits a moment so a diagonal mouse path doesn't flip columns. */
  const openAt = (level: number, node: CategoryNode, immediate = false) => {
    if (pending.current) window.clearTimeout(pending.current);
    const apply = () => setPath((prev) => (prev[level]?.id === node.id && prev.length === level + 1 ? prev : [...prev.slice(0, level), node]));
    if (immediate) apply();
    else pending.current = window.setTimeout(apply, 110);
  };
  const cancelPending = () => { if (pending.current) window.clearTimeout(pending.current); };

  if (roots.length === 0) return null;

  const pathOf = (level: number, node: CategoryNode) => [...path.slice(0, level).map((n) => n.slug), node.slug].join("/");

  const columns: { level: number; parent: CategoryNode | null; items: CategoryNode[] }[] = [{ level: 0, parent: null, items: roots }];
  path.forEach((node, i) => {
    const kids = visible(node.children);
    if (kids.length) columns.push({ level: i + 1, parent: node, items: kids });
  });
  const last = path[path.length - 1];
  const showProducts = last && visible(last.children).length === 0 && !ENQUIRY_PRODUCTS[last.slug];

  return (
    <div
      ref={panel}
      style={{ position: "relative", left: shift }}
      className="flex max-w-[calc(100vw-2rem)] divide-x divide-slate-100 overflow-x-auto rounded-xl border border-slate-200/80 bg-white shadow-xl shadow-slate-900/10 animate-in fade-in-0 slide-in-from-top-1 duration-150"
    >
      {columns.map(({ level, parent, items }) => (
        <ul key={parent?.id ?? "root"} className={COLUMN} role="menu" aria-label={parent ? parent.name : "Product categories"}>
          <li>
            {parent ? (
              <Link href={`/products/${pathOf(level - 1, parent)}`} prefetch={false} data-skeleton="categories" onClick={onNavigate} className={VIEW_ALL}>
                <span className="truncate">View all in {parent.name}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </Link>
            ) : (
              <Link href="/products" onClick={onNavigate} className={VIEW_ALL}>
                Browse all products
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
            <div className="mx-2 mb-1 h-px bg-slate-100" />
          </li>
          {items.map((node) => {
            const active = path[level]?.id === node.id;
            const hasKids = visible(node.children).length > 0;
            const isEnquiry = !!ENQUIRY_PRODUCTS[node.slug];
            return (
              <li key={node.id}>
                <Link
                  href={`/products/${pathOf(level, node)}`}
                  prefetch={false}
                  data-skeleton={hasKids ? "categories" : "products"}
                  aria-haspopup={isEnquiry ? undefined : "menu"}
                  aria-expanded={isEnquiry ? undefined : active}
                  onMouseEnter={() => openAt(level, node)}
                  onMouseLeave={cancelPending}
                  onFocus={() => openAt(level, node, true)}
                  onClick={onNavigate}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
                    active ? "bg-blue-50 text-[#024AE5]" : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Folder className={cn("h-4 w-4 shrink-0", active ? "text-[#024AE5]" : "text-slate-400")} />
                    <span className="truncate" title={node.name}>{node.name}</span>
                  </span>
                  {!isEnquiry && <ChevronRight className={cn("h-4 w-4 shrink-0", active ? "text-[#024AE5]" : "text-slate-300")} />}
                </Link>
              </li>
            );
          })}
        </ul>
      ))}
      {showProducts && <ProductColumn key={last.id} node={last} path={pathOf(path.length - 1, last)} onNavigate={onNavigate} />}
    </div>
  );
}
