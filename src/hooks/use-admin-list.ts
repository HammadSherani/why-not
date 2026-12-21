"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { apiGet, errorMessage } from "@/lib/api-client";

/**
 * Allowed values per filter; the first one is the default and stays out of the URL.
 * `null` accepts any text and defaults to "ALL" (e.g. a category key). Define it outside the component.
 */
type FilterOptions = Record<string, readonly { value: string }[] | null>;
type FilterValues<F extends FilterOptions> = {
  [K in keyof F]: F[K] extends readonly { value: infer V }[] ? V : string;
};

const SEARCH_DELAY_MS = 350;
const defaultOf = (options: FilterOptions[string]) => options?.[0]?.value ?? "ALL";

/**
 * State for an admin table: filters, search and page live in the URL (so a view survives a refresh
 * and can be linked), and the matching page is loaded from `endpoint`. Needs a Suspense boundary.
 */
export function useAdminList<T extends { total: number; page: number; pageSize: number }, F extends FilterOptions>(
  endpoint: string,
  filterOptions: F
) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const values = Object.fromEntries(
    Object.entries(filterOptions).map(([key, options]) => {
      const value = params.get(key);
      const valid = !!value && (!options || options.some((option) => option.value === value));
      return [key, valid ? value : defaultOf(options)];
    })
  ) as FilterValues<F>;
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);
  const query = params.get("q") ?? "";

  const request = new URLSearchParams({ ...(values as Record<string, string>), page: String(page) });
  if (query) request.set("q", query);
  const url = `${endpoint}?${request}`;

  const update = useCallback(
    (changes: Record<string, string>) => {
      // Read at call time: a delayed search must not undo a filter picked in the meantime.
      const next = new URLSearchParams(window.location.search);
      next.delete("page");
      for (const [key, value] of Object.entries(changes)) {
        const fallback = key === "q" ? "" : key === "page" ? "1" : defaultOf(filterOptions[key]);
        if (value === fallback) next.delete(key);
        else next.set(key, value);
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [filterOptions, pathname, router]
  );

  // Search box: applied shortly after typing stops, and follows the URL when that changes elsewhere.
  const [search, setSearchText] = useState(query);
  const [applied, setApplied] = useState(query);
  const [seenQuery, setSeenQuery] = useState(query);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  if (seenQuery !== query) {
    setSeenQuery(query);
    if (query !== applied) {
      setApplied(query);
      setSearchText(query);
    }
  }
  useEffect(() => () => clearTimeout(timer.current), []);

  function setSearch(text: string) {
    setSearchText(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const q = text.trim().slice(0, 100);
      setApplied(q);
      update({ q });
    }, SEARCH_DELAY_MS);
  }

  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const requestId = ++latest.current;
    setIsLoading(true);
    const result = await apiGet<T>(url);
    if (requestId !== latest.current) return; // a newer request replaced this one
    setIsLoading(false);
    if (!result.success) {
      setError(errorMessage(result));
      return;
    }
    // The last row of the last page was removed, or the link points past the end.
    const lastPage = Math.max(1, Math.ceil(result.data.total / result.data.pageSize));
    if (result.data.page > lastPage) {
      update({ page: String(lastPage) });
      return;
    }
    setError(null);
    setData(result.data);
  }, [url, update]);

  useEffect(() => {
    // Fetch-on-change: data is only set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);

  const isFiltered = !!query || Object.keys(filterOptions).some((key) => values[key] !== defaultOf(filterOptions[key]));

  return {
    data,
    error,
    isLoading,
    reload,
    values,
    setFilter: <K extends keyof F & string>(key: K, value: FilterValues<F>[K]) => update({ [key]: String(value) }),
    setPage: (next: number) => update({ page: String(next) }),
    search,
    setSearch,
    isFiltered,
    /** Back to the default view. */
    reset: () => {
      clearTimeout(timer.current);
      setSearchText("");
      setApplied("");
      update({ q: "", ...Object.fromEntries(Object.entries(filterOptions).map(([key, options]) => [key, defaultOf(options)])) });
    },
  };
}
