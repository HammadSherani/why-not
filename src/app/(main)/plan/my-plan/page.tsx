"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiGet } from "@/lib/api-client";
import MyPlanCard, { type MyPlan } from "@/components/plans/MyPlanCard";
import { PlanCardsSkeleton } from "@/components/ui/page-skeletons";

type Tab = "active" | "previous";

export default function MyPlanListPage() {
  const [tab, setTab] = useState<Tab>("active");
  const [plansByTab, setPlansByTab] = useState<Partial<Record<Tab, MyPlan[]>>>({});
  const [error, setError] = useState<string | null>(null);
  const visiblePlans = plansByTab[tab];

  /** A cancelled plan leaves this list; Previous Plans reloads to show it there. */
  function handleCancelled(id: string) {
    setPlansByTab((current) => ({ [tab]: current[tab]?.filter((plan) => plan.id !== id) }));
  }

  useEffect(() => {
    let cancelled = false;
    apiGet<MyPlan[]>(`/api/plans/mine?tab=${tab}`).then((result) => {
      if (cancelled) return;
      if (result.success) setPlansByTab((current) => ({ ...current, [tab]: result.data }));
      else setError(result.error);
    });
    return () => {
      cancelled = true;
    };
  }, [tab]);

  return (
    <div className="w-full px-6 pb-12 sm:px-10 lg:px-16 xl:px-24">
      <h1 className="text-3xl font-semibold">My Plan</h1>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        View and manage all your created plans in one place.
      </p>

      <div className="mt-6 flex gap-6 border-b border-black/10 text-sm dark:border-white/10">
        <button
          type="button"
          onClick={() => setTab("active")}
          className={`border-b-2 pb-3 ${
            tab === "active"
              ? "border-[#ff5870] font-semibold text-[#ff5870]"
              : "border-transparent text-black/60 hover:text-black dark:text-white/60 dark:hover:text-white"
          }`}
        >
          Active Plan
        </button>
        <button
          type="button"
          onClick={() => setTab("previous")}
          className={`border-b-2 pb-3 ${
            tab === "previous"
              ? "border-[#ff5870] font-semibold text-[#ff5870]"
              : "border-transparent text-black/60 hover:text-black dark:text-white/60 dark:hover:text-white"
          }`}
        >
          Previous Plans
        </button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-busy={!visiblePlans && !error}>
        {!visiblePlans && !error && <PlanCardsSkeleton count={8} className="contents" imageClass="h-40" />}
        {visiblePlans?.map((plan) => (
          <MyPlanCard key={plan.id} plan={plan} onCancelled={handleCancelled} />
        ))}

        {(visiblePlans?.length === 0 || error) && (
          <p className="col-span-full rounded-xl border border-black/10 bg-white p-8 text-center text-sm text-black/60 dark:border-white/10 dark:bg-[#111] dark:text-white/60">
            {error ??
              (tab === "active" ? (
                <>
                  No active plans.{" "}
                  <Link href="/plan/create-my-plan" className="font-semibold text-[#ff5870] hover:underline">
                    Create one
                  </Link>
                </>
              ) : (
                "No previous plans yet."
              ))}
          </p>
        )}
      </div>
    </div>
  );
}
