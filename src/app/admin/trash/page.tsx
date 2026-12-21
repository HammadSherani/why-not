"use client";

import { Suspense, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { ArrowDownUp, CalendarDays, Clock3, MapPin, RotateCcw, ShieldX, Trash2, UserX } from "lucide-react";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { AdminModal, AdminSearch, AdminSelect, AdminTabs, KycPill, adminButton, iconButton } from "@/components/admin/controls";
import { ListPageFallback, ListTable, ListToolbar, SummaryTiles, cell, tableRow } from "@/components/admin/table";
import { AdminCard, Avatar, WITHIN_OPTIONS } from "@/components/admin/ui";
import { useAdminList } from "@/hooks/use-admin-list";
import { apiDelete, apiPost, errorMessage } from "@/lib/api-client";
import type { AdminTrashBy, AdminTrashPage, AdminTrashRow, AdminTrashSort } from "@/types";

const TABS: { value: AdminTrashBy; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "ADMIN", label: "Removed by admin" },
  { value: "SELF", label: "Deleted by user" },
];
const SORTS: { value: AdminTrashSort; label: string }[] = [
  { value: "DELETED_NEWEST", label: "Recently deleted" },
  { value: "DELETED_OLDEST", label: "Oldest deleted" },
  { value: "NAME_ASC", label: "Name A–Z" },
  { value: "NAME_DESC", label: "Name Z–A" },
];
const FILTERS = { by: TABS, sort: SORTS, within: WITHIN_OPTIONS };

const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";

export default function AdminTrashPageView() {
  return (
    <>
      <AdminPageHeader title="Trash" description="Deleted accounts. Restore one to bring it back, or delete it permanently." />
      <Suspense fallback={<ListPageFallback />}>
        <TrashTable />
      </Suspense>
    </>
  );
}

function TrashTable() {
  const router = useRouter();
  const list = useAdminList<AdminTrashPage, typeof FILTERS>("/api/admin/trash", FILTERS);
  const { data, values } = list;
  const [restoring, setRestoring] = useState<AdminTrashRow | null>(null);
  const [purging, setPurging] = useState<AdminTrashRow | null>(null);

  function finish() {
    setRestoring(null);
    setPurging(null);
    void list.reload();
    router.refresh(); // the sidebar's KYC badge may have changed
  }

  return (
    <>
      <SummaryTiles
        tiles={[
          { label: "In Trash", icon: Trash2, tone: "coral", value: data?.counts.ALL },
          { label: "Removed by admin", icon: ShieldX, tone: "blue", value: data?.counts.ADMIN },
          { label: "Deleted by user", icon: UserX, tone: "gray", value: data?.counts.SELF },
          { label: "Deleted in last 7 days", icon: Clock3, tone: "purple", value: data?.recent },
        ]}
      />

      <AdminCard className="mt-5 overflow-hidden">
        <div className="px-4 pt-3 sm:px-5">
          <AdminTabs
            label="Filter deleted accounts"
            tabs={TABS.map((tab) => ({ ...tab, count: data?.counts[tab.value] }))}
            value={values.by}
            onChange={(value) => list.setFilter("by", value)}
          />
        </div>
        <ListToolbar
          search={<AdminSearch value={list.search} onChange={list.setSearch} placeholder="Search by name, email or username" />}
          onReset={list.isFiltered ? list.reset : undefined}
        >
          <AdminSelect
            label="Deleted"
            icon={CalendarDays}
            value={values.within}
            options={WITHIN_OPTIONS}
            onChange={(value) => list.setFilter("within", value)}
          />
          <AdminSelect label="Sort" icon={ArrowDownUp} value={values.sort} options={SORTS} onChange={(value) => list.setFilter("sort", value)} />
        </ListToolbar>

        <ListTable
          list={list}
          minWidth="min-w-[760px]"
          columns={[
            { label: "User" },
            { label: "KYC" },
            { label: "Reason" },
            { label: "Plans", className: "text-right" },
            { label: "Deleted" },
            { label: "Actions", className: "text-right" },
          ]}
          empty={{
            icon: Trash2,
            title: "Trash is empty",
            description: "Deleted accounts show up here.",
            filteredTitle: "No deleted accounts match these filters",
          }}
        >
          {data?.users.map((user) => {
            const name = `${user.firstName} ${user.lastName}`.trim();
            return (
              <tr key={user.id} className={tableRow}>
                <td className={cell}>
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={name} url={user.avatar?.url ?? null} size={36} />
                    <div className="min-w-0 max-w-[300px]">
                      <p className="truncate font-medium">{name}</p>
                      <p className="truncate text-xs text-black/60 dark:text-white/60">
                        {user.email}
                        {user.username && ` · @${user.username}`}
                      </p>
                      {user.location && (
                        <p className="mt-0.5 flex items-center gap-1 text-[11px] text-black/60 dark:text-white/60">
                          <MapPin size={11} className="shrink-0" /> <span className="truncate">{user.location}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </td>
                <td className={cell}>
                  <KycPill status={user.verificationStatus} />
                </td>
                <td className={`max-w-[200px] ${cell}`}>
                  <span className="block truncate text-black/60 dark:text-white/60" title={user.deletedReason ?? undefined}>
                    {user.deletedReason || "No reason given"}
                  </span>
                </td>
                <td className={`text-right tabular-nums ${cell}`}>{user.plansCount}</td>
                <td className={`whitespace-nowrap text-black/60 dark:text-white/60 ${cell}`}>{formatDate(user.deletedAt)}</td>
                <td className={cell}>
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      aria-label={`Restore ${name}`}
                      title="Restore account"
                      onClick={() => setRestoring(user)}
                      className={`${iconButton} hover:!bg-[#22a559]/10 hover:!text-[#15803d] dark:hover:!text-[#4ade80]`}
                    >
                      <RotateCcw size={17} strokeWidth={1.8} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Permanently delete ${name}`}
                      title="Delete permanently"
                      onClick={() => setPurging(user)}
                      className={`${iconButton} hover:!bg-[#ff5870]/10 hover:!text-[#e5364f]`}
                    >
                      <Trash2 size={17} strokeWidth={1.8} />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </ListTable>
      </AdminCard>

      {restoring && <RestoreModal user={restoring} onClose={() => setRestoring(null)} onDone={finish} />}
      {purging && <PermanentDeleteModal user={purging} onClose={() => setPurging(null)} onDone={finish} />}
    </>
  );
}

function RestoreModal({ user, onClose, onDone }: { user: AdminTrashRow; onClose: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const name = `${user.firstName} ${user.lastName}`.trim();

  async function submit() {
    setBusy(true);
    const result = await apiPost(`/api/admin/trash/${user.id}/restore`);
    setBusy(false);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    toast.success(`${user.firstName}'s account has been restored`);
    onDone();
  }

  return (
    <AdminModal
      title={`Restore ${name}?`}
      description="This account will move back to active Users."
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={adminButton.secondary}>
            Cancel
          </button>
          <button type="button" onClick={() => void submit()} disabled={busy} className={adminButton.primary}>
            {busy ? "Restoring..." : "Restore account"}
          </button>
        </>
      }
    >
      <p className="text-[13px] text-black/70 dark:text-white/70">
        {user.firstName} will be able to log in again with <strong>{user.email}</strong>, and any upcoming plans cancelled when the
        account was deleted will go live again.
      </p>
    </AdminModal>
  );
}

function PermanentDeleteModal({ user, onClose, onDone }: { user: AdminTrashRow; onClose: () => void; onDone: () => void }) {
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const name = `${user.firstName} ${user.lastName}`.trim();

  async function submit() {
    if (!confirmed) return;
    setBusy(true);
    const result = await apiDelete(`/api/admin/trash/${user.id}`);
    setBusy(false);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    toast.success(`${user.firstName}'s account was deleted permanently`);
    onDone();
  }

  return (
    <AdminModal
      title={`Permanently delete ${name}?`}
      description="This cannot be undone."
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={adminButton.secondary}>
            Cancel
          </button>
          <button type="button" onClick={() => void submit()} disabled={busy || !confirmed} className={adminButton.destructive}>
            {busy ? "Deleting..." : "Delete permanently"}
          </button>
        </>
      }
    >
      <p className="text-[13px] text-black/70 dark:text-white/70">
        This permanently removes {user.firstName}&apos;s profile, photos, KYC selfies, unmatched plans, requests, and frees{" "}
        <strong>{user.email}</strong> for future signups.
      </p>
      <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-[13px]">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(event) => setConfirmed(event.target.checked)}
          className="mt-0.5 size-4 accent-[#e5364f]"
        />
        I understand this permanently deletes {user.firstName}&apos;s account and cannot be undone.
      </label>
    </AdminModal>
  );
}
