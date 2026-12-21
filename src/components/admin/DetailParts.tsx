"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, TriangleAlert } from "lucide-react";
import { AdminEmpty, KycPill, adminButton } from "@/components/admin/controls";
import { AdminCard, Avatar, StatusPill } from "@/components/admin/ui";
import type { AdminPerson } from "@/types";

/** Small pieces shared by the report and chat pages. */

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-black/60 hover:text-black dark:text-white/60 dark:hover:text-white"
    >
      <ArrowLeft size={15} /> {children}
    </Link>
  );
}

export function DetailError({ title, description, onRetry }: { title: string; description: string; onRetry?: () => void }) {
  return (
    <AdminCard>
      <AdminEmpty
        icon={<TriangleAlert size={22} />}
        title={title}
        description={description}
        action={
          onRetry && (
            <button type="button" onClick={onRetry} className={adminButton.secondary}>
              Try again
            </button>
          )
        }
      />
    </AdminCard>
  );
}

export function DetailSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true">
      <div className="h-40 animate-pulse rounded-2xl bg-black/[0.05] dark:bg-white/[0.06]" />
      <div className="h-72 animate-pulse rounded-2xl bg-black/[0.05] dark:bg-white/[0.06]" />
    </div>
  );
}

/** One person: account state at a glance and a link to their admin page. */
export function PersonCard({ label, person, children }: { label: string; person: AdminPerson; children?: ReactNode }) {
  return (
    <AdminCard className="p-5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-black/60 dark:text-white/60">{label}</p>
      <div className="mt-3 flex min-w-0 items-center gap-3">
        <Avatar name={person.name} url={person.avatarUrl} size={42} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{person.name}</p>
          <p className="truncate text-xs text-black/60 dark:text-white/60">{person.email}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {person.deletedAt ? (
          <StatusPill tone="gray">Deleted</StatusPill>
        ) : person.suspendedAt ? (
          <StatusPill tone="red">Suspended</StatusPill>
        ) : (
          <StatusPill tone="green">Active</StatusPill>
        )}
        {!person.deletedAt && <KycPill status={person.verificationStatus} />}
      </div>
      {children}
      {person.href && (
        <Link href={person.href} className={`mt-4 w-full ${adminButton.secondary}`}>
          View profile
        </Link>
      )}
    </AdminCard>
  );
}
