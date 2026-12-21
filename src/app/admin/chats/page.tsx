"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense } from "react";
import { Eye, Lock, MessageSquare } from "lucide-react";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { AdminSearch, AdminTabs, iconButton } from "@/components/admin/controls";
import { ListPageFallback, ListTable, ListToolbar, PersonCell, cell, tableRow } from "@/components/admin/table";
import { AdminCard, StatusPill, formatDateTime } from "@/components/admin/ui";
import { useAdminList } from "@/hooks/use-admin-list";
import type { AdminChatStatus, AdminChatsPage as ChatsPage } from "@/types";

const TABS: { value: AdminChatStatus; label: string }[] = [
  { value: "ALL", label: "All reported chats" },
  { value: "OPEN", label: "Waiting for review" },
];
const FILTERS = { status: TABS };

export default function AdminChatsPage() {
  return (
    <>
      <AdminPageHeader title="Chats" description="Read-only access to conversations someone reported." />
      <p className="mb-5 flex items-start gap-2.5 rounded-2xl border border-black/[0.07] bg-white px-4 py-3 text-[13px] text-black/60 dark:border-white/10 dark:bg-[#141414] dark:text-white/60">
        <Lock size={15} className="mt-0.5 shrink-0 text-[#ff5870]" />
        Members&apos; chats are private. Only chats attached to a report can be opened here.
      </p>
      <Suspense fallback={<ListPageFallback />}>
        <ChatsTable />
      </Suspense>
    </>
  );
}

function ChatsTable() {
  const router = useRouter();
  const list = useAdminList<ChatsPage, typeof FILTERS>("/api/admin/chats", FILTERS);
  const { data, values } = list;

  return (
    <AdminCard className="overflow-hidden">
      <div className="px-4 pt-3 sm:px-5">
        <AdminTabs
          label="Filter chats"
          tabs={TABS.map((tab) => ({ ...tab, count: data?.counts[tab.value] }))}
          value={values.status}
          onChange={(value) => list.setFilter("status", value)}
        />
      </div>
      <ListToolbar
        search={<AdminSearch value={list.search} onChange={list.setSearch} placeholder="Search by name, email or username" />}
        onReset={list.isFiltered ? list.reset : undefined}
      />
      <ListTable
        list={list}
        minWidth="min-w-[860px]"
        columns={[
          { label: "Plan" },
          { label: "Host" },
          { label: "Guest" },
          { label: "Messages", className: "text-right" },
          { label: "Reports" },
          { label: "Last report" },
          { label: "Actions", className: "text-right" },
        ]}
        empty={{
          icon: MessageSquare,
          title: "No reported chats",
          description: "A chat shows up here when one of its members reports the other.",
          filteredTitle: "No chats match these filters",
        }}
      >
        {data?.chats.map((chat) => (
          <tr key={chat.id} onClick={() => router.push(`/admin/chats/${chat.id}`)} className={`cursor-pointer ${tableRow}`}>
            <td className={`max-w-[220px] ${cell}`}>
              <Link
                href={`/admin/chats/${chat.id}`}
                onClick={(event) => event.stopPropagation()}
                className="block truncate font-medium hover:text-[#ff5870]"
              >
                {chat.plan?.title ?? "Deleted plan"}
              </Link>
            </td>
            <td className={cell}>
              <PersonCell person={{ ...chat.organizer, href: null }} />
            </td>
            <td className={cell}>
              <PersonCell person={{ ...chat.participant, href: null }} />
            </td>
            <td className={`text-right tabular-nums ${cell}`}>{chat.messages}</td>
            <td className={cell}>
              {chat.openReports > 0 ? (
                <StatusPill tone="red">{chat.openReports} open</StatusPill>
              ) : (
                <StatusPill tone="gray">{chat.reports} closed</StatusPill>
              )}
            </td>
            <td className={`whitespace-nowrap text-black/60 dark:text-white/60 ${cell}`}>{formatDateTime(chat.lastReportAt)}</td>
            <td className={cell}>
              <div className="flex justify-end" onClick={(event) => event.stopPropagation()}>
                <Link href={`/admin/chats/${chat.id}`} aria-label="Read chat" title="Read chat" className={iconButton}>
                  <Eye size={17} strokeWidth={1.8} />
                </Link>
              </div>
            </td>
          </tr>
        ))}
      </ListTable>
    </AdminCard>
  );
}
