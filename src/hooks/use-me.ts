"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiGet } from "@/lib/api-client";
import type { Me } from "@/types";

/** Loads the signed-in user from /api/me. Redirects to login if the session has ended. */
export function useMe() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const result = await apiGet<Me>("/api/me");
    if (result.success) {
      setMe(result.data);
      setError(null);
    } else if (result.code === "UNAUTHORIZED") {
      router.replace(`/auth/login?next=${encodeURIComponent(window.location.pathname)}`);
    } else {
      setError(result.error);
    }
  }, [router]);

  useEffect(() => {
    // Fetch-on-mount: state is only set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);

  return { me, setMe, error, isLoading: !me && !error, reload };
}
