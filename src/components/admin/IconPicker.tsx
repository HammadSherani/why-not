"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { iconNames } from "lucide-react/dynamic";
import { iconFor } from "@/lib/icon-for";
import { ICON_NAMES, isIconName } from "@/lib/icons";

const RESULT_LIMIT = 48;

/** "chess-knight" / "MoonStar" -> "Chess knight" / "Moon star" */
const readable = (name: string) =>
  name
    .replace(/([a-z])([A-Z0-9])/g, "$1 $2")
    .replace(/-/g, " ")
    .toLowerCase()
    .replace(/^./, (char) => char.toUpperCase());

/**
 * Icon chooser for categories and interests: the popular set by default, and a search over
 * every Lucide icon (1,600+) for anything else.
 */
export default function IconPicker({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase().replace(/\s+/g, "-");

  const results = useMemo(() => {
    if (!needle) return null;
    const popular = ICON_NAMES.filter((name) => name.toLowerCase().includes(needle.replace(/-/g, "")));
    const all = iconNames.filter((name) => name.includes(needle));
    // Exact and prefix matches first, so "car" shows the car before "credit-card".
    all.sort((a, b) => Number(b === needle) - Number(a === needle) || Number(b.startsWith(needle)) - Number(a.startsWith(needle)) || a.length - b.length);
    return { names: [...popular, ...all], total: popular.length + all.length };
  }, [needle]);

  const shown = results ? results.names.slice(0, RESULT_LIMIT) : ICON_NAMES;
  // A searched icon that isn't in the popular set stays visible (first) after clearing the search.
  const list: string[] = !results && !isIconName(value) ? [value, ...shown] : shown;

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] font-medium">Icon</p>
        <p className="truncate text-xs text-black/60 dark:text-white/60">Selected: {readable(value)}</p>
      </div>

      <label className="mt-2 flex h-9 items-center gap-2 rounded-lg border border-black/15 px-3 text-black/60 focus-within:border-[#ff5870] dark:border-white/15 dark:text-white/60">
        <Search size={15} />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search 1,600+ icons, e.g. chess, guitar, book"
          aria-label="Search icons"
          className="w-full bg-transparent text-[13px] text-black outline-none placeholder:text-black/60 dark:text-white dark:placeholder:text-white/60 [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button type="button" aria-label="Clear search" onClick={() => setQuery("")} className="hover:text-black dark:hover:text-white">
            <X size={14} />
          </button>
        )}
      </label>

      <p className="mt-2 text-[11px] font-semibold uppercase tracking-wide text-black/60 dark:text-white/60">
        {results ? `${results.total} result${results.total === 1 ? "" : "s"}` : "Popular"}
      </p>

      {list.length === 0 ? (
        <p className="mt-2 rounded-lg bg-black/[0.03] px-3 py-6 text-center text-[13px] text-black/60 dark:bg-white/[0.04] dark:text-white/60">
          No icons match “{query.trim()}”. Try a simpler word.
        </p>
      ) : (
        <div className="thin-scrollbar mt-2 grid max-h-60 grid-cols-6 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-8">
          {list.map((name) => {
            const Icon = iconFor(name);
            const selected = value === name;
            return (
              <button
                key={name}
                type="button"
                title={readable(name)}
                aria-label={readable(name)}
                aria-pressed={selected}
                onClick={() => onChange(name)}
                className={`flex aspect-square items-center justify-center rounded-lg border transition-colors ${
                  selected
                    ? "border-[#ff5870] bg-[#ff5870] text-white"
                    : "border-black/10 text-black/60 hover:border-black/30 hover:text-black dark:border-white/15 dark:text-white/60 dark:hover:border-white/40 dark:hover:text-white"
                }`}
              >
                <Icon size={17} />
              </button>
            );
          })}
        </div>
      )}
      {results && results.total > RESULT_LIMIT && (
        <p className="mt-1.5 text-[11px] text-black/60 dark:text-white/60">
          Showing the first {RESULT_LIMIT}. Type more of the name to narrow it down.
        </p>
      )}
    </div>
  );
}
