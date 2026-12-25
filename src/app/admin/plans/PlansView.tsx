"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import { ArrowDownUp, CalendarDays, CalendarX2, Eye, Handshake, LayoutGrid, Radio, XCircle } from "lucide-react";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import CancelPlanModal from "@/components/admin/CancelPlanModal";
import PlanThumb from "@/components/admin/PlanThumb";
import { AdminSearch, AdminSelect, AdminTabs, iconButton } from "@/components/admin/controls";
import { ListPageFallback, ListTable, ListToolbar, PersonCell, SummaryTiles, cell, tableRow } from "@/components/admin/table";
import { AdminCard, StatusPill } from "@/components/admin/ui";
import { useAdminList } from "@/hooks/use-admin-list";
import { useCategories } from "@/hooks/use-taxonomy";
import type { AdminPlanRow, AdminPlanSort, AdminPlanStatus, AdminPlansPage } from "@/types";

const stickyActions = "sticky right-0 z-[1] shadow-[-10px_0_10px_-10px_rgba(0,0,0,0.15)]";
/** "Mon, Jan 11, 2027" */
const planDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
/** "9:00 AM" */
const planTime = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

const TABS: { value: AdminPlanStatus; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "LIVE", label: "Live" },
  { value: "MATCHED", label: "Matched" },
  { value: "ENDED", label: "Ended" },
  { value: "CANCELLED", label: "Cancelled" },
];
const SORTS: { value: AdminPlanSort; label: string }[] = [
  { value: "NEWEST", label: "Newest first" },
  { value: "OLDEST", label: "Oldest first" },
  { value: "DATE_ASC", label: "Plan date, earliest" },
  { value: "DATE_DESC", label: "Plan date, latest" },
];
const FILTERS = { status: TABS, sort: SORTS, category: null };

export default function AdminPlansPage() {
  return (
    <>
      <AdminPageHeader title="Plans" description="Every plan members have posted. Open a plan to see its requests and match." />
      <Suspense fallback={<ListPageFallback />}>
        <PlansTable />
      </Suspense>
    </>
  );
}

function PlansTable() {
  const router = useRouter();
  const categories = useCategories();
  const list = useAdminList<AdminPlansPage, typeof FILTERS>("/api/admin/plans", FILTERS);
  const { data, values } = list;
  const [cancelling, setCancelling] = useState<AdminPlanRow | null>(null);

  const categoryOptions = [
    { value: "ALL", label: "All" },
    ...categories.all.map((category) => ({ value: category.key, label: category.name })),
  ];
  // A key from the URL that isn't in the list (still loading, or deleted) keeps a readable label.
  if (!categoryOptions.some((option) => option.value === values.category)) {
    categoryOptions.push({ value: values.category, label: categories.label(values.category) });
  }

  return (
    <>
      <SummaryTiles
        tiles={[
          { label: "Total plans", icon: CalendarDays, tone: "coral", value: data?.counts.ALL },
          { label: "Live now", icon: Radio, tone: "green", value: data?.counts.LIVE },
          { label: "Matched", icon: Handshake, tone: "blue", value: data?.counts.MATCHED },
          { label: "Cancelled", icon: CalendarX2, tone: "gray", value: data?.counts.CANCELLED },
        ]}
      />

      <AdminCard className="mt-5 overflow-hidden">
        <div className="px-4 pt-3 sm:px-5">
          <AdminTabs
            label="Filter plans"
            tabs={TABS.map((tab) => ({ ...tab, count: data?.counts[tab.value] }))}
            value={values.status}
            onChange={(value) => list.setFilter("status", value)}
          />
        </div>
        <ListToolbar
          search={<AdminSearch value={list.search} onChange={list.setSearch} placeholder="Search by title, city or host" />}
          onReset={list.isFiltered ? list.reset : undefined}
        >
          <AdminSelect
            label="Category"
            icon={LayoutGrid}
            value={values.category}
            options={categoryOptions}
            onChange={(value) => list.setFilter("category", value)}
          />
          <AdminSelect label="Sort" icon={ArrowDownUp} value={values.sort} options={SORTS} onChange={(value) => list.setFilter("sort", value)} />
        </ListToolbar>

        <ListTable
          list={list}
          minWidth="min-w-[760px]"
          columns={[
            { label: "Plan" },
            { label: "Host" },
            { label: "When" },
            { label: "Requests", className: "text-right" },
            { label: "Status" },
            // Pinned to the right edge, so the actions stay in view when the table scrolls sideways.
            { label: "Actions", className: `text-right ${stickyActions} bg-[#fafafa] dark:bg-[#181818]` },
          ]}
          empty={{
            icon: CalendarDays,
            title: "No plans yet",
            description: "Plans show up here once members post them.",
            filteredTitle: "No plans match these filters",
          }}
        >
          {data?.plans.map((plan) => (
            <tr key={plan.id} onClick={() => router.push(`/admin/plans/${plan.id}`)} className={`group cursor-pointer ${tableRow}`}>
              <td className={cell}>
                <div className="flex min-w-0 items-center gap-3">
                  <span className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-black/5 dark:bg-white/10">
                    <PlanThumb url={plan.photos[0]?.url} sizes="40px" />
                  </span>
                  <div className="min-w-0 max-w-[140px] min-[420px]:max-w-[180px] sm:max-w-[220px]">
                    <Link
                      href={`/admin/plans/${plan.id}`}
                      onClick={(event) => event.stopPropagation()}
                      title={plan.title}
                      className="block truncate font-medium hover:text-[#ff5870]"
                    >
                      {plan.title}
                    </Link>
                    <p className="truncate text-xs text-black/60 dark:text-white/60">
                      {categories.label(plan.category)} · {plan.city}
                    </p>
                  </div>
                </div>
              </td>
              <td className={cell} onClick={(event) => event.stopPropagation()}>
                <PersonCell person={plan.organizer} />
              </td>
              <td className={`whitespace-nowrap text-black/60 dark:text-white/60 ${cell}`}>
                <span className="block">{planDay(plan.startsAt)}</span>
                <span className="block text-xs">{planTime(plan.startsAt)}</span>
              </td>
              <td className={`text-right tabular-nums ${cell}`}>{plan.requests}</td>
              <td className={cell}>
                <StatusPill tone={plan.state.tone}>{plan.state.label}</StatusPill>
              </td>
              <td className={`${cell} ${stickyActions} bg-white group-hover:bg-[#fafafa] dark:bg-[#141414] dark:group-hover:bg-[#181818]`}>
                <div className="flex justify-end gap-1" onClick={(event) => event.stopPropagation()}>
                  {plan.state.label === "Live" && (
                    <button
                      type="button"
                      aria-label={`Cancel ${plan.title}`}
                      title="Cancel plan"
                      onClick={() => setCancelling(plan)}
                      className={`${iconButton} hover:!bg-[#ff5870]/10 hover:!text-[#e5364f]`}
                    >
                      <XCircle size={17} strokeWidth={1.8} />
                    </button>
                  )}
                  <Link href={`/admin/plans/${plan.id}`} aria-label={`View ${plan.title}`} title="View details" className={iconButton}>
                    <Eye size={17} strokeWidth={1.8} />
                  </Link>
                </div>
              </td>
            </tr>
          ))}
        </ListTable>
      </AdminCard>

      {cancelling && (
        <CancelPlanModal
          plan={cancelling}
          onClose={() => setCancelling(null)}
          onDone={() => {
            setCancelling(null);
            void list.reload();
          }}
        />
      )}
    </>
  );
}
