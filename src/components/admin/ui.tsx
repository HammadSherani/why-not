import Image from "next/image";
import type { ReactNode } from "react";
import type { AdminActivityTone, AdminWithin } from "@/types";

/** Shared look for the admin panel: cards, status pills and avatars. */

export const ADMIN_GRADIENT = "bg-gradient-to-br from-[#ff6b7f] to-[#ff7a59]";

export function AdminCard({ className = "", children }: { className?: string; children: ReactNode }) {
  return (
    <section
      className={`rounded-2xl border border-black/[0.07] bg-white shadow-[0_1px_3px_rgba(17,17,26,0.05)] dark:border-white/10 dark:bg-[#141414] dark:shadow-none ${className}`}
    >
      {children}
    </section>
  );
}

const pillTones: Record<AdminActivityTone, string> = {
  green: "bg-[#e9f9ef] text-[#22a559] dark:bg-[#22a559]/15 dark:text-[#4ade80]",
  coral: "bg-[#fff0ed] text-[#f2643f] dark:bg-[#ff7a59]/15 dark:text-[#ff9a7f]",
  blue: "bg-[#eaf2ff] text-[#2f6fed] dark:bg-[#2f6fed]/20 dark:text-[#8db4ff]",
  red: "bg-[#ffecef] text-[#e5364f] dark:bg-[#ff5870]/15 dark:text-[#ff7d91]",
  gray: "bg-black/[0.05] text-black/55 dark:bg-white/10 dark:text-white/60",
  purple: "bg-[#f1edff] text-[#6a4cf0] dark:bg-[#6a5cff]/20 dark:text-[#b3a8ff]",
};

/** Small rounded status label with a leading dot, e.g. "• Live". */
export function StatusPill({ tone, children }: { tone: AdminActivityTone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${pillTones[tone]}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {children}
    </span>
  );
}

export function Avatar({ name, url, size = 40 }: { name: string; url: string | null; size?: number }) {
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full ${ADMIN_GRADIENT} font-semibold text-white`}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {url ? <Image src={url} alt="" fill sizes={`${size}px`} className="object-cover" /> : name.charAt(0).toUpperCase()}
    </span>
  );
}

/** Choices for "in the last N days" filters. */
export const WITHIN_OPTIONS: { value: AdminWithin; label: string }[] = [
  { value: "ANY", label: "Any time" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];

/** "Dec 20, 2026, 10:00 PM" */
export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

/** "just now", "5 minutes ago", "1 hour ago", "3 days ago" */
export function timeAgo(iso: string, now: number) {
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "just now";
  const plural = (value: number, unit: string) => `${value} ${unit}${value === 1 ? "" : "s"} ago`;
  if (minutes < 60) return plural(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (hours < 24) return plural(hours, "hour");
  const days = Math.round(hours / 24);
  if (days < 30) return plural(days, "day");
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
