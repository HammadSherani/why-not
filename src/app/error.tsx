"use client";

import Link from "next/link";
import { useEffect } from "react";
import StatusPage, { statusButton } from "@/components/layout/StatusPage";

export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusPage title="Something went wrong" text="It's not you, it's us. Please try again in a moment.">
      <Link href="/" className={statusButton.secondary}>
        Go to home
      </Link>
      <button type="button" onClick={() => retry()} className={statusButton.primary}>
        Try again
      </button>
    </StatusPage>
  );
}
