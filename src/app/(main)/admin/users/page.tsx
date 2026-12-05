"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Search } from "lucide-react";
import { useDebounce } from "@/hooks/use-debounce";
import { apiDelete, apiGet, apiPost, errorMessage } from "@/lib/api-client";
import type { AdminUserRow } from "@/types";
import AdminUserCell from "../AdminUserCell";

export default function AdminUsersPage() {
  const [search, setSearch] = useState("");
  const query = useDebounce(search.trim(), 400);
  const [users, setUsers] = useState<AdminUserRow[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async (q: string) => {
    const result = await apiGet<AdminUserRow[]>(`/api/admin/users${q ? `?q=${encodeURIComponent(q)}` : ""}`);
    if (result.success) setUsers(result.data);
    else {
      setUsers([]);
      toast.error(errorMessage(result));
    }
  }, []);

  useEffect(() => {
    // Fetch-on-change: state is only set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(query);
  }, [query, load]);

  async function suspend(user: AdminUserRow) {
    const reason = window.prompt(
      `Why are you suspending ${user.firstName}? They'll be signed out and their open plans cancelled.`,
    );
    if (reason === null) return;
    if (reason.trim().length < 3) {
      toast.error("Give a short reason");
      return;
    }
    setBusyId(user.id);
    const result = await apiPost(`/api/admin/users/${user.id}/suspension`, { reason: reason.trim() });
    setBusyId(null);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    toast.success(`${user.firstName} has been suspended`);
    void load(query);
  }

  async function unsuspend(user: AdminUserRow) {
    setBusyId(user.id);
    const result = await apiDelete(`/api/admin/users/${user.id}/suspension`);
    setBusyId(null);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    toast.success(`${user.firstName} can sign in again`);
    void load(query);
  }

  return (
    <div>
      <label className="flex h-11 max-w-md items-center gap-2 rounded-lg border border-black/15 px-3 text-black/50 dark:border-white/15 dark:text-white/50">
        <Search size={16} />
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by name, email or username"
          className="w-full bg-transparent text-sm text-black outline-none placeholder:text-black/40 dark:text-white dark:placeholder:text-white/40"
        />
      </label>

      <div className="mt-5 space-y-3">
        {users === null && <p className="text-sm text-black/50 dark:text-white/50">Loading...</p>}
        {users?.length === 0 && <p className="text-sm text-black/50 dark:text-white/50">No users found.</p>}
        {users?.map((user) => (
          <div
            key={user.id}
            className="flex flex-col gap-3 rounded-xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-[#111] sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <AdminUserCell user={user} />
              <p className="mt-2 text-xs text-black/50 dark:text-white/50">
                Joined {new Date(user.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                {` · ${user.plansCount} plan${user.plansCount === 1 ? "" : "s"}`}
                {user.reportsCount > 0 && ` · ${user.reportsCount} report${user.reportsCount === 1 ? "" : "s"} against`}
              </p>
              {user.suspendedReason && (
                <p className="mt-1 text-xs text-[#ff5870]">Suspended: {user.suspendedReason}</p>
              )}
            </div>

            {!user.deletedAt && user.role !== "ADMIN" && (
              <button
                type="button"
                onClick={() => (user.suspendedAt ? unsuspend(user) : suspend(user))}
                disabled={busyId !== null}
                className={`shrink-0 rounded-md px-4 py-2 text-sm font-semibold disabled:opacity-50 ${
                  user.suspendedAt
                    ? "border border-black/20 hover:bg-black/5 dark:border-white/25 dark:hover:bg-white/10"
                    : "bg-[#ff5870]/10 text-[#ff5870] hover:bg-[#ff5870]/20"
                }`}
              >
                {user.suspendedAt ? "Lift suspension" : "Suspend"}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
