"use client";

import { useCallback, useEffect, useState } from "react";
import { useDebounce } from "@/hooks/use-debounce";
import { apiGet, errorMessage } from "@/lib/api-client";
import { usernameError } from "@/lib/username";

export type UsernameStatus =
  | { state: "idle" }
  | { state: "invalid"; message: string }
  | { state: "checking" }
  | { state: "available" }
  | { state: "taken" }
  | { state: "error"; message: string };

type Answer = { username: string; available: boolean } | { username: string; error: string };

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * Live "is this username free?" while typing: format rules apply instantly, the server is
 * asked once typing pauses. Answers for an older value are ignored.
 * `current` is the user's saved username, which always counts as theirs.
 */
export function useUsernameCheck(username: string, current: string | null) {
  const value = username.trim();
  const debounced = useDebounce(value, 400);
  const [answer, setAnswer] = useState<Answer | null>(null);

  useEffect(() => {
    if (!debounced || usernameError(debounced) || (current && same(debounced, current))) return;
    let cancelled = false;
    void apiGet<{ available: boolean }>(`/api/me/username?username=${encodeURIComponent(debounced)}`).then((result) => {
      if (cancelled) return;
      setAnswer(
        result.success
          ? { username: debounced, available: result.data.available }
          : { username: debounced, error: errorMessage(result) }
      );
    });
    return () => {
      cancelled = true;
    };
  }, [debounced, current]);

  /** For a 409 on save: someone took the name between the check and the submit. */
  const markTaken = useCallback((name: string) => setAnswer({ username: name.trim(), available: false }), []);

  let status: UsernameStatus;
  const formatError = value ? usernameError(value) : null;
  if (!value) status = { state: "idle" };
  else if (formatError) status = { state: "invalid", message: formatError };
  else if (current && same(value, current)) status = { state: "available" };
  else if (answer && answer.username === value) {
    status = "error" in answer ? { state: "error", message: answer.error } : { state: answer.available ? "available" : "taken" };
  } else status = { state: "checking" };

  return { status, markTaken };
}
