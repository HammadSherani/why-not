"use client";

import Image from "next/image";
import { useCategories } from "@/hooks/use-taxonomy";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { ArrowLeft, BadgeCheck, Ban, CalendarDays, Flag, Link2, MapPin, MessageCircle } from "lucide-react";
import ReportUserModal from "@/components/safety/ReportUserModal";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import { PlanCardsSkeleton, ProfileCardSkeleton } from "@/components/ui/page-skeletons";
import { apiGet, apiPost, errorMessage } from "@/lib/api-client";
import { formatPlanWhen, planImage } from "@/lib/plans";
import type { UserProfile } from "@/types";

const socialLabels = {
  website: "My Links",
  instagram: "Instagram",
  tiktok: "TikTok",
  spotify: "Spotify",
  discord: "Discord",
} as const;

const isUrl = (value: string) => /^https?:\/\//i.test(value);

export default function UserProfilePage() {
  const categories = useCategories();
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [isBlocking, setIsBlocking] = useState(false);
  const [isReporting, setIsReporting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiGet<UserProfile>(`/api/users/${params.id}`).then((result) => {
      if (cancelled) return;
      if (result.success) setProfile(result.data);
      else setNotFound(true);
    });
    return () => {
      cancelled = true;
    };
  }, [params.id]);

  async function handleBlock() {
    if (!profile) return;
    if (!window.confirm(`Block ${profile.firstName}? You won't see each other's plans or be able to chat.`)) return;
    setIsBlocking(true);
    const result = await apiPost("/api/blocks", { userId: profile.id });
    setIsBlocking(false);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    toast.success(`${profile.firstName} has been blocked`);
    router.replace("/discover");
  }

  const backLink = (
    <button
      type="button"
      onClick={() => router.back()}
      className="inline-flex items-center gap-1.5 text-sm text-black/60 hover:text-black dark:text-white/60 dark:hover:text-white"
    >
      <ArrowLeft size={15} /> Back
    </button>
  );

  if (notFound) {
    return (
      <div className="w-full px-6 pb-12 sm:px-10 lg:px-16 xl:px-24">
        {backLink}
        <p className="mt-6 text-sm text-black/60 dark:text-white/60">This profile isn&apos;t available.</p>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="w-full px-6 pb-12 sm:px-10 lg:px-16 xl:px-24">
        {backLink}
        <SkeletonRegion label="Loading profile" className="mt-4">
          <ProfileCardSkeleton />
          <Skeleton className="mt-8 h-5 w-20" />
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[0, 1, 2, 3, 4].map((photo) => (
              <Skeleton key={photo} className="aspect-[3/4] rounded-xl" />
            ))}
          </div>
          <Skeleton className="mt-8 h-5 w-36" />
          <PlanCardsSkeleton count={3} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" />
        </SkeletonRegion>
      </div>
    );
  }

  const name = `${profile.firstName} ${profile.lastName}`.trim();
  const joined = new Date(profile.createdAt).toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const links = (Object.keys(socialLabels) as (keyof typeof socialLabels)[]).flatMap((key) => {
    const value = profile.socialLinks?.[key];
    return value ? [{ key, label: socialLabels[key], value }] : [];
  });

  return (
    <div className="w-full px-6 pb-12 sm:px-10 lg:px-16 xl:px-24">
      {backLink}

      <div className="mt-4 rounded-xl border border-black/10 bg-black/[0.02] p-5 dark:border-white/10 dark:bg-[#101010]">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-black/10 bg-gradient-to-br from-[#ff9472] to-[#ff5870] text-2xl font-semibold text-white dark:border-white/20">
              {profile.avatar ? (
                <Image src={profile.avatar.url} alt={name} fill sizes="80px" className="object-cover" />
              ) : (
                profile.firstName.charAt(0)
              )}
            </div>
            <div className="min-w-0">
              <h1 className="flex flex-wrap items-center gap-1.5 text-xl font-semibold [overflow-wrap:anywhere]">
                {name}
                {profile.verificationStatus === "VERIFIED" && <BadgeCheck size={17} className="text-[#ff5870]" />}
              </h1>
              {profile.username && <p className="text-xs text-black/60 dark:text-white/60">@{profile.username}</p>}
              {profile.bio && <p className="mt-1 max-w-md text-sm text-black/60 [overflow-wrap:anywhere] dark:text-white/60">{profile.bio}</p>}
              <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-black/60 dark:text-white/60">
                {profile.location && (
                  <span className="flex items-center gap-1">
                    <MapPin size={12} /> {profile.location}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <CalendarDays size={12} /> Joined {joined}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            {profile.matchId && (
              <Link
                href={`/chat?match=${profile.matchId}`}
                className="flex h-10 items-center gap-2 rounded-md bg-gradient-to-r from-[#ff5870] to-[#ff7651] px-4 text-sm font-semibold text-white hover:opacity-90"
              >
                <MessageCircle size={16} /> Message
              </Link>
            )}
            <button
              type="button"
              onClick={handleBlock}
              disabled={isBlocking}
              className="flex h-10 items-center gap-2 rounded-md border border-black/20 px-4 text-sm font-semibold hover:bg-black/5 disabled:opacity-60 dark:border-white/25 dark:hover:bg-white/10"
            >
              <Ban size={15} /> Block
            </button>
            <button
              type="button"
              onClick={() => setIsReporting(true)}
              className="flex h-10 items-center gap-2 rounded-md border border-black/20 px-4 text-sm font-semibold hover:bg-black/5 dark:border-white/25 dark:hover:bg-white/10"
            >
              <Flag size={15} /> Report
            </button>
          </div>
        </div>

        {profile.interests.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2">
            {profile.interests.map((interest) => (
              <span
                key={interest}
                className="rounded-full border border-[#ff5870]/40 bg-[#ff5870]/10 px-3 py-1 text-xs font-medium text-[#ff5870]"
              >
                {interest}
              </span>
            ))}
          </div>
        )}

        {links.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-3 text-xs">
            {links.map(({ key, label, value }) =>
              isUrl(value) ? (
                <a
                  key={key}
                  href={value}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="flex items-center gap-1 text-black/60 hover:text-[#ff5870] dark:text-white/60"
                >
                  <Link2 size={12} /> {label}
                </a>
              ) : (
                <span key={key} className="flex items-center gap-1 text-black/60 dark:text-white/60">
                  <Link2 size={12} /> {label}: {value}
                </span>
              ),
            )}
          </div>
        )}
      </div>

      {profile.photos.length > 0 && (
        <>
          <h2 className="mt-8 text-lg font-semibold">Photos</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {profile.photos.map((photo, index) => (
              <div key={photo.publicId} className="relative aspect-[3/4] overflow-hidden rounded-xl">
                <Image src={photo.url} alt={`${profile.firstName}'s photo ${index + 1}`} fill sizes="240px" className="object-cover" />
              </div>
            ))}
          </div>
        </>
      )}

      <h2 className="mt-8 text-lg font-semibold">Upcoming plans</h2>
      {profile.plans.length === 0 ? (
        <p className="mt-3 text-sm text-black/60 dark:text-white/60">{profile.firstName} has no open plans right now.</p>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {profile.plans.map((plan) => {
            const Icon = categories.icon(plan.category);
            return (
              <Link
                key={plan.id}
                href={`/plan/my-plan/${plan.id}`}
                className="overflow-hidden rounded-xl border border-black/10 bg-white transition-colors hover:border-[#ff5870]/50 dark:border-white/10 dark:bg-[#111]"
              >
                <div className="relative h-36">
                  <Image src={planImage(plan)} alt={plan.title} fill sizes="360px" className="object-cover" />
                </div>
                <div className="p-4">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ff5870]/10 px-2.5 py-1 text-[11px] font-semibold text-[#ff5870]">
                    <Icon size={12} /> {categories.label(plan.category)}
                  </span>
                  <p className="mt-2 truncate text-sm font-semibold">{plan.title}</p>
                  <p className="mt-1 flex items-center gap-3 text-xs text-black/60 dark:text-white/60">
                    <span>{formatPlanWhen(plan.startsAt)}</span>
                    <span className="flex items-center gap-1">
                      <MapPin size={11} /> {plan.city}
                    </span>
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {isReporting && (
        <ReportUserModal
          user={profile}
          matchId={profile.matchId}
          onClose={() => setIsReporting(false)}
          onReported={() => router.replace("/discover")}
        />
      )}
    </div>
  );
}
