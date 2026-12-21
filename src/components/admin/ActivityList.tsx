"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Avatar, StatusPill, timeAgo } from "@/components/admin/ui";
import type { AdminActivityItem } from "@/types";

/** Rows of "Name did something / detail" with a status pill and how long ago. */
export default function ActivityList({
  items,
  loading,
  showAvatars = false,
}: {
  items: AdminActivityItem[] | undefined;
  loading?: boolean;
  showAvatars?: boolean;
}) {
  // "1 hour ago" is computed against a clock that ticks each minute, not during render.
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 60_000);
    return () => clearInterval(timer);
  }, []);

  if (loading && !items) {
    return (
      <div className="space-y-6 py-2">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="space-y-2">
            <div className="h-4 w-64 max-w-full animate-pulse rounded bg-black/[0.06] dark:bg-white/10" />
            <div className="h-3 w-40 animate-pulse rounded bg-black/[0.04] dark:bg-white/[0.06]" />
          </div>
        ))}
      </div>
    );
  }

  if (!items?.length) {
    return <p className="py-8 text-center text-sm text-black/60 dark:text-white/60">No activity yet.</p>;
  }

  return (
    <ul>
      {items.map((item) => (
        <li key={item.id} className="border-b border-black/[0.12] last:border-b-0 dark:border-white/10">
          <Link href={item.href} className="group flex items-start justify-between gap-4 py-4">
            <span className="flex min-w-0 items-start gap-3">
              {showAvatars && <Avatar name={item.actor.name} url={item.actor.avatarUrl} size={34} />}
              <span className="min-w-0">
                <span className="block text-sm leading-snug">
                  <span className="font-medium">{item.actor.name}</span>{" "}
                  <span className="group-hover:text-[#ff5870]">{item.action}</span>
                </span>
                <span className="mt-1 block truncate text-[13px] text-black/60 dark:text-white/60">{item.detail}</span>
              </span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-2">
              <StatusPill tone={item.status.tone}>{item.status.label}</StatusPill>
              <span className="text-[13px] text-black/60 dark:text-white/60" title={new Date(item.at).toLocaleString()}>
                {now ? timeAgo(item.at, now) : ""}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
