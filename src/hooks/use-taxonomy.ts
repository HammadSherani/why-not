"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { apiGet } from "@/lib/api-client";
import { iconFor } from "@/lib/icon-for";
import type { TaxonomyOption } from "@/lib/taxonomy";

type Kind = "categories";

// One request per list per tab; every component using the list shares it.
const cache: Partial<Record<Kind, TaxonomyOption[]>> = {};
const inflight: Partial<Record<Kind, Promise<TaxonomyOption[]>>> = {};

function load(kind: Kind) {
  inflight[kind] ??= apiGet<TaxonomyOption[]>(`/api/${kind}`).then((result) => {
    inflight[kind] = undefined;
    if (!result.success) throw new Error(result.error);
    cache[kind] = result.data;
    return result.data;
  });
  return inflight[kind];
}

/** Call after the admin changes a list, so the next read fetches it again. */
export function clearTaxonomyCache(kind: Kind) {
  cache[kind] = undefined;
}

/** "BOARD_GAMES" -> "Board games": a readable label while the list loads or for a removed item. */
const fallbackLabel = (key: string) => key.charAt(0) + key.slice(1).toLowerCase().replace(/_/g, " ");

/**
 * The admin-managed categories. `options` are the ones users may pick (active);
 * `find` also resolves inactive ones, so older plans keep their label and icon.
 */
export function useTaxonomy(kind: Kind) {
  const [items, setItems] = useState<TaxonomyOption[] | null>(() => cache[kind] ?? null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setItems(await load(kind));
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load the list");
    }
  }, [kind]);

  useEffect(() => {
    if (cache[kind]) return;
    // Fetch-on-mount: state is only set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [kind, reload]);

  return useMemo(() => {
    const all = items ?? [];
    const byKey = new Map(all.map((item) => [item.key, item]));
    const byName = new Map(all.map((item) => [item.name.toLowerCase(), item]));
    return {
      isLoading: items === null && !error,
      error,
      reload,
      /** Every item, hidden ones included. */
      all,
      /** Active items, in the admin's order. */
      options: all.filter((item) => item.active),
      /** Look up by key (categories) or name (interests). */
      find: (keyOrName: string) => byKey.get(keyOrName) ?? byName.get(keyOrName.toLowerCase()) ?? null,
      label: (keyOrName: string) =>
        (byKey.get(keyOrName) ?? byName.get(keyOrName.toLowerCase()))?.name ??
        (kind === "categories" ? fallbackLabel(keyOrName) : keyOrName),
      icon: (keyOrName: string): LucideIcon =>
        iconFor((byKey.get(keyOrName) ?? byName.get(keyOrName.toLowerCase()))?.icon),
    };
  }, [items, error, reload, kind]);
}

export const useCategories = () => useTaxonomy("categories");
