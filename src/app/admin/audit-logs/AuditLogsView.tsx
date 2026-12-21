"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { CalendarDays, Flag, Handshake, History, RotateCw, Send, UserPlus, type LucideIcon } from "lucide-react";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { AdminSearch, AdminSelect, AdminTabs, adminButton } from "@/components/admin/controls";
import {
  ListPageFallback,
  ListTable,
  ListToolbar,
  PersonCell,
  SummaryTiles,
  cell,
  tableRow,
  tileTones,
} from "@/components/admin/table";
import { AdminCard, StatusPill, WITHIN_OPTIONS, formatDateTime, timeAgo } from "@/components/admin/ui";
import { useAdminList } from "@/hooks/use-admin-list";
import { useNow } from "@/hooks/use-now";
import AdminActionsView from "./AdminActionsView";
import AuditViewSwitch from "./AuditViewSwitch";
import type { AdminActivityItem, AdminActivityPage, AdminActivityType } from "@/types";

const TABS: { value: AdminActivityType; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "USER", label: "Sign-ups" },
  { value: "PLAN", label: "Plans" },
  { value: "REQUEST", label: "Join requests" },
  { value: "MATCH", label: "Matches" },
  { value: "REPORT", label: "Reports" },
];
const FILTERS = { type: TABS, within: WITHIN_OPTIONS };

const EVENTS: Record<AdminActivityItem["type"], { label: string; icon: LucideIcon; tone: keyof typeof tileTones }> = {
  USER: { label: "Sign-up", icon: UserPlus, tone: "purple" },
  PLAN: { label: "Plan", icon: CalendarDays, tone: "coral" },
  REQUEST: { label: "Join request", icon: Send, tone: "blue" },
  MATCH: { label: "Match", icon: Handshake, tone: "green" },
  REPORT: { label: "Report", icon: Flag, tone: "coral" },
};

export default function AuditLogsPage() {
  return (
    <Suspense fallback={<ListPageFallback />}>
      <AuditLogs />
    </Suspense>
  );
}

/** Two logs: what members did, and what the admin did (?view=admin). */
function AuditLogs() {
  return useSearchParams().get("view") === "admin" ? <AdminActionsView /> : <MemberActivity />;
}

function MemberActivity() {
  const list = useAdminList<AdminActivityPage, typeof FILTERS>("/api/admin/activity", FILTERS);
  const { data, values } = list;
  const now = useNow();

  return (
    <>
      <AdminPageHeader
        title="Audit Logs"
        description="What happened on WhyNot?, newest first: sign-ups, plans, requests, matches and reports."
        actions={
          <button type="button" onClick={() => void list.reload()} disabled={list.isLoading} className={adminButton.secondary}>
            <RotateCw size={14} className={list.isLoading ? "animate-spin" : ""} /> Refresh
          </button>
        }
      />

      <AuditViewSwitch current="members" />

      <SummaryTiles
        tiles={[
          { label: "Sign-ups", icon: UserPlus, tone: "purple", value: data?.counts.USER },
          { label: "Plans created", icon: CalendarDays, tone: "coral", value: data?.counts.PLAN },
          { label: "Join requests", icon: Send, tone: "blue", value: data?.counts.REQUEST },
          { label: "Matches", icon: Handshake, tone: "green", value: data?.counts.MATCH },
        ]}
      />

      <AdminCard className="mt-5 overflow-hidden">
        <div className="px-4 pt-3 sm:px-5">
          <AdminTabs
            label="Filter events"
            tabs={TABS.map((tab) => ({ ...tab, count: data?.counts[tab.value] }))}
            value={values.type}
            onChange={(value) => list.setFilter("type", value)}
          />
        </div>
        <ListToolbar
          search={<AdminSearch value={list.search} onChange={list.setSearch} placeholder="Search by member or plan" />}
          onReset={list.isFiltered ? list.reset : undefined}
        >
          <AdminSelect
            label="When"
            icon={CalendarDays}
            value={values.within}
            options={WITHIN_OPTIONS}
            onChange={(value) => list.setFilter("within", value)}
          />
        </ListToolbar>

        <ListTable
          list={list}
          minWidth="min-w-[820px]"
          columns={[
            { label: "Event" },
            { label: "Member" },
            { label: "Details" },
            { label: "Status" },
            { label: "Time", className: "text-right" },
          ]}
          empty={{
            icon: History,
            title: "No activity yet",
            description: "Events appear here as members use the app.",
            filteredTitle: "No events match these filters",
          }}
        >
          {data?.items.map((item) => {
            const { label, icon: Icon, tone } = EVENTS[item.type];
            return (
              <tr key={item.id} className={tableRow}>
                <td className={`whitespace-nowrap ${cell}`}>
                  <span className="flex items-center gap-2.5">
                    <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${tileTones[tone]}`}>
                      <Icon size={15} strokeWidth={1.9} />
                    </span>
                    <span className="font-medium">{label}</span>
                  </span>
                </td>
                <td className={cell}>
                  <PersonCell person={item.actor} />
                </td>
                <td className={`max-w-[340px] ${cell}`}>
                  <Link href={item.href} className="group block">
                    <span className="block truncate font-medium first-letter:uppercase group-hover:text-[#ff5870]">{item.action}</span>
                    <span className="mt-0.5 block truncate text-xs text-black/60 dark:text-white/60">{item.detail}</span>
                  </Link>
                </td>
                <td className={cell}>
                  <StatusPill tone={item.status.tone}>{item.status.label}</StatusPill>
                </td>
                <td className={`whitespace-nowrap text-right ${cell}`}>
                  <span className="block">{now ? timeAgo(item.at, now) : ""}</span>
                  <span className="mt-0.5 block text-xs text-black/60 dark:text-white/60">{formatDateTime(item.at)}</span>
                </td>
              </tr>
            );
          })}
        </ListTable>
      </AdminCard>
    </>
  );
}
