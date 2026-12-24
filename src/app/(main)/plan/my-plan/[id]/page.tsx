"use client";

import Image from "next/image";
import { useCategories } from "@/hooks/use-taxonomy";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type ComponentType } from "react";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  ArrowLeftRight,
  BadgeCheck,
  Ban,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Eye,
  Heart,
  MapPin,
  Shirt,
  UserRound,
} from "lucide-react";
import { apiGet, apiPost, errorMessage } from "@/lib/api-client";
import { formatDuration, formatPlanDateTime, paymentLabel, planImage } from "@/lib/plans";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import { ListRowsSkeleton } from "@/components/ui/page-skeletons";
import { celebrateMatch } from "@/components/plans/MatchCelebration";
import type { JoinRequest, PlanDetail } from "@/types";


const avatarGradients = [
  "from-[#ff9472] to-[#ff5870]",
  "from-[#6a5cff] to-[#3d2b9e]",
  "from-[#4ade80] to-[#0f9b6c]",
  "from-[#38bdf8] to-[#2563eb]",
];

export default function MyPlanDetailPage() {
  const categories = useCategories();
  const params = useParams<{ id: string }>();
  const [detail, setDetail] = useState<PlanDetail | null>(null);
  // Why the plan can't be shown: not found, or a block between you and the organizer.
  const [notFound, setNotFound] = useState<{ message: string; code?: string } | null>(null);
  // When the detail was loaded; "Live" vs "Ended" is judged against it rather than during render.
  const [loadedAt, setLoadedAt] = useState(0);
  const router = useRouter();
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);
  const [isRequesting, setIsRequesting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiGet<PlanDetail>(`/api/plans/${params.id}`).then((result) => {
      if (cancelled) return;
      if (result.success) {
        setDetail(result.data);
        setLoadedAt(Date.now());
      } else setNotFound({ message: result.error, code: result.code });
    });
    return () => {
      cancelled = true;
    };
  }, [params.id]);

  // Opened from a card's requests button (…#requests): the list only exists once the plan has loaded.
  const isOrganizer = detail?.role === "organizer";
  useEffect(() => {
    if (isOrganizer && window.location.hash === "#requests") {
      document.getElementById("requests")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [isOrganizer]);

  async function handleAccept(request: JoinRequest) {
    if (detail?.role !== "organizer") return;
    setBusyRequestId(request.id);
    const result = await apiPost<{ match: { id: string } }>(`/api/requests/${request.id}/accept`);
    setBusyRequestId(null);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    // Accepting matches the plan; the other pending requests are declined by the server.
    setDetail({
      ...detail,
      plan: { ...detail.plan, status: "MATCHED" },
      stats: { ...detail.stats, pending: 0, accepted: detail.stats.accepted + 1 },
      requests: [],
    });
    celebrateMatch(result.data.match.id);
  }

  async function handleRequestToJoin() {
    if (detail?.role !== "viewer") return;
    setIsRequesting(true);
    const result = await apiPost(`/api/plans/${detail.plan.id}/request`, {});
    setIsRequesting(false);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    setDetail({ ...detail, myRequestStatus: "PENDING" });
    toast.success(`Request sent to ${detail.plan.organizer.firstName}`);
  }

  async function handleDecline(request: JoinRequest) {
    if (detail?.role !== "organizer") return;
    setBusyRequestId(request.id);
    const result = await apiPost(`/api/requests/${request.id}/decline`);
    setBusyRequestId(null);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    setDetail({
      ...detail,
      stats: { ...detail.stats, pending: detail.stats.pending - 1 },
      requests: detail.requests.filter((item) => item.id !== request.id),
    });
  }

  if (notFound) {
    return (
      <div className="w-full px-6 pb-12 sm:px-10 lg:px-16 xl:px-24">
        <Link href="/plan/my-plan" className="inline-flex items-center gap-1.5 text-sm text-black/60 hover:text-black dark:text-white/60 dark:hover:text-white">
          <ArrowLeft size={15} /> Back to My Plan
        </Link>
        <div className="mt-6 flex max-w-lg items-start gap-3 rounded-xl border border-black/10 bg-black/[0.02] p-4 dark:border-white/10 dark:bg-[#101010]">
          {notFound.code?.startsWith("BLOCKED") && <Ban size={18} className="mt-0.5 shrink-0 text-[#ff5870]" />}
          <div>
            <p className="text-sm text-black/70 dark:text-white/70">{notFound.message}</p>
            {notFound.code === "BLOCKED_BY_YOU" && (
              <Link href="/profile/account-safety" className="mt-2 inline-block text-sm font-semibold text-[#ff5870] hover:underline">
                Manage blocked people
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!detail) return <PlanDetailSkeleton />;

  const { plan } = detail;
  const CategoryIcon = categories.icon(plan.category);
  const isUpcoming = new Date(plan.startsAt).getTime() > loadedAt;
  const statusLabel =
    plan.status === "ACTIVE" ? (isUpcoming ? "Live" : "Ended") : plan.status === "MATCHED" ? "Matched" : plan.status === "CANCELLED" ? "Cancelled" : "Ended";
  const venue = "venueName" in plan ? plan.venueName : null;
  const stats =
    detail.role === "organizer"
      ? [
          { label: "Views", value: detail.stats.views, icon: Eye, iconClass: "bg-[#3d3a86]/15 text-[#5e59c9] dark:bg-[#3d3a86]/50 dark:text-[#a5a3ff]" },
          { label: "Like", value: detail.stats.likes, icon: Heart, iconClass: "bg-[#ff6b81]/15 text-[#d9385a] dark:bg-[#5c1f2e]/60 dark:text-[#ff6b81]" },
          { label: "Join Request", value: detail.stats.pending, icon: UserRound, iconClass: "bg-[#ffb37a]/20 text-[#b25c1a] dark:bg-[#5c3323]/60 dark:text-[#ffb37a]" },
          { label: "Accepted", value: detail.stats.accepted, icon: CheckCircle2, iconClass: "bg-[#4ade80]/15 text-[#1f9d5c] dark:bg-[#1f4a34]/60 dark:text-[#4ade80]" },
        ]
      : [];
  const duration = formatDuration(plan.durationMinutes);

  return (
    <div className="w-full px-6 pb-12 sm:px-10 lg:px-16 xl:px-24">
      {detail.role === "organizer" ? (
        <Link href="/plan/my-plan" className="inline-flex items-center gap-1.5 text-sm text-black/60 hover:text-black dark:text-white/60 dark:hover:text-white">
          <ArrowLeft size={15} /> Back to My Plan
        </Link>
      ) : (
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-1.5 text-sm text-black/60 hover:text-black dark:text-white/60 dark:hover:text-white"
        >
          <ArrowLeft size={15} /> Back
        </button>
      )}

      <h1 className="mt-3 text-3xl font-semibold">{plan.title}</h1>
      {detail.role !== "organizer" && (
        <p className="mt-1 text-sm text-black/60 dark:text-white/60">
          Hosted by{" "}
          <Link href={`/users/${plan.organizer.id}`} className="font-semibold text-[#ff5870] hover:underline">
            {plan.organizer.firstName}
          </Link>
          , {plan.organizerAge}
        </p>
      )}

      <div className="mt-6 rounded-xl border border-black/10 bg-black/[0.02] p-5 dark:border-white/10 dark:bg-[#101010]">
        <div className="grid gap-6 lg:grid-cols-[280px_1fr_auto] lg:items-start">
          <div className="relative h-56 w-full overflow-hidden rounded-lg lg:h-full lg:min-h-56">
            <Image
              src={planImage(plan)}
              alt={plan.title}
              fill
              sizes="(max-width: 1024px) 100vw, 280px"
              className="object-cover"
            />
            <span className="absolute left-3 top-3 rounded-md bg-[#ff5870] px-2.5 py-1 text-xs font-semibold text-white">
              {statusLabel}
            </span>
          </div>

          <div>
            <h2 className="text-lg font-semibold">{plan.title}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-black/70 dark:text-white/70">
              <Tag icon={CategoryIcon}>{categories.label(plan.category)}</Tag>
              <Tag icon={CalendarDays}>{formatPlanDateTime(plan.startsAt)}</Tag>
              <Tag icon={MapPin}>{venue ? `${venue}, ${plan.city}` : plan.city}</Tag>
            </div>

            <p className="mt-3 max-w-xl text-sm text-black/60 dark:text-white/60">{plan.description}</p>

            <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-black/70 dark:text-white/70">
              <Tag icon={ArrowLeftRight}>{paymentLabel(plan.paymentSplit)}</Tag>
              {duration && <Tag icon={Clock3}>{duration}</Tag>}
              {plan.dressCode && <Tag icon={Shirt}>{plan.dressCode}</Tag>}
            </div>
          </div>

          {detail.role === "viewer" && (
            <div className="lg:w-64">
              {detail.myRequestStatus === null && plan.status === "ACTIVE" && isUpcoming ? (
                <button
                  type="button"
                  onClick={handleRequestToJoin}
                  disabled={isRequesting}
                  className="h-11 w-full rounded-md bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
                >
                  Request to join
                </button>
              ) : (
                <p className="rounded-lg border border-black/10 bg-white p-3 text-sm text-black/60 dark:border-white/10 dark:bg-white/[0.02] dark:text-white/60">
                  {detail.myRequestStatus === "PENDING"
                    ? `Request sent. Waiting for ${plan.organizer.firstName} to respond.`
                    : detail.myRequestStatus === "REJECTED" || detail.myRequestStatus === "CANCELLED"
                      ? "This plan didn't work out this time."
                      : "This plan is no longer taking requests."}
                </p>
              )}
              <p className="mt-2 text-xs text-black/60 dark:text-white/60">The exact venue is shared after you match.</p>
            </div>
          )}

          {detail.role === "participant" && detail.block && (
            <p className="flex items-start gap-2 rounded-lg border border-[#ff5870]/30 bg-[#ff5870]/10 p-3 text-sm text-black/70 lg:w-64 dark:text-white/70">
              <Ban size={16} className="mt-0.5 shrink-0 text-[#ff5870]" />
              {detail.block === "byMe" ? (
                <span>
                  You blocked {plan.organizer.firstName}. Your chat is still there, but no new messages until you{" "}
                  <Link href="/profile/account-safety" className="font-semibold text-[#ff5870] hover:underline">
                    unblock
                  </Link>
                  .
                </span>
              ) : (
                <span>{plan.organizer.firstName} has blocked you. You can read your chat but can&apos;t send messages.</span>
              )}
            </p>
          )}

          {detail.role === "participant" && (
            <Link
              href={`/chat?match=${detail.matchId}`}
              className="flex h-11 items-center justify-center rounded-md bg-gradient-to-r from-[#ff5870] to-[#ff7651] px-5 text-sm font-semibold text-white hover:opacity-90 lg:w-64"
            >
              Open chat
            </Link>
          )}

          {stats.length > 0 && (
            <div className="grid grid-cols-2 gap-3 lg:w-64">
              {stats.map(({ label, value, icon: Icon, iconClass }) => (
                <div
                  key={label}
                  className="flex items-center gap-3 rounded-lg border border-black/10 bg-white p-3 dark:border-white/10 dark:bg-white/[0.02]"
                >
                  <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${iconClass}`}>
                    <Icon size={17} />
                  </span>
                  <div>
                    <p className="text-base font-semibold leading-tight">{value}</p>
                    <p className="text-xs text-black/60 dark:text-white/60">{label}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-5 border-t border-black/10 pt-4 text-xs text-black/60 dark:border-white/10 dark:text-white/60">
          Published on:{" "}
          {new Date(plan.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
        </div>
      </div>

      {detail.role === "organizer" && (
        <>
          <h2 id="requests" className="mt-8 scroll-mt-24 text-lg font-semibold">
            Responses: {detail.requests.length}
          </h2>

          <div className="mt-4 space-y-3">
            {detail.requests.map((request, index) => {
              const age = request.requester.age;
              return (
                <div
                  key={request.id}
                  className="flex flex-col gap-4 rounded-xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-[#111] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex gap-3">
                    <InitialAvatar
                      name={request.requester.firstName}
                      photo={request.requester.avatar?.url}
                      gradient={avatarGradients[index % avatarGradients.length]}
                      className="size-12 shrink-0 text-base"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
                        <Link href={`/users/${request.requester.id}`} className="hover:text-[#ff5870] hover:underline">
                          {request.requester.firstName}
                          {age !== null && `, ${age}`}
                        </Link>
                        {request.requester.verificationStatus === "VERIFIED" && (
                          <BadgeCheck size={14} className="text-[#ff5870]" />
                        )}
                        {request.requester.location && (
                          <span className="ml-1 text-xs font-normal text-black/60 dark:text-white/60">
                            {request.requester.location}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 max-w-md text-sm text-black/60 dark:text-white/60">
                        {request.message || "Would like to join your plan."}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3 sm:shrink-0">
                    <button
                      type="button"
                      onClick={() => handleAccept(request)}
                      disabled={busyRequestId !== null}
                      className="rounded-md bg-gradient-to-r from-[#ff5870] to-[#ff7651] px-5 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecline(request)}
                      disabled={busyRequestId !== null}
                      className="rounded-md border border-black/20 px-5 py-2 text-sm font-semibold text-black hover:bg-black/5 disabled:opacity-60 dark:border-white/25 dark:text-white dark:hover:bg-white/10"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              );
            })}

            {detail.requests.length === 0 && (
              <p className="rounded-xl border border-black/10 bg-white p-6 text-center text-sm text-black/60 dark:border-white/10 dark:bg-[#111] dark:text-white/60">
                {plan.status === "MATCHED" ? "You've matched for this plan." : "No pending responses."}
              </p>
            )}
          </div>
        </>
      )}

    </div>
  );
}

function Tag({ icon: Icon, children }: { icon: ComponentType<{ size?: number }>; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <Icon size={14} />
      {children}
    </span>
  );
}

function InitialAvatar({
  name,
  photo,
  gradient,
  className = "",
}: {
  name: string;
  photo?: string | null;
  gradient: string;
  className?: string;
}) {
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-full border-2 border-black/10 bg-gradient-to-br font-semibold text-white dark:border-white/20 ${gradient} ${className}`}
    >
      {photo ? <Image src={photo} alt={name} fill sizes="112px" className="object-cover" /> : name.charAt(0)}
    </div>
  );
}

/** Stands in for the plan while it loads: title, the photo and details card with stats, then responses. */
function PlanDetailSkeleton() {
  return (
    <SkeletonRegion label="Loading plan" className="w-full px-6 pb-12 sm:px-10 lg:px-16 xl:px-24">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="mt-4 h-8 w-72 max-w-full" />
      <Skeleton className="mt-2 h-4 w-48" />
      <div className="mt-6 rounded-xl border border-black/10 bg-black/[0.02] p-5 dark:border-white/10 dark:bg-[#101010]">
        <div className="grid gap-6 lg:grid-cols-[280px_1fr_auto] lg:items-start">
          <Skeleton className="h-56 w-full rounded-lg" />
          <div className="space-y-3">
            <Skeleton className="h-6 w-56 max-w-full" />
            <div className="flex flex-wrap gap-4">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-20" />
            </div>
            <Skeleton className="h-4 w-full max-w-xl" />
            <Skeleton className="h-4 w-4/5 max-w-lg" />
            <div className="flex gap-4 pt-1">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-24" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[0, 1, 2, 3].map((stat) => (
              <div key={stat} className="flex items-center gap-3 rounded-lg border border-black/10 p-3 dark:border-white/10">
                <Skeleton className="size-9 rounded-lg" />
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-8" />
                  <Skeleton className="h-3 w-16" />
                </div>
              </div>
            ))}
          </div>
        </div>
        <Skeleton className="mt-5 h-3 w-52" />
      </div>
      <Skeleton className="mt-8 h-5 w-32" />
      <div className="mt-4">
        <ListRowsSkeleton rows={2} />
      </div>
    </SkeletonRegion>
  );
}
