"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { ArrowDownUp, MapPin, RotateCcw, Trash2 } from "lucide-react";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { AdminEmpty, AdminModal, AdminPagination, AdminSearch, AdminSelect, KycPill, adminButton, iconButton } from "@/components/admin/controls";
import { AdminCard, Avatar } from "@/components/admin/ui";
import { useDebounce } from "@/hooks/use-debounce";
import { apiDelete, apiGet, apiPost, errorMessage } from "@/lib/api-client";
import type { AdminTrashPage, AdminTrashRow, AdminTrashSort } from "@/types";

const SORTS: { value: AdminTrashSort; label: string }[] = [
  { value: "DELETED_NEWEST", label: "Recently deleted" },
  { value: "DELETED_OLDEST", label: "Oldest deleted" },
  { value: "NAME_ASC", label: "Name A–Z" },
  { value: "NAME_DESC", label: "Name Z–A" },
];

const pick = <T extends string>(list: { value: T }[], value: string | null, fallback: T): T =>
  list.some((item) => item.value === value) ? (value as T) : fallback;

const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";

export default function AdminTrashPageView() {
  return (
    <>
      <AdminPageHeader
        title="Trash"
        description="Soft-deleted user accounts. Restore an account to reactivate it, or delete it permanently."
      />
      <Suspense>
        <TrashTable />
      </Suspense>
    </>
  );
}

type Filters = { page?: number; q?: string; sort?: AdminTrashSort };

function TrashTable() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const sort = pick(SORTS, params.get("sort"), "DELETED_NEWEST");
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [search, setSearch] = useState(params.get("q") ?? "");
  const query = useDebounce(search.trim(), 350);
  const [data, setData] = useState<AdminTrashPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [restoring, setRestoring] = useState<AdminTrashRow | null>(null);
  const [purging, setPurging] = useState<AdminTrashRow | null>(null);

  const setParams = useCallback(
    (next: Filters) => {
      const url = new URLSearchParams(params.toString());
      const set = (key: string, value: string | undefined, fallback: string) => {
        if (!value || value === fallback) url.delete(key);
        else url.set(key, value);
      };
      if (next.q !== undefined) set("q", next.q, "");
      if (next.sort !== undefined) set("sort", next.sort, "DELETED_NEWEST");
      const filtersChanged = Object.keys(next).some((key) => key !== "page");
      set("page", String(next.page ?? (filtersChanged ? 1 : page)), "1");
      const qs = url.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [params, pathname, router, page]
  );

  useEffect(() => {
    if (query !== (params.get("q") ?? "")) setParams({ q: query });
  }, [query, params, setParams]);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const url = new URLSearchParams({ page: String(page), sort });
    if (query) url.set("q", query);
    const result = await apiGet<AdminTrashPage>(`/api/admin/trash?${url}`);
    setIsLoading(false);
    if (result.success) setData(result.data);
    else {
      const msg = errorMessage(result);
      setError(msg);
      toast.error(msg);
    }
  }, [page, query, sort]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const filtered = sort !== "DELETED_NEWEST" || !!query;

  return (
    <>
      <AdminCard className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2.5 px-4 py-3.5 sm:px-5">
          <div className="min-w-[240px] flex-1">
            <AdminSearch value={search} onChange={setSearch} placeholder="Search trashed accounts by name, email or username" />
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <AdminSelect label="Sort" icon={ArrowDownUp} value={sort} options={SORTS} onChange={(value) => setParams({ sort: value })} />
            {filtered && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setParams({ q: "", sort: "DELETED_NEWEST" });
                }}
                className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-[#ff5870] hover:bg-[#ff5870]/10"
              >
                <RotateCcw size={14} /> Reset
              </button>
            )}
          </div>
        </div>

        {error && data === null ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <AdminEmpty icon={<Trash2 size={22} />} title="Could not load Trash" description={error} />
            <button type="button" onClick={() => void load()} className={adminButton.secondary}>
              Try again
            </button>
          </div>
        ) : data === null ? (
          <TableSkeleton />
        ) : data.users.length === 0 ? (
          <AdminEmpty
            icon={<Trash2 size={22} />}
            title={filtered ? "No trashed accounts match these filters" : "Trash is empty"}
            description={filtered ? "Try a different search or reset filters." : "Soft-deleted accounts will show up here."}
          />
        ) : (
          <div className={`thin-scrollbar overflow-x-auto transition-opacity ${isLoading ? "opacity-60" : ""}`}>
            <table className="w-full min-w-[700px] text-left text-[13px]">
              <thead>
                <tr className="border-y border-black/[0.06] bg-black/[0.02] text-[11px] uppercase tracking-wide text-black/45 dark:border-white/10 dark:bg-white/[0.02] dark:text-white/45">
                  <th className="px-4 py-2.5 font-semibold sm:px-5">User</th>
                  <th className="px-3 py-2.5 font-semibold">KYC</th>
                  <th className="px-3 py-2.5 font-semibold">Reason</th>
                  <th className="hidden px-3 py-2.5 text-right font-semibold md:table-cell">Plans</th>
                  <th className="hidden px-3 py-2.5 font-semibold lg:table-cell">Deleted</th>
                  <th className="px-4 py-2.5 text-right font-semibold sm:px-5">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.users.map((user) => {
                  const name = `${user.firstName} ${user.lastName}`.trim();
                  return (
                    <tr
                      key={user.id}
                      className="border-b border-black/[0.05] transition-colors last:border-0 hover:bg-black/[0.02] dark:border-white/[0.06] dark:hover:bg-white/[0.03]"
                    >
                      <td className="px-4 py-3 sm:px-5">
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar name={name} url={user.avatar?.url ?? null} size={36} />
                          <div className="min-w-0 max-w-[300px]">
                            <p className="truncate font-medium">{name}</p>
                            <p className="truncate text-xs text-black/50 dark:text-white/50">
                              {user.email}
                              {user.username && ` · @${user.username}`}
                            </p>
                            {user.location && (
                              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-black/40 dark:text-white/40">
                                <MapPin size={11} className="shrink-0" /> <span className="truncate">{user.location}</span>
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <KycPill status={user.verificationStatus} />
                      </td>
                      <td className="max-w-[200px] px-3 py-3">
                        <span className="block truncate text-black/65 dark:text-white/65" title={user.deletedReason ?? undefined}>
                          {user.deletedReason || "Deleted"}
                        </span>
                      </td>
                      <td className="hidden px-3 py-3 text-right tabular-nums md:table-cell">{user.plansCount}</td>
                      <td className="hidden whitespace-nowrap px-3 py-3 text-black/60 dark:text-white/60 lg:table-cell">
                        {formatDate(user.deletedAt)}
                      </td>
                      <td className="px-4 py-3 sm:px-5">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setRestoring(user)}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-black/15 px-2.5 text-xs font-medium text-black/75 transition-colors hover:border-[#22a559] hover:text-[#22a559] dark:border-white/20 dark:text-white/80 dark:hover:border-[#22a559] dark:hover:text-[#4ade80]"
                          >
                            <RotateCcw size={13} /> Restore
                          </button>
                          <button
                            type="button"
                            aria-label={`Permanently delete ${name}`}
                            title="Delete permanently"
                            onClick={() => setPurging(user)}
                            className={`${iconButton} hover:!bg-[#ff5870]/10 hover:!text-[#e5364f]`}
                          >
                            <Trash2 size={16} strokeWidth={1.8} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {data && data.total > 0 && (
          <div className="border-t border-black/[0.06] px-4 pb-4 dark:border-white/10 sm:px-5">
            <AdminPagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={(next) => setParams({ page: next })} />
          </div>
        )}
      </AdminCard>

      {restoring && (
        <RestoreModal
          user={restoring}
          onClose={() => setRestoring(null)}
          onDone={() => {
            setRestoring(null);
            void load();
            router.refresh();
          }}
        />
      )}

      {purging && (
        <PermanentDeleteModal
          user={purging}
          onClose={() => setPurging(null)}
          onDone={() => {
            setPurging(null);
            void load();
            router.refresh();
          }}
        />
      )}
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

function TableSkeleton() {
  return (
    <div className="space-y-3 border-t border-black/[0.06] px-4 py-5 dark:border-white/10 sm:px-5">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="flex items-center gap-3">
          <span className="size-9 animate-pulse rounded-full bg-black/[0.06] dark:bg-white/10" />
          <span className="h-3.5 flex-1 animate-pulse rounded bg-black/[0.06] dark:bg-white/10" />
          <span className="h-3.5 w-20 animate-pulse rounded bg-black/[0.06] dark:bg-white/10" />
        </div>
      ))}
    </div>
  );
}
