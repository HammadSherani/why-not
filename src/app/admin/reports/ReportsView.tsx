"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense } from "react";
import { CalendarDays, Eye, Flag, ListFilter, ShieldAlert, TriangleAlert, UserX } from "lucide-react";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { AdminSearch, AdminSelect, AdminTabs, iconButton } from "@/components/admin/controls";
import { ListPageFallback, ListTable, ListToolbar, PersonCell, SummaryTiles, cell, tableRow } from "@/components/admin/table";
import { AdminCard, StatusPill, WITHIN_OPTIONS, formatDateTime } from "@/components/admin/ui";
import { useAdminList } from "@/hooks/use-admin-list";
import { REPORT_REASON_LABELS, REPORT_STATUS } from "@/lib/reports";
import type { AdminReportStatus, AdminReportsPage, ReportReason } from "@/types";

const TABS: { value: AdminReportStatus; label: string }[] = [
  { value: "OPEN", label: "Open" },
  { value: "WARNED", label: "Warned" },
  { value: "ACTIONED", label: "Suspended" },
  { value: "REVIEWED", label: "Reviewed" },
  { value: "DISMISSED", label: "Dismissed" },
  { value: "ALL", label: "All" },
];
const REASONS: { value: ReportReason | "ALL"; label: string }[] = [
  { value: "ALL", label: "All" },
  ...Object.entries(REPORT_REASON_LABELS).map(([value, label]) => ({ value: value as ReportReason, label })),
];
const FILTERS = { status: TABS, reason: REASONS, within: WITHIN_OPTIONS };

export default function ReportsView() {
  return (
    <>
      <AdminPageHeader title="Reports & Safety" description="What members report about each other. Open a report to see the chat and decide." />
      <Suspense fallback={<ListPageFallback />}>
        <ReportsTable />
      </Suspense>
    </>
  );
}

function ReportsTable() {
  const router = useRouter();
  const list = useAdminList<AdminReportsPage, typeof FILTERS>("/api/admin/reports", FILTERS);
  const { data, values } = list;

  return (
    <>
      <SummaryTiles
        tiles={[
          { label: "Waiting for review", icon: Flag, tone: "coral", value: data?.counts.OPEN },
          { label: "Warned", icon: TriangleAlert, tone: "purple", value: data?.counts.WARNED },
          { label: "Suspended", icon: UserX, tone: "blue", value: data?.counts.ACTIONED },
          { label: "All reports", icon: ShieldAlert, tone: "gray", value: data?.counts.ALL },
        ]}
      />

      <AdminCard className="mt-5 overflow-hidden">
        <div className="px-4 pt-3 sm:px-5">
          <AdminTabs
            label="Filter reports"
            tabs={TABS.map((tab) => ({ ...tab, count: data?.counts[tab.value] }))}
            value={values.status}
            onChange={(value) => list.setFilter("status", value)}
          />
        </div>
        <ListToolbar
          search={<AdminSearch value={list.search} onChange={list.setSearch} placeholder="Search by name, email or username" />}
          onReset={list.isFiltered ? list.reset : undefined}
        >
          <AdminSelect label="Reason" icon={ListFilter} value={values.reason} options={REASONS} onChange={(value) => list.setFilter("reason", value)} />
          <AdminSelect
            label="Reported"
            icon={CalendarDays}
            value={values.within}
            options={WITHIN_OPTIONS}
            onChange={(value) => list.setFilter("within", value)}
          />
        </ListToolbar>

        <ListTable
          list={list}
          minWidth="min-w-[900px]"
          columns={[
            { label: "Reported user" },
            { label: "Reason" },
            { label: "Reported by" },
            { label: "Total", className: "text-right" },
            { label: "Status" },
            { label: "Date" },
            { label: "Actions", className: "text-right" },
          ]}
          empty={{
            icon: Flag,
            title: "No open reports",
            description: "You're all caught up. New reports show up here.",
            filteredTitle: "No reports match these filters",
          }}
        >
          {data?.reports.map((report) => (
            <tr key={report.id} onClick={() => router.push(`/admin/reports/${report.id}`)} className={`cursor-pointer ${tableRow}`}>
              <td className={cell}>
                <PersonCell person={{ ...report.reportedUser, href: null }} detail={report.reportedUser.email} />
              </td>
              <td className={`max-w-[240px] ${cell}`}>
                <Link
                  href={`/admin/reports/${report.id}`}
                  onClick={(event) => event.stopPropagation()}
                  className="block truncate font-medium hover:text-[#ff5870]"
                >
                  {REPORT_REASON_LABELS[report.reason]}
                </Link>
                {report.details && <p className="truncate text-xs text-black/60 dark:text-white/60">{report.details}</p>}
              </td>
              <td className={cell}>
                <PersonCell person={{ ...report.reporter, href: null }} />
              </td>
              <td
                className={`text-right tabular-nums ${cell} ${report.reportsAgainstUser > 1 ? "font-semibold text-[#e5364f]" : ""}`}
                title="Reports against this user"
              >
                {report.reportsAgainstUser}
              </td>
              <td className={cell}>
                <StatusPill tone={REPORT_STATUS[report.status].tone}>{REPORT_STATUS[report.status].label}</StatusPill>
              </td>
              <td className={`whitespace-nowrap text-black/60 dark:text-white/60 ${cell}`}>{formatDateTime(report.createdAt)}</td>
              <td className={cell}>
                <div className="flex justify-end" onClick={(event) => event.stopPropagation()}>
                  <Link
                    href={`/admin/reports/${report.id}`}
                    aria-label={`Review report about ${report.reportedUser.name}`}
                    title="Review"
                    className={iconButton}
                  >
                    <Eye size={17} strokeWidth={1.8} />
                  </Link>
                </div>
              </td>
            </tr>
          ))}
        </ListTable>
      </AdminCard>
    </>
  );
}
