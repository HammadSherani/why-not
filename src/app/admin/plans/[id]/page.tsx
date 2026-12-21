"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  Clock3,
  CreditCard,
  Eye,
  Handshake,
  MapPin,
  MessageSquare,
  Send,
  Shirt,
  Sparkles,
  UserRound,
  XCircle,
} from "lucide-react";
import CancelPlanModal from "@/components/admin/CancelPlanModal";
import PlanThumb from "@/components/admin/PlanThumb";
import { AdminEmpty, KycPill, adminButton } from "@/components/admin/controls";
import { AdminCard, Avatar, StatusPill, formatDateTime } from "@/components/admin/ui";
import DynamicIcon from "@/components/ui/DynamicIcon";
import { useCategories } from "@/hooks/use-taxonomy";
import { apiGet, errorMessage } from "@/lib/api-client";
import { formatDuration, formatPlanDateTime, paymentLabel } from "@/lib/plans";
import type { AdminPlanDetail, AdminPlanPerson, RequestStatus } from "@/types";

const requestStatusPill: Record<RequestStatus, { tone: "blue" | "green" | "red" | "gray"; label: string }> = {
  PENDING: { tone: "blue", label: "Pending" },
  ACCEPTED: { tone: "green", label: "Accepted" },
  REJECTED: { tone: "red", label: "Declined" },
  CANCELLED: { tone: "gray", label: "Withdrawn" },
};

export default function AdminPlanDetailPage() {
  const { id } = useParams<{ id: string }>();
  const categories = useCategories();
  const [plan, setPlan] = useState<AdminPlanDetail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await apiGet<AdminPlanDetail>(`/api/admin/plans/${id}`);
    if (result.success) {
      setPlan(result.data);
      setError(null);
    } else if (result.code === "PLAN_NOT_FOUND") setNotFound(true);
    else setError(errorMessage(result));
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  if (notFound) {
    return (
      <>
        <BackLink />
        <AdminCard>
          <AdminEmpty icon={<CalendarDays size={22} />} title="Plan not found" description="This plan does not exist or was deleted." />
        </AdminCard>
      </>
    );
  }

  if (!plan && error) {
    return (
      <>
        <BackLink />
        <AdminCard>
          <AdminEmpty
            icon={<CalendarDays size={22} />}
            title="Could not load this plan"
            description={error}
            action={
              <button type="button" onClick={() => void load()} className={adminButton.secondary}>
                Try again
              </button>
            }
          />
        </AdminCard>
      </>
    );
  }

  if (!plan) return <DetailSkeleton />;

  const duration = formatDuration(plan.durationMinutes);
  const pendingCount = plan.requests.filter((r) => r.status === "PENDING").length;

  return (
    <>
      <BackLink />

      {/* Plan header & details */}
      <AdminCard className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ff5870]/10 px-2.5 py-1 text-xs font-medium text-[#ff5870]">
                <DynamicIcon name={categories.find(plan.category)?.icon} size={13} />
                {categories.label(plan.category)}
              </span>
              <StatusPill tone={plan.state.tone}>{plan.state.label}</StatusPill>
            </div>
            <h1 className="mt-2.5 text-xl font-semibold tracking-tight sm:text-2xl">{plan.title}</h1>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-black/70 dark:text-white/75">{plan.description}</p>
          </div>

          {plan.state.label === "Live" && (
            <button type="button" onClick={() => setConfirmCancel(true)} className={adminButton.danger}>
              <XCircle size={15} /> Cancel plan
            </button>
          )}
        </div>

        <div className="mt-5 grid gap-3 border-t border-black/[0.06] pt-4 text-[13px] dark:border-white/10 sm:grid-cols-2 lg:grid-cols-3">
          <MetaItem icon={CalendarDays} label="When" value={formatPlanDateTime(plan.startsAt)} />
          <MetaItem icon={MapPin} label="Public area" value={plan.city} />
          <MetaItem
            icon={Sparkles}
            label="Private venue"
            value={plan.venueAddress ? `${plan.venueName} · ${plan.venueAddress}` : plan.venueName}
          />
          <MetaItem icon={CreditCard} label="Payment split" value={paymentLabel(plan.paymentSplit)} />
          {duration && <MetaItem icon={Clock3} label="Duration" value={duration} />}
          {plan.dressCode && <MetaItem icon={Shirt} label="Dress code" value={plan.dressCode} />}
        </div>

        {plan.photos.length > 0 && (
          <div className="mt-5 border-t border-black/[0.06] pt-4 dark:border-white/10">
            <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-black/45 dark:text-white/45">
              Plan photos ({plan.photos.length})
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
              {plan.photos.map((photo, index) => (
                <div key={photo.publicId} className="relative aspect-square overflow-hidden rounded-xl bg-black/5 dark:bg-white/10">
                  <PlanThumb url={photo.url} alt={`${plan.title} photo ${index + 1}`} sizes="180px" />
                </div>
              ))}
            </div>
          </div>
        )}
      </AdminCard>

      {/* Stats */}
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={Eye} label="Views" value={plan.viewCount} />
        <StatTile icon={Send} label="Total requests" value={plan.requests.length} />
        <StatTile icon={Clock3} label="Pending requests" value={pendingCount} />
        <StatTile icon={XCircle} label="Skips" value={plan.skipsCount} />
      </div>

      {/* People: Organizer + Matched Participant */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <PersonCard title="Organizer" subtitle={`Posted ${formatDateTime(plan.createdAt)} · Age ${plan.organizerAge}`} person={plan.organizer} />

        {plan.match ? (
          <AdminCard className="p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Handshake size={16} className="text-[#ff5870]" />
                <h2 className="text-sm font-semibold">Matched participant</h2>
              </div>
              <StatusPill tone="coral">Matched {formatDateTime(plan.match.createdAt)}</StatusPill>
            </div>
            <div className="mt-4">
              <PersonRow person={plan.match.participant} />
            </div>
            <div className="mt-4 rounded-xl bg-black/[0.03] px-3.5 py-2.5 text-xs dark:bg-white/[0.04]">
              <div className="flex items-center justify-between text-black/55 dark:text-white/55">
                <span className="flex items-center gap-1.5 font-medium">
                  <MessageSquare size={13} /> {plan.match.messagesCount} chat message{plan.match.messagesCount === 1 ? "" : "s"}
                </span>
                {plan.match.lastMessageAt && <span>Last message {formatDateTime(plan.match.lastMessageAt)}</span>}
              </div>
              {plan.match.lastMessagePreview && (
                <p className="mt-1 truncate text-black/75 dark:text-white/80">&ldquo;{plan.match.lastMessagePreview}&rdquo;</p>
              )}
            </div>
          </AdminCard>
        ) : (
          <AdminCard className="p-5">
            <div className="flex items-center gap-2">
              <Handshake size={16} className="text-black/45 dark:text-white/45" />
              <h2 className="text-sm font-semibold">Match status</h2>
            </div>
            <p className="mt-3 text-[13px] text-black/55 dark:text-white/55">
              No participant has been matched with this plan yet.
            </p>
          </AdminCard>
        )}
      </div>

      {/* All Join Requests */}
      <AdminCard className="mt-5 overflow-hidden">
        <div className="flex items-center justify-between border-b border-black/[0.06] px-5 py-4 dark:border-white/10">
          <div>
            <h2 className="text-base font-semibold">Join requests ({plan.requests.length})</h2>
            <p className="text-xs text-black/50 dark:text-white/50">Every user who asked to join this plan</p>
          </div>
        </div>

        {plan.requests.length === 0 ? (
          <AdminEmpty
            icon={<Send size={20} />}
            title="No requests yet"
            description="Users who swipe right on this plan appear here."
          />
        ) : (
          <div className="thin-scrollbar overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-black/[0.06] bg-black/[0.02] text-[11px] uppercase tracking-wide text-black/45 dark:border-white/10 dark:bg-white/[0.02] dark:text-white/45">
                  <th className="px-5 py-2.5 font-semibold">Requester</th>
                  <th className="px-3 py-2.5 font-semibold">KYC</th>
                  <th className="px-3 py-2.5 font-semibold">Message</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-5 py-2.5 text-right font-semibold">Requested</th>
                </tr>
              </thead>
              <tbody>
                {plan.requests.map((request) => {
                  const pill = requestStatusPill[request.status];
                  return (
                    <tr
                      key={request.id}
                      className="border-b border-black/[0.05] last:border-0 hover:bg-black/[0.015] dark:border-white/[0.06] dark:hover:bg-white/[0.02]"
                    >
                      <td className="px-5 py-3">
                        <Link href={`/admin/users/${request.requester.id}`} className="inline-flex items-center gap-3 hover:text-[#ff5870]">
                          <Avatar name={request.requester.name} url={request.requester.avatarUrl} size={34} />
                          <div className="min-w-0">
                            <p className="truncate font-medium">{request.requester.name}</p>
                            <p className="truncate text-xs text-black/50 dark:text-white/50">
                              {request.requester.username ? `@${request.requester.username} · ` : ""}
                              {request.requester.email}
                            </p>
                          </div>
                        </Link>
                      </td>
                      <td className="px-3 py-3">
                        <KycPill status={request.requester.verificationStatus} />
                      </td>
                      <td className="max-w-[260px] px-3 py-3 text-black/70 dark:text-white/75">
                        {request.message ? (
                          <span className="line-clamp-2">{request.message}</span>
                        ) : (
                          <span className="text-black/35 dark:text-white/35">No message</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <StatusPill tone={pill.tone}>{pill.label}</StatusPill>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right text-xs text-black/55 dark:text-white/55">
                        {formatDateTime(request.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      {confirmCancel && (
        <CancelPlanModal
          plan={plan}
          onClose={() => setConfirmCancel(false)}
          onDone={() => {
            setConfirmCancel(false);
            void load();
          }}
        />
      )}
    </>
  );
}

function BackLink() {
  return (
    <Link
      href="/admin/plans"
      className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-black/55 hover:text-black dark:text-white/55 dark:hover:text-white"
    >
      <ArrowLeft size={15} /> Back to Plans
    </Link>
  );
}

function MetaItem({ icon: Icon, label, value }: { icon: typeof CalendarDays; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl bg-black/[0.025] px-3.5 py-2.5 dark:bg-white/[0.03]">
      <Icon size={15} className="mt-0.5 shrink-0 text-[#ff5870]" />
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wide text-black/45 dark:text-white/45">{label}</p>
        <p className="mt-0.5 break-words font-medium text-black/85 dark:text-white/90">{value}</p>
      </div>
    </div>
  );
}

function StatTile({ icon: Icon, label, value }: { icon: typeof Eye; label: string; value: number }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-black/[0.07] bg-white p-4 dark:border-white/10 dark:bg-[#141414]">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#ff5870]/10 text-[#ff5870]">
        <Icon size={18} />
      </span>
      <div>
        <p className="text-xl font-semibold tabular-nums leading-tight">{value}</p>
        <p className="text-xs text-black/50 dark:text-white/50">{label}</p>
      </div>
    </div>
  );
}

function PersonCard({ title, subtitle, person }: { title: string; subtitle: string; person: AdminPlanPerson }) {
  return (
    <AdminCard className="p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <UserRound size={16} className="text-[#ff5870]" />
          <h2 className="text-sm font-semibold">{title}</h2>
        </div>
        <span className="text-xs text-black/45 dark:text-white/45">{subtitle}</span>
      </div>
      <div className="mt-4">
        <PersonRow person={person} />
      </div>
    </AdminCard>
  );
}

function PersonRow({ person }: { person: AdminPlanPerson }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <Link href={`/admin/users/${person.id}`} className="flex min-w-0 items-center gap-3 hover:text-[#ff5870]">
        <Avatar name={person.name} url={person.avatarUrl} size={42} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{person.name}</p>
          <p className="truncate text-xs text-black/55 dark:text-white/55">
            {person.username ? `@${person.username} · ` : ""}
            {person.email}
          </p>
        </div>
      </Link>
      <KycPill status={person.verificationStatus} />
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-5">
      <div className="h-5 w-28 animate-pulse rounded bg-black/[0.06] dark:bg-white/10" />
      <AdminCard className="space-y-4 p-6">
        <div className="h-6 w-48 animate-pulse rounded bg-black/[0.07] dark:bg-white/10" />
        <div className="h-4 w-full max-w-xl animate-pulse rounded bg-black/[0.05] dark:bg-white/[0.08]" />
        <div className="grid gap-3 sm:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-black/[0.04] dark:bg-white/[0.06]" />
          ))}
        </div>
      </AdminCard>
    </div>
  );
}
