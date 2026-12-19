"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { clearMeCache } from "@/hooks/use-me";
import { apiPost } from "@/lib/api-client";

/** Signs out of the deactivated account (or just goes back to sign-in). */
export default function SignOutButton({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        if (signedIn) await apiPost("/api/auth/logout");
        clearMeCache();
        router.replace("/auth/login");
        router.refresh();
      }}
      className="mt-6 w-full rounded-full bg-gradient-to-r from-[#ff5870] to-[#ff7651] py-3 text-sm font-semibold text-white disabled:opacity-60"
    >
      {busy ? "Signing out..." : signedIn ? "Sign out" : "Back to sign in"}
    </button>
  );
}
