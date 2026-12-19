"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import ActivityList from "@/components/admin/ActivityList";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { AdminCard } from "@/components/admin/ui";
import { apiGet, errorMessage } from "@/lib/api-client";
import type { AdminActivityItem } from "@/types";

const types = [
  { label: "All", value: null },
  { label: "Plans", value: "PLAN" },
  { label: "Sign-ups", value: "USER" },
  { label: "Join requests", value: "REQUEST" },
  { label: "Matches", value: "MATCH" },
  { label: "Reports", value: "REPORT" },
] as const;

export default function AuditLogsPage() {
  const [items, setItems] = useState<AdminActivityItem[] | null>(null);
  const [type, setType] = useState<AdminActivityItem["type"] | null>(null);

  useEffect(() => {
    apiGet<AdminActivityItem[]>("/api/admin/activity?limit=100").then((result) => {
      if (result.success) setItems(result.data);
      else {
        setItems([]);
        toast.error(errorMessage(result));
      }
    });
  }, []);

  const shown = items && type ? items.filter((item) => item.type === type) : items;

  return (
    <>
      <AdminPageHeader title="Audit Logs" description="The latest 100 events across WhyNot?, newest first." />
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Event type">
        {types.map((option) => (
          <button
            key={option.label}
            type="button"
            aria-pressed={type === option.value}
            onClick={() => setType(option.value)}
            className={`h-10 rounded-full border px-4 text-sm transition-colors ${
              type === option.value
                ? "border-[#ff5870] bg-[#ff5870] text-white"
                : "border-black/15 hover:border-black/40 dark:border-white/20 dark:hover:border-white/50"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
      <AdminCard className="px-6 py-2">
        <ActivityList items={shown ?? undefined} loading={items === null} showAvatars />
      </AdminCard>
    </>
  );
}
