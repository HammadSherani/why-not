"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiGet } from "@/lib/api-client";
import type { Me } from "@/types";

// The last loaded user, kept for the life of the tab so moving between pages (e.g. the
// profile-setup steps) shows the form at once instead of a blank screen. Every mount still
// refetches in the background (stale-while-revalidate).
let cachedMe: Me | null = null;

/** Call when the signed-in user changes (logout, login), so nobody sees the previous user's data. */
export function clearMeCache() {
  cachedMe = null;
}

/** Loads the signed-in user from /api/me. Redirects to login if the session has ended. */
export function useMe() {
  const router = useRouter();
  const [me, setMeState] = useState<Me | null>(() => cachedMe);
  const [error, setError] = useState<string | null>(null);

  /** Updates this page and the cache, e.g. with the user a PATCH returned. */
  const setMe = useCallback((next: Me) => {
    cachedMe = next;
    setMeState(next);
  }, []);

  const reload = useCallback(async () => {
    const result = await apiGet<Me>("/api/me");
    if (result.success) {
      setMe(result.data);
      setError(null);
    } else if (result.code === "UNAUTHORIZED") {
      clearMeCache();
      router.replace(`/auth/login?next=${encodeURIComponent(window.location.pathname)}`);
    } else {
      setError(result.error);
    }
  }, [router, setMe]);

  useEffect(() => {
    // Fetch-on-mount: state is only set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);

  return { me, setMe, error, isLoading: !me && !error, reload };
}
