"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { resetProgress, startProgress, useProgressActive } from "@/lib/progress";
import { setSkeletonHint } from "@/lib/skeleton-hint";

/**
 * Thin bar along the top of the window while a page is loading or refreshing. Starts on any
 * click on an internal link to another page, and on useProgressRouter() calls; ends when the
 * new page has rendered.
 */
export function TopProgressBar() {
  const active = useProgressActive();
  const pathname = usePathname();
  const search = useSearchParams().toString();

  // A clicked link starts at the top, even while the new page is still empty: Next.js scrolls only once
  // there is content, and until then a page that was scrolled down would sit on the footer.
  // Back / Forward are not clicks and keep the browser's own scroll position.
  const scrollToTopFor = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (scrollToTopFor.current === pathname) window.scrollTo(0, 0);
    scrollToTopFor.current = null;
  }, [pathname]);

  // The new page rendered: the navigation is over.
  useEffect(() => {
    resetProgress();
  }, [pathname, search]);

  // Start on clicks that will navigate within the app.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || !a.href || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return; // same page / #hash
      if (/\/api\//.test(url.pathname)) return; // file downloads
      // Tell the next page's placeholder what it is about to show (see lib/skeleton-hint.ts).
      // Tied to this address, so it holds for the whole load (lib/skeleton-hint.ts).
      setSkeletonHint(a.getAttribute("data-skeleton"), url.href);
      scrollToTopFor.current = url.hash || url.pathname === window.location.pathname ? null : url.pathname;
      const done = startProgress();
      // Safety net: never leave the bar stuck if the navigation was cancelled.
      window.setTimeout(done, 15000);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] overflow-hidden transition-opacity duration-300 ${active ? "opacity-100" : "opacity-0"}`}
    >
      <div className="h-full w-1/3 bg-[#024AE5] shadow-[0_0_8px_#024AE5] animate-[top-progress_1.1s_ease-in-out_infinite]" />
    </div>
  );
}
