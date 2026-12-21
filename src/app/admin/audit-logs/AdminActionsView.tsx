"use client";

import Link from "next/link";
import { CalendarDays, ClipboardList, RotateCw } from "lucide-react";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { AdminSearch, AdminSelect, AdminTabs, adminButton } from "@/components/admin/controls";
import { ListTable, ListToolbar, cell, tableRow } from "@/components/admin/table";
import { AdminCard, StatusPill, WITHIN_OPTIONS, formatDateTime, timeAgo } from "@/components/admin/ui";
import { useAdminList } from "@/hooks/use-admin-list";
import { useNow } from "@/hooks/use-now";
import { ADMIN_ACTIONS, type AdminActionKey } from "@/lib/admin-actions";
import type { AdminActionsPage } from "@/types";
import AuditViewSwitch from "./AuditViewSwitch";

const GROUPS = [
  { value: "ALL", label: "All" },
  { value: "USERS", label: "Users" },
  { value: "PLANS", label: "Plans" },
  { value: "SAFETY", label: "Safety" },
  { value: "CONTENT", label: "Content" },
] as const;
const FILTERS = { group: GROUPS, within: WITHIN_OPTIONS };

/** What the admin did, to whom, when and why. */
export default function AdminActionsView() {
  const list = useAdminList<AdminActionsPage, typeof FILTERS>("/api/admin/actions", FILTERS);
  const { data, values } = list;
  const now = useNow();

  return (
    <>
      <AdminPageHeader
        title="Audit Logs"
        description="Every decision made in this admin panel, newest first. Entries can't be edited or deleted."
        actions={
          <button type="button" onClick={() => void list.reload()} disabled={list.isLoading} className={adminButton.secondary}>
            <RotateCw size={14} className={list.isLoading ? "animate-spin" : ""} /> Refresh
          </button>
        }
      />
      <AuditViewSwitch current="admin" />

      <AdminCard className="mt-5 overflow-hidden">
        <div className="px-4 pt-3 sm:px-5">
          <AdminTabs
            label="Filter actions"
            tabs={GROUPS.map((tab) => ({ ...tab, count: data?.counts[tab.value] }))}
            value={values.group}
            onChange={(value) => list.setFilter("group", value)}
          />
        </div>
        <ListToolbar
          search={<AdminSearch value={list.search} onChange={list.setSearch} placeholder="Search by name, plan or reason" />}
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
            { label: "Action" },
            { label: "Target" },
            { label: "Reason" },
            { label: "Done by" },
            { label: "Time", className: "text-right" },
          ]}
          empty={{
            icon: ClipboardList,
            title: "No admin actions yet",
            description: "Approvals, deactivations, cancelled plans and other decisions are recorded here from now on.",
            filteredTitle: "No actions match these filters",
          }}
        >
          {data?.items.map((item) => {
            const action = ADMIN_ACTIONS[item.action as AdminActionKey];
            return (
              <tr key={item.id} className={tableRow}>
                <td className={`whitespace-nowrap ${cell}`}>
                  <StatusPill tone={action?.tone ?? "gray"}>{action?.label ?? item.action}</StatusPill>
                </td>
                <td className={`max-w-[220px] ${cell}`}>
                  {item.href ? (
                    <Link href={item.href} className="block truncate font-medium hover:text-[#ff5870]">
                      {item.target}
                    </Link>
                  ) : (
                    <span className="block truncate font-medium">{item.target}</span>
                  )}
                </td>
                <td className={`max-w-[320px] ${cell}`}>
                  <span className="line-clamp-2 break-words text-black/70 dark:text-white/70" title={item.note ?? undefined}>
                    {item.note ?? "–"}
                  </span>
                </td>
                <td className={`whitespace-nowrap ${cell}`}>{item.admin}</td>
                <td className={`whitespace-nowrap text-right ${cell}`}>
                  <span className="block">{now ? timeAgo(item.createdAt, now) : ""}</span>
                  <span className="mt-0.5 block text-xs text-black/60 dark:text-white/60">{formatDateTime(item.createdAt)}</span>
                </td>
              </tr>
            );
          })}
        </ListTable>
      </AdminCard>
    </>
  );
}
