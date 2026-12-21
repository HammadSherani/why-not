import type { Metadata } from "next";
import StatusPage, { statusButton } from "@/components/layout/StatusPage";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <StatusPage code="404" title="This page doesn't exist" text="The link may be old, or the plan or person is no longer available.">
      <Link href="/" className={statusButton.secondary}>
        Go to home
      </Link>
      <Link href="/discover" className={statusButton.primary}>
        Explore plans
      </Link>
    </StatusPage>
  );
}
