"use client";

import { createElement, useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, CalendarPlus, CalendarX2, Clock, CreditCard, MapPin, RotateCw, User } from "lucide-react";
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import { apiGet, errorMessage } from "@/lib/api-client";
import { iconFor } from "@/lib/icon-for";
import { paymentLabel } from "@/lib/plans";
import type { TodayPlan } from "@/types";

const FALLBACK_IMAGE = "/assets/sign-up.jpeg";

/** The viewer's own calendar day, so "today" means their today. */
function todayRange() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { from: start.toISOString(), to: end.toISOString() };
}

const timeOf = (startsAt: string) =>
  new Date(startsAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/**
 * Home page "Featured Plans": every open plan starting later today, from the API.
 * Members are sent to Discover for that category; guests to sign up. The admin can't join or create
 * plans, so sees the cards without those buttons.
 */
export default function FeaturedPlansCarousel({ viewer }: { viewer: "guest" | "member" | "admin" }) {
  const signedIn = viewer === "member";
  // Where a plan card leads: members to Discover for that activity, guests to sign up, the admin to review it.
  const planHref = (plan: TodayPlan) =>
    viewer === "admin"
      ? "/admin/plans"
      : signedIn
        ? `/discover?category=${encodeURIComponent(plan.category.key)}`
        : "/auth/sign-up";
  const planCta = viewer === "admin" ? "Review in admin" : signedIn ? "View in Discover" : "Join for Free";
  const cardClass =
    "group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl bg-white text-left shadow-sm ring-1 ring-black/5 transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:ring-[#ff5870]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5870] dark:bg-[#141414] dark:shadow-none dark:ring-white/10 dark:hover:ring-[#ff5870]/50";
  const [plans, setPlans] = useState<TodayPlan[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { from, to } = todayRange();
    const result = await apiGet<TodayPlan[]>(
      `/api/plans/today?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
    );
    if (result.success) {
      setPlans(result.data);
      setError(null);
    } else {
      setError(errorMessage(result));
    }
  }, []);

  useEffect(() => {
    // Fetch-on-mount: state is only set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  if (error && !plans) {
    return (
      <div className="mx-auto mt-10 flex max-w-md flex-col items-center rounded-2xl border border-black/10 bg-gray-50 px-6 py-10 text-center dark:border-white/10 dark:bg-[#141414]">
        <p className="text-sm font-medium text-black dark:text-white">We couldn&apos;t load today&apos;s plans.</p>
        <p className="mt-1 text-sm text-black/60 dark:text-white/60">{error}</p>
        <button
          type="button"
          onClick={() => {
            setError(null);
            void load();
          }}
          className="mt-5 inline-flex items-center gap-2 rounded-full border border-black/15 px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-black/5 dark:border-white/20 dark:text-white dark:hover:bg-white/10"
        >
          <RotateCw size={15} />
          Try again
        </button>
      </div>
    );
  }

  if (!plans) {
    return (
      <div
        className="mx-auto mt-10 grid max-w-6xl grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
        aria-busy="true"
        aria-label="Loading today's plans"
      >
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className={`overflow-hidden rounded-2xl bg-white text-left ring-1 ring-black/5 dark:bg-[#141414] dark:ring-white/10 ${
              index === 1 ? "hidden sm:block" : index === 2 ? "hidden lg:block" : ""
            }`}
          >
            <div className="aspect-[4/3] animate-pulse bg-black/[0.06] dark:bg-white/[0.06]" />
            <div className="space-y-3 p-5">
              <div className="h-5 w-2/3 animate-pulse rounded bg-black/[0.06] dark:bg-white/[0.06]" />
              {[0, 1, 2, 3].map((line) => (
                <div key={line} className="h-4 w-1/2 animate-pulse rounded bg-black/[0.05] dark:bg-white/[0.05]" />
              ))}
              <div className="h-11 animate-pulse rounded-full bg-black/[0.06] dark:bg-white/[0.06]" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (plans.length === 0) {
    return (
      <div className="mx-auto mt-10 flex max-w-lg flex-col items-center rounded-3xl border border-dashed border-black/15 bg-gray-50/80 px-6 py-12 text-center dark:border-white/15 dark:bg-[#141414]">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-pink-50 text-[#ff5870] dark:bg-[#ff5870]/15">
          <CalendarX2 size={26} aria-hidden />
        </span>
        <h3 className="mt-4 text-lg font-semibold text-black dark:text-white">No plans for today yet</h3>
        <p className="mt-1.5 max-w-sm text-sm text-black/60 dark:text-white/60">
          {viewer === "admin"
            ? "Members' plans for today will show up here."
            : "Nothing is happening later today right now. Start one yourself, or see what's coming up next."}
        </p>
        {viewer !== "admin" && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href={signedIn ? "/plan/create-my-plan" : "/auth/sign-up"}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#ff5870] to-[#ff7651] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#ff5870]/25 transition duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-[#ff5870]/40 hover:brightness-110 active:translate-y-0 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5870]"
          >
            <CalendarPlus size={16} aria-hidden />
            Create a plan
          </Link>
          <Link
            href="/discover"
            className="inline-flex items-center gap-2 rounded-full border border-black/15 px-5 py-2.5 text-sm font-semibold text-black transition duration-300 hover:-translate-y-0.5 hover:border-[#ff5870] hover:text-[#ff5870] active:scale-[0.97] dark:border-white/20 dark:text-white dark:hover:border-[#ff5870] dark:hover:text-[#ff5870]"
          >
            Browse upcoming plans
          </Link>
        </div>
        )}
      </div>
    );
  }

  return (
    <div data-stagger=".swiper-slide" className="mx-auto mt-10 max-w-6xl">
      <p className="mb-5 text-sm font-medium text-black/60 dark:text-white/60">
        {plans.length} {plans.length === 1 ? "plan" : "plans"} happening today
      </p>
      <Swiper
        spaceBetween={20}
        slidesPerView={1.15}
        grabCursor
        breakpoints={{
          640: { slidesPerView: 1.7 },
          1024: { slidesPerView: 2.25 },
          1280: { slidesPerView: 3.25 },
        }}
        className="!pb-2"
      >
        {plans.map((plan) => (
          <SwiperSlide key={plan.id} className="!h-auto">
            <Link href={planHref(plan)} aria-label={`${plan.title}: ${planCta}`} className={cardClass}>
              <div className="relative aspect-[4/3] overflow-hidden bg-black/5 dark:bg-white/5">
                <Image
                  src={plan.photo ?? FALLBACK_IMAGE}
                  alt={plan.title}
                  fill
                  sizes="(min-width: 1280px) 30vw, (min-width: 640px) 50vw, 90vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
                  {createElement(iconFor(plan.category.icon), { size: 13, "aria-hidden": true })}
                  {plan.category.name}
                </span>
                <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-black">
                  Today
                </span>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <h3 className="line-clamp-1 text-lg font-semibold text-black transition-colors group-hover:text-[#ff5870] dark:text-white" title={plan.title}>
                  {plan.title}
                </h3>

                <div className="mb-4 mt-3 space-y-1.5 text-sm text-black/60 dark:text-white/60">
                  <div className="flex items-center gap-2">
                    <MapPin size={15} className="shrink-0" aria-hidden />
                    <span className="truncate">{plan.city}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock size={15} className="shrink-0" aria-hidden />
                    Today, {timeOf(plan.startsAt)}
                  </div>
                  <div className="flex items-center gap-2">
                    <User size={15} className="shrink-0" aria-hidden />
                    <span className="truncate">
                      Hosted by {plan.hostName}, {plan.organizerAge}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CreditCard size={15} className="shrink-0" aria-hidden />
                    Payment: {paymentLabel(plan.paymentSplit)}
                  </div>
                </div>

                <span className="mt-auto flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#ff5870] to-[#ff7651] py-3 text-sm font-semibold text-white shadow-lg shadow-[#ff5870]/25 transition duration-300 group-hover:shadow-xl group-hover:shadow-[#ff5870]/40 group-hover:brightness-110">
                  {planCta}
                  <ArrowUpRight
                    size={15}
                    aria-hidden
                    className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  />
                </span>
              </div>
            </Link>
          </SwiperSlide>
        ))}
        {viewer !== "admin" && (
          <SwiperSlide className="!h-auto">
            <Link
              href={signedIn ? "/plan/create-my-plan" : "/auth/sign-up"}
              className="group flex h-full min-h-[320px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#ff5870]/40 bg-gradient-to-br from-[#ff5870]/[0.06] to-[#ff7651]/[0.06] p-8 text-center transition duration-300 hover:-translate-y-1 hover:border-[#ff5870] hover:shadow-xl hover:shadow-[#ff5870]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5870]"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-white shadow-lg shadow-[#ff5870]/30 transition-transform duration-300 group-hover:scale-110">
                <CalendarPlus size={24} aria-hidden />
              </span>
              <h3 className="mt-4 text-lg font-semibold text-black dark:text-white">
                {signedIn ? "Got a plan for today?" : "Want in on today\u2019s plans?"}
              </h3>
              <p className="mt-1.5 max-w-[240px] text-sm text-black/60 dark:text-white/60">
                {signedIn
                  ? "Post it in a minute and meet people who want to do the same."
                  : "Create a free account to join plans or post your own."}
              </p>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#ff5870]">
                {signedIn ? "Create a plan" : "Join for Free"}
                <ArrowRight size={15} aria-hidden className="transition-transform duration-300 group-hover:translate-x-1" />
              </span>
            </Link>
          </SwiperSlide>
        )}
      </Swiper>
      <div className="mt-8 flex justify-center">
        <Link
          href={viewer === "admin" ? "/admin/plans" : signedIn ? "/discover" : "/auth/sign-up"}
          className="group inline-flex items-center gap-2 rounded-full border border-black/15 px-5 py-2.5 text-sm font-semibold text-black transition duration-300 hover:-translate-y-0.5 hover:border-[#ff5870] hover:text-[#ff5870] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5870] dark:border-white/20 dark:text-white dark:hover:border-[#ff5870] dark:hover:text-[#ff5870]"
        >
          {viewer === "admin" ? "Review all plans" : "See all upcoming plans"}
          <ArrowRight size={15} aria-hidden className="transition-transform duration-300 group-hover:translate-x-1" />
        </Link>
      </div>
    </div>
  );
}
