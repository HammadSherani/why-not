"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  Check,
  Flag,
  Handshake,
  History,
  ImageIcon,
  Mail,
  MapPin,
  Phone,
  Power,
  RotateCcw,
  ScanFace,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { AdminEmpty, KycPill, adminButton } from "@/components/admin/controls";
import { KycRejectModal, PhotoTile } from "@/components/admin/kyc";
import { DeactivateModal, DeleteUserModal, ReactivateModal } from "@/components/admin/user-actions";
import { AdminCard, Avatar, StatusPill } from "@/components/admin/ui";
import { useCategories } from "@/hooks/use-taxonomy";
import { apiGet, apiPost, errorMessage } from "@/lib/api-client";
import { kycReasonLabel } from "@/lib/kyc";
import { ageFrom } from "@/lib/plans";
import type { AdminActivityTone, AdminUserDetail, Photo } from "@/types";

const date = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

const genderLabel = { MALE: "Male", FEMALE: "Female", OTHER: "Other", PREFER_NOT_TO_SAY: "Prefer not to say" } as const;
const planStatus: Record<AdminUserDetail["recentPlans"][number]["status"], { tone: AdminActivityTone; label: string }> = {
  ACTIVE: { tone: "green", label: "Live" },
  MATCHED: { tone: "purple", label: "Matched" },
  COMPLETED: { tone: "gray", label: "Ended" },
  CANCELLED: { tone: "red", label: "Cancelled" },
};

type Dialog = "reject" | "deactivate" | "reactivate" | "delete";

export default function AdminUserPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [user, setUser] = useState<AdminUserDetail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null);

  const load = useCallback(async () => {
    const result = await apiGet<AdminUserDetail>(`/api/admin/users/${id}`);
    if (result.success) setUser(result.data);
    else if (result.code === "USER_NOT_FOUND") setNotFound(true);
    else toast.error(errorMessage(result));
  }, [id]);

  useEffect(() => {
    // Fetch-on-mount: state is only set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  /** Reloads this page's data and the layout's KYC badge. */
  const refresh = useCallback(async () => {
    setDialog(null);
    await load();
    router.refresh();
  }, [load, router]);

  async function approve() {
    if (!user) return;
    setBusy(true);
    const result = await apiPost(`/api/admin/verifications/${user.id}`, { decision: "APPROVE" });
    setBusy(false);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    toast.success(`${user.firstName} is verified and has been notified`);
    void refresh();
  }

  if (notFound) {
    return (
      <>
        <BackLink />
        <AdminCard>
          <AdminEmpty icon={<UserRound size={22} />} title="User not found" description="This account doesn't exist or was deleted." />
        </AdminCard>
      </>
    );
  }
  if (!user) return <DetailSkeleton />;

  const name = `${user.firstName} ${user.lastName}`.trim();
  const age = ageFrom(user.birthDate);
  const pending = user.verificationStatus === "PENDING";
  const inactive = !!user.suspendedAt;

  return (
    <>
      <BackLink />

      {/* Header */}
      <AdminCard className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start gap-4">
          <Avatar name={name} url={user.avatar?.url ?? null} size={64} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-semibold tracking-tight">{name}</h1>
              <KycPill status={user.verificationStatus} />
              {inactive ? <StatusPill tone="red">Inactive</StatusPill> : <StatusPill tone="green">Active</StatusPill>}
            </div>
            <p className="mt-1 truncate text-[13px] text-black/60 dark:text-white/60">
              {user.username ? `@${user.username} · ` : ""}
              {user.email}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-black/60 dark:text-white/60">
              <span className="flex items-center gap-1.5">
                <CalendarDays size={13} /> Joined {date(user.createdAt)}
              </span>
              {user.location && (
                <span className="flex max-w-xs items-center gap-1.5">
                  <MapPin size={13} className="shrink-0" /> <span className="truncate">{user.location}</span>
                </span>
              )}
              {(age !== null || user.gender) && (
                <span className="flex items-center gap-1.5">
                  <UserRound size={13} />
                  {[age !== null ? `${age} years` : null, user.gender ? genderLabel[user.gender] : null].filter(Boolean).join(" · ")}
                </span>
              )}
            </div>
          </div>

          {/* KYC first: while it's pending the decision is the main action. */}
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            {pending ? (
              <>
                <button type="button" disabled={busy} onClick={() => void approve()} className={adminButton.primary}>
                  <Check size={15} /> Approve KYC
                </button>
                <button type="button" disabled={busy} onClick={() => setDialog("reject")} className={adminButton.danger}>
                  <X size={15} /> Reject
                </button>
              </>
            ) : inactive ? (
              <button type="button" disabled={busy} onClick={() => setDialog("reactivate")} className={adminButton.secondary}>
                <RotateCcw size={15} /> Reactivate
              </button>
            ) : (
              <button type="button" disabled={busy} onClick={() => setDialog("deactivate")} className={adminButton.secondary}>
                <Power size={15} /> Deactivate
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => setDialog("delete")}
              aria-label="Delete account"
              title="Delete account"
              className={`${adminButton.secondary} px-3 text-[#e5364f] hover:!bg-[#ff5870]/10`}
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>

        {pending && (
          <div className="mt-5 flex gap-3 rounded-xl bg-[#2f6fed]/[0.07] p-3.5 text-[13px] text-[#1d5fd6] dark:text-[#8db4ff]">
            <ShieldCheck size={18} className="shrink-0" />
            <p>Waiting for KYC review. Compare the selfie below with the profile photo, then approve or reject.</p>
          </div>
        )}
        {inactive && (
          <div className="mt-5 flex gap-3 rounded-xl bg-[#ff5870]/[0.07] p-3.5 text-[13px]">
            <ShieldAlert size={18} className="shrink-0 text-[#e5364f]" />
            <div>
              <p className="font-medium text-[#e5364f]">Deactivated on {dateTime(user.suspendedAt!)}</p>
              {user.suspendedReason && <p className="mt-0.5 break-words text-black/65 dark:text-white/65">{user.suspendedReason}</p>}
              <p className="mt-0.5 text-xs text-black/60 dark:text-white/60">The user sees an “account inactive” screen and their plans are hidden.</p>
            </div>
          </div>
        )}
      </AdminCard>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <SelfieCard user={user} busy={busy} onApprove={() => void approve()} onReject={() => setDialog("reject")} />

          {/* Profile photo and gallery side by side, same tile size, so nothing leaves a gap. */}
          <AdminCard className="p-5">
            <div className="flex flex-col gap-5 sm:flex-row">
              <section className="shrink-0 sm:w-36">
                <SectionTitle icon={UserRound} title="Profile photo" />
                <div className="mt-3 w-36">
                  <PhotoBox photo={user.avatar} alt={`${name}'s profile photo`} />
                </div>
              </section>
              <section className="min-w-0 flex-1 border-black/[0.06] dark:border-white/10 sm:border-l sm:pl-5">
                <SectionTitle icon={ImageIcon} title="Gallery" count={user.photos.length} />
                {user.photos.length ? (
                  <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-2.5">
                    {user.photos.map((photo, index) => (
                      <PhotoBox key={`${photo.publicId}-${index}`} photo={photo} alt={`Gallery photo ${index + 1}`} />
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 flex aspect-[3/4] w-36 items-center justify-center rounded-xl border border-dashed border-black/15 px-3 text-center text-xs text-black/60 dark:border-white/15 dark:text-white/60">
                    No gallery photos
                  </p>
                )}
              </section>
            </div>
          </AdminCard>

          <AdminCard className="p-5">
            <SectionTitle title="About" />
            <p className="mt-3 whitespace-pre-line break-words text-[13px] text-black/70 dark:text-white/70">
              {user.bio || <span className="text-black/60 dark:text-white/60">No bio added.</span>}
            </p>
            <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-black/60 dark:text-white/60">Interests</p>
            {user.interests.length ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {user.interests.map((interest) => (
                  <span key={interest} className="rounded-full bg-[#ff5870]/10 px-3 py-1 text-xs font-medium text-[#ff5870]">
                    {interest}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-[13px] text-black/60 dark:text-white/60">No interests picked.</p>
            )}
          </AdminCard>
        </div>

        <div className="min-w-0 space-y-5">
          <AdminCard className="p-5">
            <SectionTitle title="Activity" />
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <Stat icon={CalendarDays} label="Plans created" value={user.counts.plans} />
              <Stat icon={Send} label="Join requests" value={user.counts.requests} />
              <Stat icon={Handshake} label="Matches" value={user.counts.matches} />
              <Stat icon={Flag} label="Times reported" value={user.counts.reportsReceived} alert={user.counts.reportsReceived > 0} />
            </div>
            <p className="mt-3 text-xs text-black/60 dark:text-white/60">Reported others {user.counts.reportsMade} times.</p>
            {user.counts.reportsReceived + user.counts.reportsMade > 0 && (
              <Link
                href={`/admin/reports?status=ALL&q=${encodeURIComponent(user.email)}`}
                className="mt-2 inline-block text-xs font-medium text-[#ff5870] hover:underline"
              >
                View reports
              </Link>
            )}
          </AdminCard>

          <AdminCard className="p-5">
            <SectionTitle title="Account details" />
            <dl className="mt-3 divide-y divide-black/[0.06] text-[13px] dark:divide-white/10">
              <Detail icon={Mail} label="Email">
                <span className="break-all">{user.email}</span>
                {user.emailVerified && <BadgeCheck size={14} className="ml-1 inline text-[#15803d] dark:text-[#4ade80]" aria-label="Verified email" />}
              </Detail>
              <Detail icon={Phone} label="Phone">{user.phone || "—"}</Detail>
              <Detail icon={UserRound} label="Profile">{user.profileCompleted ? "Completed" : "Not finished"}</Detail>
              <Detail icon={History} label="Last updated">{dateTime(user.updatedAt)}</Detail>
            </dl>
          </AdminCard>

          <RecentPlans plans={user.recentPlans} />
        </div>
      </div>

      {dialog === "reject" && <KycRejectModal user={user} onClose={() => setDialog(null)} onDone={() => void refresh()} />}
      {dialog === "deactivate" && <DeactivateModal user={user} onClose={() => setDialog(null)} onDone={() => void refresh()} />}
      {dialog === "reactivate" && <ReactivateModal user={user} onClose={() => setDialog(null)} onDone={() => void refresh()} />}
      {dialog === "delete" && (
        <DeleteUserModal
          user={user}
          onClose={() => setDialog(null)}
          onDone={() => {
            router.replace("/admin/users");
            router.refresh();
          }}
        />
      )}
    </>
  );
}

/** Whether the selfie came from the in-app face check. Reported by the browser: a hint, not proof. */
function LiveCheckPill({ value }: { value: boolean | null }) {
  if (value === null) {
    return <span className="text-[11px] text-black/60 dark:text-white/60">Before face check</span>;
  }
  return value ? (
    <span
      className="rounded-full bg-emerald-600/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400"
      title="The user blinked and turned their head on camera before this photo was taken."
    >
      Face check passed
    </span>
  ) : (
    <span
      className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400"
      title="Taken or uploaded without the live face check. Look closely for a photo of a photo or a screen."
    >
      Taken without face check
    </span>
  );
}

/** The KYC selfie next to the profile photo it must match, the decision, and earlier tries. */
function SelfieCard({
  user,
  busy,
  onApprove,
  onReject,
}: {
  user: AdminUserDetail;
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
}) {
  const [latest, ...earlier] = user.submissions;
  const pending = user.verificationStatus === "PENDING";

  return (
    <AdminCard className={`p-5 ${pending ? "ring-1 ring-[#2f6fed]/30" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <SectionTitle icon={ScanFace} title="Selfie verification" />
          <p className="mt-1 text-xs text-black/60 dark:text-white/60">
            {latest
              ? `Submitted ${dateTime(latest.createdAt)}${latest.reviewedAt ? ` · Reviewed ${dateTime(latest.reviewedAt)}` : ""}`
              : user.selfie
                ? "Selfie submitted"
                : "No selfie submitted yet"}
          </p>
        </div>
        <KycPill status={user.verificationStatus} />
      </div>

      {user.selfie ? (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <div className="flex flex-col items-center gap-2">
              <PhotoTile photo={user.selfie} label="KYC selfie" highlight privateImage />
              <LiveCheckPill value={latest?.liveCheck ?? null} />
            </div>
            <span className="text-xs font-medium uppercase tracking-wide text-black/60 dark:text-white/60">vs</span>
            <PhotoTile photo={user.avatar} label="Profile photo" />
          </div>
          {/* Every profile photo, so the reviewer can compare the selfie with all of them. */}
          {user.photos.filter((photo) => photo.publicId !== user.avatar?.publicId).length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-medium text-black/60 dark:text-white/60">Other profile photos</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {user.photos
                  .filter((photo) => photo.publicId !== user.avatar?.publicId)
                  .map((photo) => (
                    <PhotoTile key={photo.publicId} photo={photo} label="" small />
                  ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <p className="mt-4 rounded-xl bg-black/[0.03] p-4 text-[13px] text-black/60 dark:bg-white/[0.04] dark:text-white/60">
          The user hasn&apos;t sent a verification selfie yet.
        </p>
      )}

      {user.verificationStatus === "REJECTED" && latest?.rejectReason && (
        <div className="mt-4 rounded-xl bg-[#ff5870]/[0.06] p-3 text-[13px]">
          <p className="font-medium text-[#e5364f]">Rejected: {kycReasonLabel(latest.rejectReason)}</p>
          {latest.rejectNote && <p className="mt-1 break-words text-black/65 dark:text-white/65">{latest.rejectNote}</p>}
          <p className="mt-1 text-xs text-black/60 dark:text-white/60">Waiting for the user to submit a new selfie.</p>
        </div>
      )}

      {pending && (
        <div className="mt-5 flex flex-wrap gap-2 border-t border-black/[0.06] pt-4 dark:border-white/10">
          <button type="button" onClick={onApprove} disabled={busy} className={adminButton.primary}>
            <Check size={15} /> Approve
          </button>
          <button type="button" onClick={onReject} disabled={busy} className={adminButton.danger}>
            <X size={15} /> Reject
          </button>
        </div>
      )}

      {earlier.length > 0 && (
        <details className="mt-4 rounded-xl border border-black/[0.06] dark:border-white/10">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-[13px] font-medium">
            <History size={14} className="text-black/60 dark:text-white/60" />
            {earlier.length} earlier submission{earlier.length === 1 ? "" : "s"}
          </summary>
          <ul className="space-y-3 border-t border-black/[0.06] p-3 dark:border-white/10">
            {earlier.map((submission) => (
              <li key={submission.id} className="flex gap-3">
                <PhotoTile photo={submission.selfie} label="" small privateImage />
                <div className="min-w-0 text-[13px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <KycPill status={submission.status} />
                    <LiveCheckPill value={submission.liveCheck} />
                  </div>
                  <p className="mt-1 text-xs text-black/60 dark:text-white/60">Submitted {dateTime(submission.createdAt)}</p>
                  {submission.rejectReason && <p className="mt-1 font-medium">{kycReasonLabel(submission.rejectReason)}</p>}
                  {submission.rejectNote && <p className="mt-0.5 break-words text-black/60 dark:text-white/60">{submission.rejectNote}</p>}
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}
    </AdminCard>
  );
}

/** A 3:4 photo that opens full size in a new tab. */
function PhotoBox({ photo, alt }: { photo: Photo | null; alt: string }) {
  if (!photo) {
    return (
      <div className="flex aspect-[3/4] w-full items-center justify-center rounded-xl bg-black/[0.04] text-xs text-black/60 dark:bg-white/5 dark:text-white/60">
        No photo
      </div>
    );
  }
  return (
    <a
      href={photo.url}
      target="_blank"
      rel="noreferrer"
      className="group relative block aspect-[3/4] w-full overflow-hidden rounded-xl bg-black/[0.04] dark:bg-white/5"
    >
      <Image src={photo.url} alt={alt} fill sizes="150px" className="object-cover transition-transform group-hover:scale-[1.03]" />
    </a>
  );
}

function RecentPlans({ plans }: { plans: AdminUserDetail["recentPlans"] }) {
  const categories = useCategories();
  return (
    <AdminCard className="p-5">
      <SectionTitle title="Recent plans" />
      {plans.length === 0 ? (
        <p className="mt-3 text-[13px] text-black/60 dark:text-white/60">No plans created yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-black/[0.06] dark:divide-white/10">
          {plans.map((plan) => (
            <li key={plan.id} className="flex items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium">{plan.title}</p>
                <p className="truncate text-xs text-black/60 dark:text-white/60">
                  {categories.label(plan.category)} · {date(plan.startsAt)}
                </p>
              </div>
              <StatusPill tone={planStatus[plan.status].tone}>{planStatus[plan.status].label}</StatusPill>
            </li>
          ))}
        </ul>
      )}
    </AdminCard>
  );
}

function BackLink() {
  return (
    <Link
      href="/admin/users"
      className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-black/60 hover:text-black dark:text-white/60 dark:hover:text-white"
    >
      <ArrowLeft size={15} /> All users
    </Link>
  );
}

function SectionTitle({ title, icon: Icon, count }: { title: string; icon?: LucideIcon; count?: number }) {
  return (
    <h2 className="flex items-center gap-2 text-sm font-semibold">
      {Icon && <Icon size={16} className="text-[#ff5870]" />}
      {title}
      {count !== undefined && (
        <span className="rounded-full bg-black/[0.06] px-1.5 py-px text-[11px] font-medium text-black/60 dark:bg-white/10 dark:text-white/60">
          {count}
        </span>
      )}
    </h2>
  );
}

function Stat({ icon: Icon, label, value, alert = false }: { icon: LucideIcon; label: string; value: number; alert?: boolean }) {
  return (
    <div className="rounded-xl border border-black/[0.06] p-3 dark:border-white/10">
      <Icon size={15} className={alert ? "text-[#e5364f]" : "text-black/60 dark:text-white/60"} />
      <p className={`mt-2 text-lg font-semibold tabular-nums leading-none ${alert ? "text-[#e5364f]" : ""}`}>{value}</p>
      <p className="mt-1 text-xs text-black/60 dark:text-white/60">{label}</p>
    </div>
  );
}

function Detail({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <Icon size={15} className="mt-0.5 shrink-0 text-black/60 dark:text-white/60" />
      <dt className="w-24 shrink-0 text-black/60 dark:text-white/60">{label}</dt>
      <dd className="min-w-0 flex-1">{children}</dd>
    </div>
  );
}

function DetailSkeleton() {
  const block = "animate-pulse rounded-2xl bg-black/[0.05] dark:bg-white/[0.06]";
  return (
    <>
      <span className="mb-4 block h-4 w-20 animate-pulse rounded bg-black/[0.05] dark:bg-white/[0.06]" />
      <div className={`${block} h-36`} />
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <div className={`${block} h-80`} />
          <div className={`${block} h-60`} />
        </div>
        <div className="space-y-5">
          <div className={`${block} h-52`} />
          <div className={`${block} h-48`} />
        </div>
      </div>
    </>
  );
}
