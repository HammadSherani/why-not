"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { BadgeCheck, CalendarDays, Flag, HeartHandshake, UserRound, UserX } from "lucide-react";
import { apiGet, errorMessage } from "@/lib/api-client";
import type { AdminStats } from "@/types";

export default function AdminOverviewPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);

  useEffect(() => {
    apiGet<AdminStats>("/api/admin/stats").then((result) => {
      if (result.success) setStats(result.data);
      else toast.error(errorMessage(result));
    });
  }, []);

  const cards = [
    { label: "Open reports", value: stats?.openReports, icon: Flag, href: "/admin/reports", urgent: true },
    { label: "Selfies to review", value: stats?.pendingVerifications, icon: BadgeCheck, href: "/admin/verifications", urgent: true },
    { label: "Users", value: stats?.users, icon: UserRound, href: "/admin/users" },
    { label: "Suspended", value: stats?.suspended, icon: UserX, href: "/admin/users" },
    { label: "Upcoming plans", value: stats?.activePlans, icon: CalendarDays },
    { label: "Matches", value: stats?.matches, icon: HeartHandshake },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map(({ label, value, icon: Icon, href, urgent }) => {
        const content = (
          <>
            <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-[#ff5870]/10 text-[#ff5870]">
              <Icon size={20} />
            </span>
            <div>
              <p className="text-2xl font-semibold leading-tight">{value ?? "–"}</p>
              <p className="text-sm text-black/60 dark:text-white/60">{label}</p>
            </div>
            {urgent && !!value && <span className="ml-auto size-2.5 rounded-full bg-[#ff5870]" aria-label="Needs attention" />}
          </>
        );
        const className =
          "flex items-center gap-4 rounded-xl border border-black/10 bg-white p-5 dark:border-white/10 dark:bg-[#111]";
        return href ? (
          <Link key={label} href={href} className={`${className} transition-colors hover:border-[#ff5870]/50`}>
            {content}
          </Link>
        ) : (
          <div key={label} className={className}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
