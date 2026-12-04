"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { globalSearch, type SearchHit } from "@/actions/search";
import { useProgressRouter } from "@/lib/progress";
import { Highlight } from "@/components/common/Highlight";
import { cn } from "@/lib/utils";

/** Header search for every portal: live results grouped by type, keyboard friendly (Ctrl+K or /). */
export function HeaderSearch({ placeholder = "Search…", className }: { placeholder?: string; className?: string }) {
  const router = useProgressRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searched, setSearched] = useState(""); // query the current hits belong to
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const term = q.trim();
  const loading = term.length >= 2 && searched !== term;

  // Debounced lookup; a stale answer is dropped if the text changed meanwhile.
  useEffect(() => {
    if (term.length < 2) return;
    let stale = false;
    const t = setTimeout(async () => {
      const res = await globalSearch(term).catch(() => []);
      if (stale) return;
      setHits(res);
      setSearched(term);
      setActive(0);
    }, 250);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [term]);

  // Ctrl/Cmd+K or "/" focuses the box; a click outside closes the list.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName) || (e.target as HTMLElement)?.isContentEditable;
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
  }, []);

  const shown = term.length >= 2 && searched === term ? hits : [];
  const go = (hit: SearchHit | undefined) => {
    if (!hit) return;
    setOpen(false);
    inputRef.current?.blur();
    router.push(hit.href);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, shown.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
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
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-expanded={open && term.length >= 2}
        aria-controls="header-search-results"
        aria-autocomplete="list"
        aria-label="Search"
        placeholder={placeholder}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-8 pr-16 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#024AE5] focus:border-[#024AE5] [&::-webkit-search-cancel-button]:hidden"
      />
      <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
        {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />}
        {q ? (
          <button type="button" aria-label="Clear search" onClick={() => { setQ(""); inputRef.current?.focus(); }} className="rounded p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <kbd className="hidden sm:inline-block rounded border border-slate-200 bg-white px-1.5 text-[11px] font-medium text-slate-400">Ctrl K</kbd>
        )}
      </div>

      {open && term.length >= 2 && (
        <div
          id="header-search-results"
          role="listbox"
          className="absolute left-0 right-0 top-full mt-1.5 z-50 max-h-[min(28rem,70vh)] overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg sm:min-w-[22rem]"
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
        </div>
      )}
    </div>
  );
}
