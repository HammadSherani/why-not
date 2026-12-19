"use client";

import Image from "next/image";
import { useCategories } from "@/hooks/use-taxonomy";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Search } from "lucide-react";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { AdminCard, Avatar, StatusPill } from "@/components/admin/ui";
import { useDebounce } from "@/hooks/use-debounce";
import { apiGet, errorMessage } from "@/lib/api-client";
import { formatPlanDateTime } from "@/lib/plans";
import type { AdminPlanRow } from "@/types";

const tabs = [
  { label: "All", value: "" },
  { label: "Live", value: "LIVE" },
  { label: "Matched", value: "MATCHED" },
  { label: "Ended", value: "ENDED" },
  { label: "Cancelled", value: "CANCELLED" },
] as const;
type TabValue = (typeof tabs)[number]["value"];

function PlansTable() {
  const categories = useCategories();
  const router = useRouter();
  const params = useSearchParams();
  const fromUrl = params.get("status") ?? "";
  const status: TabValue = tabs.some((tab) => tab.value === fromUrl) ? (fromUrl as TabValue) : "";
  const [search, setSearch] = useState("");
  const query = useDebounce(search.trim(), 400);
  const [plans, setPlans] = useState<AdminPlanRow[] | null>(null);
  const latest = useRef(0);

  const load = useCallback(async (state: TabValue, q: string) => {
    const requestId = ++latest.current;
    const search = new URLSearchParams();
    if (state) search.set("status", state);
    if (q) search.set("q", q);
    const result = await apiGet<AdminPlanRow[]>(`/api/admin/plans?${search}`);
    if (requestId !== latest.current) return;
    if (result.success) setPlans(result.data);
    else {
      setPlans([]);
      toast.error(errorMessage(result));
    }
  }, []);

  useEffect(() => {
    // Fetch-on-change: state is only set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(status, query);
  }, [load, status, query]);

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Plan state">
          {tabs.map((tab) => (
            <button
              key={tab.label}
              type="button"
              role="tab"
              aria-selected={status === tab.value}
              onClick={() => router.replace(tab.value ? `/admin/plans?status=${tab.value}` : "/admin/plans", { scroll: false })}
              className={`h-10 rounded-full border px-4 text-sm transition-colors ${
                status === tab.value
                  ? "border-[#ff5870] bg-[#ff5870] text-white"
                  : "border-black/15 hover:border-black/40 dark:border-white/20 dark:hover:border-white/50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <label className="flex h-11 w-full max-w-xs items-center gap-2 rounded-xl border border-black/15 px-3 text-black/45 focus-within:border-[#ff5870] dark:border-white/15 dark:text-white/45">
          <Search size={17} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search title or city"
            aria-label="Search plans"
            className="w-full bg-transparent text-sm text-black outline-none placeholder:text-black/40 dark:text-white dark:placeholder:text-white/40"
          />
        </label>
      </div>

      <AdminCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-black/10 text-[13px] text-black/50 dark:border-white/10 dark:text-white/50">
              <tr>
                <th className="px-5 py-3.5 font-medium">Plan</th>
                <th className="px-5 py-3.5 font-medium">Host</th>
                <th className="px-5 py-3.5 font-medium">When</th>
                <th className="px-5 py-3.5 text-center font-medium">Requests</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {plans === null &&
                Array.from({ length: 5 }, (_, index) => (
                  <tr key={index} className="border-b border-black/[0.06] last:border-0 dark:border-white/[0.06]">
                    <td colSpan={5} className="px-5 py-4">
                      <div className="h-10 animate-pulse rounded-lg bg-black/[0.04] dark:bg-white/[0.05]" />
                    </td>
                  </tr>
                ))}
              {plans?.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-black/50 dark:text-white/50">
                    No plans found.
                  </td>
                </tr>
              )}
              {plans?.map((plan) => (
                <tr key={plan.id} className="border-b border-black/[0.06] last:border-0 hover:bg-black/[0.015] dark:border-white/[0.06] dark:hover:bg-white/[0.02]">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-black/5 dark:bg-white/10">
                        {plan.photos[0] && <Image src={plan.photos[0].url} alt="" fill sizes="44px" className="object-cover" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block max-w-[260px] truncate font-medium">{plan.title}</span>
                        <span className="text-[13px] text-black/50 dark:text-white/50">
                          {categories.label(plan.category)} · {plan.city}
                        </span>
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="flex items-center gap-2.5">
                      <Avatar name={plan.organizer.name} url={plan.organizer.avatarUrl} size={30} />
                      <span className="max-w-[160px] truncate">{plan.organizer.name}</span>
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-black/70 dark:text-white/70">{formatPlanDateTime(plan.startsAt)}</td>
                  <td className="px-5 py-3.5 text-center tabular-nums">{plan.requests}</td>
                  <td className="px-5 py-3.5">
                    <StatusPill tone={plan.state.tone}>{plan.state.label}</StatusPill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdminCard>
    </>
  );
}

export default function AdminPlansPage() {
  return (
    <>
      <AdminPageHeader title="Plans" description="Every plan on WhyNot?, newest first." />
      {/* useSearchParams needs a Suspense boundary. */}
      <Suspense fallback={null}>
        <PlansTable />
      </Suspense>
    </>
  );
}
