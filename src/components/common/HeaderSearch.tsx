"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, Loader2, Search, X } from "lucide-react";
import { globalSearch, type SearchHit } from "@/actions/search";
import { useProgressRouter } from "@/lib/progress";
import { setSkeletonHint } from "@/lib/skeleton-hint";
import { Highlight } from "@/components/common/Highlight";
import { cn } from "@/lib/utils";

interface HeaderSearchProps {
  placeholder?: string;
  className?: string;
  /** Where the results come from (default: the signed-in user's portal). */
  search?: (q: string) => Promise<SearchHit[]>;
  /** Full results page. When set, Enter opens it unless a result was picked with the arrow keys. */
  resultsHref?: (q: string) => string;
  /** Bigger box for use in a page. */
  large?: boolean;
  /** Ctrl+K and "/" focus this box. Off when another box on the page has them. */
  shortcut?: boolean;
  defaultValue?: string;
  autoFocus?: boolean;
  onNavigate?: () => void;
}

/** Search box with live results grouped by type, keyboard friendly (Ctrl+K or /). Used by every portal and the store. */
export function HeaderSearch({
  placeholder = "Search…",
  className,
  search = globalSearch,
  resultsHref,
  large = false,
  shortcut = true,
  defaultValue = "",
  autoFocus = false,
  onNavigate,
}: HeaderSearchProps) {
  const listId = useId();
  const firstActive = resultsHref ? -1 : 0;
  const router = useProgressRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState(defaultValue);
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searched, setSearched] = useState(""); // query the current hits belong to
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(firstActive);

  const term = q.trim();
  const loading = open && term.length >= 2 && searched !== term;

  // Debounced lookup; a stale answer is dropped if the text changed meanwhile.
  useEffect(() => {
    if (term.length < 2 || !open) return;
    let stale = false;
    const t = setTimeout(async () => {
      const res = await search(term).catch(() => []);
      if (stale) return;
      setHits(res);
      setSearched(term);
      setActive(firstActive);
    }, 250);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [term, open, search, firstActive]);

  // Ctrl/Cmd+K or "/" focuses the box; a click outside closes the list.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName) || (e.target as HTMLElement)?.isContentEditable;
      if (!shortcut) return;
      if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [shortcut]);

  const shown = term.length >= 2 && searched === term ? hits : [];
  const openPage = (href: string, skeleton?: string) => {
    setOpen(false);
    inputRef.current?.blur();
    setSkeletonHint(skeleton, href);
    router.push(href);
    onNavigate?.();
  };
  const go = (hit: SearchHit | undefined) => {
    if (hit) openPage(hit.href, hit.skeleton);
    else if (resultsHref && term.length >= 2) openPage(resultsHref(term));
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, shown.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, firstActive));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(shown[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
    }
  };

  let lastGroup = "";
  return (
    <div ref={boxRef} className={cn("relative w-full", className)}>
      <Search className={cn("absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none", large ? "h-4 w-4" : "h-3.5 w-3.5")} />
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-expanded={open && term.length >= 2}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-label="Search"
        enterKeyHint="search"
        autoComplete="off"
        maxLength={60}
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        className={cn(
          "w-full rounded-lg border font-sans font-normal text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#024AE5] focus:border-[#024AE5] [&::-webkit-search-cancel-button]:hidden",
          // 16px text on phones: iOS zooms the page into anything smaller.
          large ? "h-11 border-slate-300 bg-white pl-10 pr-12 text-base sm:text-sm" : "h-9 border-slate-200 bg-slate-50/70 pl-8 pr-16 text-xs",
          resultsHref && !large && "text-base sm:text-sm"
        )}
      />
      <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
        {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />}
        {q ? (
          <button type="button" aria-label="Clear search" onClick={() => { setQ(""); inputRef.current?.focus(); }} className="rounded p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        ) : shortcut && (
          <kbd className="hidden sm:inline-block rounded border border-slate-200 bg-white px-1.5 text-[11px] font-medium text-slate-400">Ctrl K</kbd>
        )}
      </div>

      {open && term.length >= 2 && (
        <div
          id={listId}
          role="listbox"
          className="header-popover absolute left-0 right-0 top-full mt-1.5 z-50 max-h-[min(28rem,70vh)] overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg sm:min-w-[22rem]"
        >
          {loading && shown.length === 0 ? (
            <p className="px-3 py-3 text-xs text-slate-500">Searching…</p>
          ) : shown.length === 0 ? (
            <p className="px-3 py-3 text-xs text-slate-500">No results for “{term}”.</p>
          ) : (
            shown.map((hit, i) => {
              const heading = hit.group !== lastGroup ? (lastGroup = hit.group) : null;
              return (
                <div key={`${hit.group}-${hit.href}-${i}`}>
                  {heading && (
                    <p className="px-3 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">{heading}</p>
                  )}
                  <button
                    type="button"
                    role="option"
                    aria-selected={i === active}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(hit)}
                    className={cn(
                      "flex w-full flex-col items-start px-3 py-1.5 text-left cursor-pointer",
                      i === active ? "bg-blue-50" : "hover:bg-slate-50"
                    )}
                  >
                    <span className="text-xs font-semibold text-slate-900 truncate max-w-full">
                      <Highlight text={hit.label} query={term} />
                    </span>
                    {hit.sub && <span className="text-[12px] text-slate-500 truncate max-w-full">{hit.sub}</span>}
                  </button>
                </div>
              );
            })
          )}
          {resultsHref && shown.length > 0 && (
            <button
              type="button"
              onClick={() => openPage(resultsHref(term))}
              className="mt-1 flex w-full items-center justify-between gap-2 border-t border-slate-100 px-3 py-2.5 text-left text-xs font-semibold text-[#024AE5] hover:bg-blue-50 cursor-pointer"
            >
              <span className="truncate">See all results for “{term}”</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
