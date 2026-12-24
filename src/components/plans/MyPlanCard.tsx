"use client";

import Image from "next/image";
import Link from "next/link";
import { createElement, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { BadgeCheck, Ban, Bell, CalendarDays, Eye, Link2, Loader2, MapPin, MoreVertical, UsersRound } from "lucide-react";
import { useCategories } from "@/hooks/use-taxonomy";
import { apiDelete, errorMessage } from "@/lib/api-client";
import { formatPlanWhen, planImage } from "@/lib/plans";
import type { PlanPrivate } from "@/types";

export type MyPlan = PlanPrivate & { pendingRequests: number; views: number };

const menuItem =
  "flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] hover:bg-black/5 dark:hover:bg-white/10";

/** One of the organizer's own plans: opens the plan; the footer shows requests and views and holds the plan menu. */
export default function MyPlanCard({ plan, onCancelled }: { plan: MyPlan; onCancelled: (id: string) => void }) {
  const categories = useCategories();
  const Icon = categories.icon(plan.category);
  const href = `/plan/my-plan/${plan.id}`;
  const canCancel = (plan.status === "ACTIVE" || plan.status === "MATCHED") && new Date(plan.startsAt) > new Date();

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMenuOpen) return;
    const close = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setIsMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [isMenuOpen]);

  async function copyLink() {
    setIsMenuOpen(false);
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${href}`);
      toast.success("Plan link copied");
    } catch {
      toast.error("Couldn't copy the link");
    }
  }

  async function cancelPlan() {
    setIsCancelling(true);
    const result = await apiDelete(`/api/plans/${plan.id}`);
    setIsCancelling(false);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    setIsConfirmOpen(false);
    toast.success("Plan cancelled");
    onCancelled(plan.id);
  }

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-xl border border-black/10 bg-white transition-colors hover:border-[#ff5870]/60 dark:border-white/10 dark:bg-[#111]">
      <Link href={href} className="block">
        <div className="relative h-40 w-full overflow-hidden">
          <Image
            src={planImage(plan)}
            alt={plan.title}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1280px) 33vw, 25vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <span className="absolute left-2.5 top-2.5 flex items-center gap-1 rounded-full bg-[#ff5870] px-2.5 py-1 text-[11px] font-semibold text-white">
            {Icon && createElement(Icon, { size: 11 })}
            {categories.label(plan.category)}
          </span>
          {plan.status !== "ACTIVE" && (
            <span className="absolute right-2.5 top-2.5 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-semibold capitalize text-white">
              {plan.status.toLowerCase()}
            </span>
          )}
          <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-black/85 to-transparent p-2.5 pt-6">
            <span className="relative flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white/40 bg-gradient-to-br from-[#ff9472] to-[#ff5870] text-xs font-semibold text-white">
              {plan.organizer.firstName.charAt(0)}
              {plan.organizer.avatar && (
                <Image src={plan.organizer.avatar.url} alt="" fill sizes="28px" className="object-cover" />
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

        <div className="px-3 pt-3">
          <h3 className="truncate text-sm font-semibold">{plan.title}</h3>
          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-black/60 dark:text-white/60">
            <CalendarDays size={12} /> {formatPlanWhen(plan.startsAt)}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-black/60 dark:text-white/60">
            <MapPin size={12} /> {plan.city}
          </p>
        </div>
      </Link>

      <div className="mx-3 mb-2 mt-3 flex items-center justify-between border-t border-black/10 pt-1.5 text-black/60 dark:border-white/10 dark:text-white/60">
        <Link
          href={`${href}#requests`}
          title="Join requests"
          aria-label={`${plan.pendingRequests} pending join ${plan.pendingRequests === 1 ? "request" : "requests"}`}
          className="flex h-8 items-center gap-1.5 rounded-md px-2 text-xs hover:bg-black/5 hover:text-[#ff5870] dark:hover:bg-white/10"
        >
          <Bell size={15} />
          <span className={plan.pendingRequests > 0 ? "font-semibold text-[#ff5870]" : undefined}>
            {plan.pendingRequests}
          </span>
        </Link>

        <span
          title="Views"
          aria-label={`${plan.views} ${plan.views === 1 ? "view" : "views"}`}
          className="flex h-8 items-center gap-1.5 px-2 text-xs"
        >
          <Eye size={15} />
          <span className="tabular-nums">{plan.views}</span>
        </span>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            aria-label="Plan options"
            aria-haspopup="menu"
            aria-expanded={isMenuOpen}
            onClick={() => setIsMenuOpen((open) => !open)}
            className="flex size-8 items-center justify-center rounded-md hover:bg-black/5 hover:text-black dark:hover:bg-white/10 dark:hover:text-white"
          >
            <MoreVertical size={15} />
          </button>
          {isMenuOpen && (
            <div
              role="menu"
              className="absolute bottom-full right-0 z-20 mb-1 w-44 overflow-hidden rounded-lg border border-black/10 bg-white py-1 text-black shadow-xl dark:border-white/15 dark:bg-[#1a1a1a] dark:text-white"
            >
              <Link role="menuitem" href={href} className={menuItem}>
                <Eye size={14} /> View details
              </Link>
              <Link role="menuitem" href={`${href}#requests`} className={menuItem}>
                <UsersRound size={14} /> Join requests
              </Link>
              <button role="menuitem" type="button" onClick={() => void copyLink()} className={menuItem}>
                <Link2 size={14} /> Copy link
              </button>
              {canCancel && (
                <button
                  role="menuitem"
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    setIsConfirmOpen(true);
                  }}
                  className={`${menuItem} text-[#e5364f]`}
                >
                  <Ban size={14} /> Cancel plan
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {isConfirmOpen && (
        <CancelPlanDialog
          title={plan.title}
          isMatched={plan.status === "MATCHED"}
          isCancelling={isCancelling}
          onConfirm={() => void cancelPlan()}
          onClose={() => !isCancelling && setIsConfirmOpen(false)}
        />
      )}
    </div>
  );
}

function CancelPlanDialog({
  title,
  isMatched,
  isCancelling,
  onConfirm,
  onClose,
}: {
  title: string;
  isMatched: boolean;
  isCancelling: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="cancel-plan-title"
        className="w-full max-w-sm rounded-xl border border-black/10 bg-white p-5 text-black shadow-2xl dark:border-white/15 dark:bg-[#111] dark:text-white"
      >
        <h2 id="cancel-plan-title" className="text-lg font-semibold">
          Cancel this plan?
        </h2>
        <p className="mt-2 text-sm text-black/60 [overflow-wrap:anywhere] dark:text-white/60">
          &ldquo;{title}&rdquo; will be closed and pending requests declined.
          {isMatched && " Your match is told the plan was cancelled; your chat stays open."} This can&apos;t be undone.
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isCancelling}
            className="h-10 rounded-md border border-black/15 px-4 text-sm font-semibold hover:bg-black/5 disabled:opacity-60 dark:border-white/20 dark:hover:bg-white/10"
          >
            Keep plan
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isCancelling}
            autoFocus
            className="flex h-10 items-center gap-2 rounded-md bg-[#e5364f] px-4 text-sm font-semibold text-white hover:bg-[#cc2c44] disabled:opacity-60"
          >
            {isCancelling && <Loader2 size={15} className="animate-spin" />}
            Cancel plan
          </button>
        </div>
      </div>
    </div>
  );
}
