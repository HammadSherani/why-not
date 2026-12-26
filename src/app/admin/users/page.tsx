"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { ArrowDownUp, BadgeCheck, CalendarDays, Clock3, Eye, MapPin, RotateCcw, Trash2, UserX, Users, type LucideIcon } from "lucide-react";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { AdminEmpty, AdminPagination, AdminSearch, AdminSelect, AdminTabs, KycPill, iconButton } from "@/components/admin/controls";
import { DeleteUserModal } from "@/components/admin/user-actions";
import { AdminCard, Avatar, StatusPill } from "@/components/admin/ui";
import { useDebounce } from "@/hooks/use-debounce";
import { apiGet, errorMessage } from "@/lib/api-client";
import type { AdminUserJoined, AdminUserRow, AdminUserSort, AdminUserStatus, AdminUsersPage } from "@/types";

const TABS: { value: AdminUserStatus; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "VERIFIED", label: "Verified" },
  { value: "PENDING", label: "KYC pending" },
  { value: "REJECTED", label: "KYC rejected" },
  { value: "UNVERIFIED", label: "Not submitted" },
  { value: "SUSPENDED", label: "Inactive" },
];
const SORTS: { value: AdminUserSort; label: string }[] = [
  { value: "NEWEST", label: "Newest first" },
  { value: "OLDEST", label: "Oldest first" },
  { value: "NAME_ASC", label: "Name A–Z" },
  { value: "NAME_DESC", label: "Name Z–A" },
];
const JOINED: { value: AdminUserJoined; label: string }[] = [
  { value: "ANY", label: "Any time" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];

const pick = <T extends string>(list: { value: T }[], value: string | null, fallback: T): T =>
  list.some((item) => item.value === value) ? (value as T) : fallback;

/** Summary tiles above the table (display only). */
const SUMMARY: { status: AdminUserStatus; label: string; icon: LucideIcon; tone: string }[] = [
  { status: "ALL", label: "Total users", icon: Users, tone: "bg-[#ff5870]/10 text-[#ff5870]" },
  { status: "VERIFIED", label: "Verified", icon: BadgeCheck, tone: "bg-[#22a559]/10 text-[#15803d] dark:text-[#4ade80]" },
  { status: "PENDING", label: "Waiting for KYC review", icon: Clock3, tone: "bg-[#2f6fed]/10 text-[#1d5fd6] dark:text-[#8db4ff]" },
  { status: "SUSPENDED", label: "Inactive accounts", icon: UserX, tone: "bg-black/[0.06] text-black/60 dark:bg-white/10 dark:text-white/60" },
];

const joined = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export default function AdminUsersPage() {
  return (
    <>
      <AdminPageHeader title="Users" description="Every member, their verification status and activity. Open a user to review their KYC." />
      <Suspense>
        <UsersTable />
      </Suspense>
    </>
  );
}

type Filters = { status?: AdminUserStatus; page?: number; q?: string; sort?: AdminUserSort; joined?: AdminUserJoined };

function UsersTable() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const status = pick(TABS, params.get("status"), "ALL");
  const sort = pick(SORTS, params.get("sort"), "NEWEST");
  const joinedWithin = pick(JOINED, params.get("joined"), "ANY");
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [search, setSearch] = useState(params.get("q") ?? "");
  const query = useDebounce(search.trim(), 350);
  const [data, setData] = useState<AdminUsersPage | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // Typing in search starts a request per keystroke; only the newest one may update the list.
  const latest = useRef(0);
  const [deleting, setDeleting] = useState<AdminUserRow | null>(null);

  /** Filters, search and page live in the URL so the view survives a refresh and can be linked. */
  const setParams = useCallback(
    (next: Filters) => {
      const url = new URLSearchParams(params.toString());
      const set = (key: string, value: string | undefined, fallback: string) => {
        if (!value || value === fallback) url.delete(key);
        else url.set(key, value);
      };
      if (next.status !== undefined) set("status", next.status, "ALL");
      if (next.q !== undefined) set("q", next.q, "");
      if (next.sort !== undefined) set("sort", next.sort, "NEWEST");
      if (next.joined !== undefined) set("joined", next.joined, "ANY");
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
    const requestId = ++latest.current;
    setIsLoading(true);
    const url = new URLSearchParams({ status, page: String(page), sort, joined: joinedWithin });
    if (query) url.set("q", query);
    const result = await apiGet<AdminUsersPage>(`/api/admin/users?${url}`);
    if (requestId !== latest.current) return; // a newer request replaced this one
    setIsLoading(false);
    if (result.success) setData(result.data);
    else toast.error(errorMessage(result));
  }, [status, page, query, sort, joinedWithin]);

  useEffect(() => {
    // Fetch-on-change: state is only set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const filtered = sort !== "NEWEST" || joinedWithin !== "ANY" || !!query;
  const openUser = (id: string) => router.push(`/admin/users/${id}`);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {SUMMARY.map(({ status: tileStatus, label, icon: Icon, tone }) => (
          <div
            key={tileStatus}
            className="flex items-center gap-3 rounded-2xl border border-black/[0.07] bg-white p-4 dark:border-white/10 dark:bg-[#141414]"
          >
            <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
              <Icon size={19} strokeWidth={1.9} />
            </span>
            <span className="min-w-0">
              <span className="block text-xl font-semibold tabular-nums leading-tight">
                {data ? data.counts[tileStatus] : <span className="inline-block h-5 w-8 animate-pulse rounded bg-black/[0.06] dark:bg-white/10" />}
              </span>
              <span className="block truncate text-xs text-black/60 dark:text-white/60">{label}</span>
            </span>
          </div>
        ))}
      </div>

      <AdminCard className="mt-5 overflow-hidden">
        <div className="px-4 pt-3 sm:px-5">
          <AdminTabs
            label="Filter users"
            tabs={TABS.map((tab) => ({ ...tab, count: data?.counts[tab.value] }))}
            value={status}
            onChange={(value) => setParams({ status: value })}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 px-4 py-3.5 sm:px-5">
          <div className="min-w-[240px] flex-1">
            <AdminSearch value={search} onChange={setSearch} placeholder="Search by name, email or username" />
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
          <AdminSelect label="Joined" icon={CalendarDays} value={joinedWithin} options={JOINED} onChange={(value) => setParams({ joined: value })} />
          <AdminSelect label="Sort" icon={ArrowDownUp} value={sort} options={SORTS} onChange={(value) => setParams({ sort: value })} />
          {filtered && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setParams({ q: "", sort: "NEWEST", joined: "ANY" });
              }}
              className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-[#ff5870] hover:bg-[#ff5870]/10"
            >
              <RotateCcw size={14} /> Reset
            </button>
          )}
          </div>
        </div>

        {data === null ? (
          <TableSkeleton />
        ) : data.users.length === 0 ? (
          <AdminEmpty
            icon={<Users size={22} />}
            title={filtered ? "No users match these filters" : "No users here yet"}
            description={filtered ? "Try a different search, date or tab." : "Users show up here once they sign up."}
          />
        ) : (
          <div className={`thin-scrollbar overflow-x-auto transition-opacity ${isLoading ? "opacity-60" : ""}`}>
            <table className="w-full min-w-[680px] text-left text-[13px]">
              <thead>
                <tr className="border-y border-black/[0.06] bg-black/[0.02] text-[11px] uppercase tracking-wide text-black/60 dark:border-white/10 dark:bg-white/[0.02] dark:text-white/60">
                  <th className="px-4 py-2.5 font-semibold sm:px-5">User</th>
                  <th className="px-3 py-2.5 font-semibold">KYC</th>
                  <th className="px-3 py-2.5 font-semibold">Account</th>
                  <th className="hidden px-3 py-2.5 text-right font-semibold md:table-cell">Plans</th>
                  <th className="hidden px-3 py-2.5 text-right font-semibold md:table-cell">Reports</th>
                  <th className="hidden px-3 py-2.5 font-semibold lg:table-cell">Joined</th>
                  <th className="px-4 py-2.5 text-right font-semibold sm:px-5">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.users.map((user) => {
                  const name = `${user.firstName} ${user.lastName}`.trim();
                  return (
                    <tr
                      key={user.id}
                      onClick={() => openUser(user.id)}
                      className="cursor-pointer border-b border-black/[0.05] transition-colors last:border-0 hover:bg-black/[0.02] dark:border-white/[0.06] dark:hover:bg-white/[0.03]"
                    >
                      <td className="px-4 py-3 sm:px-5">
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar name={name} url={user.avatar?.url ?? null} size={36} />
                          <div className="min-w-0 max-w-[320px]">
                            <Link
                              href={`/admin/users/${user.id}`}
                              onClick={(event) => event.stopPropagation()}
                              className="block truncate font-medium hover:text-[#ff5870]"
                            >
                              {name}
                            </Link>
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
                      <td className="px-3 py-3">
                        <KycPill status={user.verificationStatus} />
                      </td>
                      <td className="px-3 py-3">
                        {user.suspendedAt ? (
                          <span title={user.suspendedReason ?? undefined}>
                            <StatusPill tone="red">Inactive</StatusPill>
                          </span>
                        ) : (
                          <StatusPill tone="green">Active</StatusPill>
                        )}
                      </td>
                      <td className="hidden px-3 py-3 text-right tabular-nums md:table-cell">{user.plansCount}</td>
                      <td
                        className={`hidden px-3 py-3 text-right tabular-nums md:table-cell ${
                          user.reportsCount > 0 ? "font-semibold text-[#e5364f]" : ""
                        }`}
                      >
                        {user.reportsCount}
                      </td>
                      <td className="hidden whitespace-nowrap px-3 py-3 text-black/60 dark:text-white/60 lg:table-cell">
                        {joined(user.createdAt)}
                      </td>
                      <td className="px-4 py-3 sm:px-5">
                        <div className="flex justify-end gap-1" onClick={(event) => event.stopPropagation()}>
                          <Link href={`/admin/users/${user.id}`} aria-label={`View ${name}`} title="View details" className={iconButton}>
                            <Eye size={17} strokeWidth={1.8} />
                          </Link>
                          <button
                            type="button"
                            aria-label={`Move ${name} to Trash`}
                            title="Move to Trash"
                            onClick={() => setDeleting(user)}
                            className={`${iconButton} hover:!bg-[#ff5870]/10 hover:!text-[#e5364f]`}
                          >
                            <Trash2 size={17} strokeWidth={1.8} />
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

      {deleting && (
        <DeleteUserModal
          user={deleting}
          onClose={() => setDeleting(null)}
          onDone={() => {
            setDeleting(null);
            void load();
            router.refresh();
          }}
        />
      )}
    </>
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
