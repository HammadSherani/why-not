"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { BadgeCheck, CalendarDays, Clock, Heart, MapPin, MessageCircle } from "lucide-react";
import { useCategories } from "@/hooks/use-taxonomy";
import { apiDelete, apiGet, errorMessage } from "@/lib/api-client";
import { formatPlanWhen, planImage } from "@/lib/plans";
import type { RequestedPlan, RequestedState } from "@/types";

type Filter = "all" | "pending" | "accepted" | "closed";

const FILTERS: { key: Filter; label: string; states: RequestedState[] }[] = [
  { key: "all", label: "All", states: ["PENDING", "ACCEPTED", "DECLINED", "WITHDRAWN", "CLOSED"] },
  { key: "pending", label: "Pending", states: ["PENDING"] },
  { key: "accepted", label: "Accepted", states: ["ACCEPTED"] },
  { key: "closed", label: "Declined & closed", states: ["DECLINED", "WITHDRAWN", "CLOSED"] },
];

const STATE_BADGE: Record<RequestedState, { label: string; className: string }> = {
  PENDING: { label: "Pending", className: "bg-[#ffb020] text-black" },
  ACCEPTED: { label: "Accepted", className: "bg-[#15803d] text-white" },
  DECLINED: { label: "Declined", className: "bg-black/75 text-white" },
  WITHDRAWN: { label: "Cancelled", className: "bg-black/75 text-white" },
  CLOSED: { label: "Plan closed", className: "bg-black/75 text-white" },
};

const STATE_NOTE: Record<RequestedState, string> = {
  PENDING: "Waiting for the organizer to answer.",
  ACCEPTED: "You're in! Plan the details in chat.",
  DECLINED: "The organizer picked someone else.",
  WITHDRAWN: "You cancelled this request.",
  CLOSED: "This plan was cancelled or has already happened.",
};

export default function RequestedPlansPage() {
  const categories = useCategories();
  const [items, setItems] = useState<RequestedPlan[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  // Cancelling asks twice: the first tap arms the button for a few seconds.
  const [armedId, setArmedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const disarmTimer = useRef<number | undefined>(undefined);

  const load = useCallback(async () => {
    const result = await apiGet<RequestedPlan[]>("/api/plans/requested");
    if (result.success) {
      setItems(result.data);
      setError(null);
    } else {
      setError(errorMessage(result));
    }
  }, []);

  useEffect(() => {
    // Loading on mount; the state is set once the request comes back.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    return () => window.clearTimeout(disarmTimer.current);
  }, [load]);

  async function cancelRequest(item: RequestedPlan) {
    if (armedId !== item.id) {
      setArmedId(item.id);
      window.clearTimeout(disarmTimer.current);
      disarmTimer.current = window.setTimeout(() => setArmedId(null), 4000);
      return;
    }
    window.clearTimeout(disarmTimer.current);
    setArmedId(null);
    setBusyId(item.id);
    const result = await apiDelete(`/api/plans/${item.plan.id}/request`);
    setBusyId(null);
    if (!result.success) {
      toast.error(errorMessage(result));
      void load(); // it may have been answered meanwhile
      return;
    }
    setItems((current) => current?.filter((entry) => entry.id !== item.id) ?? null);
    toast.success("Request cancelled. The plan is back in Discover.");
  }

  const states = FILTERS.find((entry) => entry.key === filter)!.states;
  const visible = items?.filter((item) => states.includes(item.state));
  const countFor = (key: Filter) => {
    const keyStates = FILTERS.find((entry) => entry.key === key)!.states;
    return items?.filter((item) => keyStates.includes(item.state)).length ?? 0;
  };

  return (
    <div className="w-full px-6 pb-12 sm:px-10 lg:px-16 xl:px-24">
      <h1 className="text-3xl font-semibold">Requested Plans</h1>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        Plans you liked in Discover. Each like sends a join request to the organizer.
      </p>

      <div className="mt-6 flex gap-6 overflow-x-auto border-b border-black/10 text-sm dark:border-white/10" role="tablist">
        {FILTERS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={filter === key}
            onClick={() => setFilter(key)}
            className={`flex shrink-0 items-center gap-1.5 border-b-2 pb-3 ${
              filter === key
                ? "border-[#ff5870] font-semibold text-[#ff5870]"
                : "border-transparent text-black/60 hover:text-black dark:text-white/60 dark:hover:text-white"
            }`}
          >
            {label}
            {items && (
              <span className="rounded-full bg-black/[0.06] px-1.5 text-[11px] tabular-nums dark:bg-white/10">{countFor(key)}</span>
            )}
          </button>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {!items &&
          !error &&
          Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="overflow-hidden rounded-xl border border-black/10 dark:border-white/10" aria-hidden="true">
              <div className="h-40 animate-pulse bg-black/[0.06] dark:bg-white/[0.06]" />
              <div className="space-y-2 p-3">
                <div className="h-4 w-3/4 animate-pulse rounded bg-black/[0.06] dark:bg-white/[0.06]" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-black/[0.06] dark:bg-white/[0.06]" />
                <div className="h-9 animate-pulse rounded bg-black/[0.06] dark:bg-white/[0.06]" />
              </div>
            </div>
          ))}

        {visible?.map((item) => {
          const { plan, state } = item;
          const Icon = categories.icon(plan.category);
          const badge = STATE_BADGE[state];
          // Viewers can open a plan while it takes requests; after a match the participant view opens.
          const canOpen = state === "PENDING" || state === "ACCEPTED";
          const cover = (
            <div className="relative h-40 w-full overflow-hidden">
              <Image
                src={planImage(plan)}
                alt={plan.title}
                fill
                sizes="(max-width: 480px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
                className={`object-cover transition-transform duration-300 ${canOpen ? "group-hover:scale-105" : "grayscale-[60%]"}`}
              />
              <span className="absolute left-2.5 top-2.5 flex items-center gap-1 rounded-full bg-[#ff5870] px-2.5 py-1 text-[11px] font-semibold text-white">
                {Icon && <Icon size={11} />}
                {categories.label(plan.category)}
              </span>
              <span className={`absolute right-2.5 top-2.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${badge.className}`}>
                {badge.label}
              </span>
              <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-black/85 to-transparent p-2.5 pt-6">
                <span className="relative flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white/40 bg-gradient-to-br from-[#ff9472] to-[#ff5870] text-xs font-semibold text-white">
                  {plan.organizer.avatar ? (
                    <Image src={plan.organizer.avatar.url} alt="" fill sizes="28px" className="object-cover" />
                  ) : (
                    plan.organizer.firstName.charAt(0)
                  )}
                </span>
                <div className="min-w-0 leading-tight text-white">
                  <p className="truncate text-xs font-semibold">
                    {plan.organizer.firstName}, {plan.organizerAge}
                  </p>
                  {plan.organizer.verificationStatus === "VERIFIED" && (
                    <p className="flex items-center gap-1 truncate text-[10px] text-white/80">
                      <BadgeCheck size={10} className="text-[#4ade80]" /> Verified Organizer
                    </p>
                  )}
                </div>
              </div>
            </div>
          );

          return (
            <article
              key={item.id}
              className="group flex flex-col overflow-hidden rounded-xl border border-black/10 bg-white transition-colors hover:border-[#ff5870]/60 dark:border-white/10 dark:bg-[#111]"
            >
              {canOpen ? (
                <Link href={`/plan/my-plan/${plan.id}`} aria-label={`Open ${plan.title}`}>
                  {cover}
                </Link>
              ) : (
                cover
              )}

              <div className="flex flex-1 flex-col p-3">
                <h3 className="truncate text-sm font-semibold" title={plan.title}>
                  {canOpen ? (
                    <Link href={`/plan/my-plan/${plan.id}`} className="hover:text-[#ff5870]">
                      {plan.title}
                    </Link>
                  ) : (
                    plan.title
                  )}
                </h3>
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-black/60 dark:text-white/60">
                  <CalendarDays size={12} className="shrink-0" /> <span className="truncate">{formatPlanWhen(plan.startsAt)}</span>
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-black/60 dark:text-white/60">
                  <MapPin size={12} className="shrink-0" /> <span className="truncate">{plan.city}</span>
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-black/60 dark:text-white/60">
                  <Clock size={12} className="shrink-0" />
                  <span className="truncate">
                    Requested {new Date(item.requestedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </span>
                </p>

                <p className="mt-3 text-xs text-black/60 dark:text-white/60">{STATE_NOTE[state]}</p>

                <div className="mt-auto pt-3">
                  {state === "ACCEPTED" && item.matchId && (
                    <Link
                      href={`/chat?match=${item.matchId}`}
                      className="flex h-9 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-xs font-semibold text-white hover:opacity-90"
                    >
                      <MessageCircle size={14} /> Open chat
                    </Link>
                  )}
                  {state === "PENDING" && (
                    <button
                      type="button"
                      onClick={() => void cancelRequest(item)}
                      disabled={busyId === item.id}
                      className={`h-9 w-full rounded-lg border text-xs font-semibold transition-colors disabled:opacity-60 ${
                        armedId === item.id
                          ? "border-[#c9243c] bg-[#c9243c] text-white"
                          : "border-black/15 text-black/70 hover:border-[#c9243c] hover:text-[#c9243c] dark:border-white/15 dark:text-white/70 dark:hover:border-[#ff7d91] dark:hover:text-[#ff7d91]"
                      }`}
                    >
                      {busyId === item.id ? "Cancelling..." : armedId === item.id ? "Tap again to cancel" : "Cancel request"}
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}

        {(error || visible?.length === 0) && (
          <div className="col-span-full rounded-xl border border-black/10 bg-white p-8 text-center text-sm text-black/60 dark:border-white/10 dark:bg-[#111] dark:text-white/60">
            {error ? (
              <>
                {error}{" "}
                <button type="button" onClick={() => void load()} className="font-semibold text-[#ff5870] hover:underline">
                  Try again
                </button>
              </>
            ) : items?.length === 0 ? (
              <>
                <Heart size={22} className="mx-auto mb-2 text-[#ff5870]" />
                You haven&apos;t liked any plans yet.{" "}
                <Link href="/discover" className="font-semibold text-[#ff5870] hover:underline">
                  Find one in Discover
                </Link>
              </>
            ) : (
              "Nothing here right now."
            )}
          </div>
        )}
      </div>
    </div>
  );
}
