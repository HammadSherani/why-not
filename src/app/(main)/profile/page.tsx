"use client";

import Image from "next/image";
import Link from "next/link";
import toast from "react-hot-toast";
import { useMe } from "@/hooks/use-me";
import { SkeletonRegion } from "@/components/ui/Skeleton";
import { ProfileCardSkeleton } from "@/components/ui/page-skeletons";
import InterestTag from "@/components/profile/InterestTag";
import {
  Bell,
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  HeartHandshake,
  FileText,
  MapPin,
  Pencil,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  UserRound,
} from "lucide-react";

const settingsRows = [
  {
    icon: UserRound,
    title: "Edit Profile",
    description: "Update your personal information and profile details",
    href: "/profile/edit",
  },
  {
    icon: SlidersHorizontal,
    title: "Preferences",
    description: "Choose what you get notified about, push alerts, and delete your account",
    href: "/profile/preferences",
  },
  {
    icon: ShieldCheck,
    title: "Account Safety",
    description: "Manage your password, security, and blocked users",
    href: "/profile/account-safety",
  },
  {
    icon: Bell,
    title: "Notifications",
    description: "See all your notifications in one place",
    href: "/notifications",
  },
  {
    icon: FileText,
    title: "Legal Info",
    description: "View terms of service, privacy policy, and other legal documents",
    href: "/legal/terms",
  },
];

const verificationBadge = {
  VERIFIED: "Verified",
  PENDING: "Verification pending",
  REJECTED: "Verification declined",
  NONE: "Active Explorer",
} as const;

export default function ProfilePage() {
  const { me } = useMe();
  const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);
  const connections = me?.stats.connections ?? 0;
  const plansJoined = me?.stats.plansJoined ?? 0;
  const plansHosted = me?.stats.plansHosted ?? 0;
  const stats = [
    {
      label: plural(connections, "Connection", "Connections"),
      value: connections,
      icon: HeartHandshake,
      href: "/chat",
      hint: "People you matched with: your chats",
    },
    {
      label: plural(plansJoined, "Plan Joined", "Plans Joined"),
      value: plansJoined,
      icon: CalendarCheck,
      href: "/plan/requested",
      hint: "Other people's plans you were accepted to",
    },
    {
      label: plural(plansHosted, "Plan Hosted", "Plans Hosted"),
      value: plansHosted,
      icon: ClipboardList,
      href: "/plan/my-plan",
      hint: "Plans you created (cancelled ones not counted)",
    },
  ];
  const joined = me
    ? new Date(me.createdAt).toLocaleDateString("en-US", { month: "long", year: "numeric" })
    : "";

  return (
    <div className="w-full px-6 pb-12 sm:px-10 lg:px-16 xl:px-24">
      <h1 className="text-3xl font-semibold">Profile Settings</h1>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">Manage your account settings and preferences</p>

      {me ? (
        <div className="mt-6 rounded-xl border border-black/10 bg-black/[0.02] p-5 dark:border-white/10 dark:bg-[#101010]">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            {/* min-w-0: lets long names/bios shrink and wrap instead of pushing the stats out. */}
            <div className="flex min-w-0 flex-1 items-center gap-4">
              <div className="relative shrink-0">
                <div className="relative flex size-20 items-center justify-center overflow-hidden rounded-full border-2 border-black/10 bg-gradient-to-br from-[#ff9472] to-[#ff5870] text-2xl font-semibold text-white dark:border-white/20">
                  {me?.avatar ? (
                    <Image src={me.avatar.url} alt="Profile photo" fill sizes="80px" className="object-cover" />
                  ) : (
                    me?.firstName.charAt(0)
                  )}
                </div>
                <Link
                  href="/profile/edit"
                  aria-label="Change photo"
                  className="absolute -bottom-1 -right-1 flex size-7 items-center justify-center rounded-full bg-[#ff5870] text-white shadow-md hover:opacity-90"
                >
                  <Pencil size={13} />
                </Link>
              </div>
              <div className="min-w-0">
                <h2 className="text-lg font-semibold [overflow-wrap:anywhere]">{me ? `${me.firstName} ${me.lastName}` : " "}</h2>
                {me?.bio && (
                  // anywhere: breaks even a long run with no spaces; line-clamp keeps the card tidy.
                  <p
                    title={me.bio}
                    className="mt-1 line-clamp-2 max-w-md text-sm text-black/60 [overflow-wrap:anywhere] dark:text-white/60"
                  >
                    {me.bio}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-black/60 dark:text-white/60">
                  {me?.location && (
                    <span className="flex min-w-0 items-center gap-1">
                      <MapPin size={12} className="shrink-0" />
                      <span className="truncate">{me.location}</span>
                    </span>
                  )}
                  {joined && (
                    <span className="flex items-center gap-1">
                      <CalendarDays size={12} /> Joined {joined}
                    </span>
                  )}
                </div>
                {me && (
                  <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#ff5870]/10 px-2.5 py-1 text-xs font-semibold text-[#ff5870]">
                    <Star size={12} fill="currentColor" /> {verificationBadge[me.verificationStatus]}
                  </span>
                )}
              </div>
            </div>

            <div className="grid shrink-0 grid-cols-3 gap-3 sm:w-auto">
              {stats.map(({ label, value, icon: Icon, href, hint }) => (
                <Link
                  key={href}
                  href={href}
                  title={hint}
                  className="flex min-w-0 flex-col items-start gap-2 rounded-lg border border-black/10 bg-white px-3 py-2.5 transition-colors hover:border-[#ff5870]/50 dark:border-white/10 dark:bg-white/[0.02] min-[480px]:flex-row min-[480px]:items-center min-[480px]:gap-2.5"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#ff5870]/10 text-[#ff5870]">
                    <Icon size={15} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold leading-tight">{value}</p>
                    <p className="text-[11px] text-black/60 dark:text-white/60">{label}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {me.interests.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-black/10 pt-4 dark:border-white/10">
              {me.interests.map((interest) => (
                <InterestTag key={interest} name={interest} />
              ))}
              <Link href="/profile/edit" className="ml-1 text-xs font-semibold text-[#ff5870] hover:underline">
                Edit
              </Link>
            </div>
          )}
        </div>
      ) : (
        <SkeletonRegion label="Loading your profile" className="mt-6">
          <ProfileCardSkeleton side="stats" />
        </SkeletonRegion>
      )}

      <h2 className="mt-8 text-lg font-semibold">Account Setting</h2>
      <div className="mt-4 space-y-3">
        {settingsRows.map(({ icon: Icon, title, description, href }) => {
          const rowClassName =
            "flex w-full items-center gap-4 rounded-xl border border-black/10 bg-white p-4 text-left transition-colors hover:border-[#ff5870]/50 dark:border-white/10 dark:bg-[#111]";
          const content = (
            <>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#ff5870]/10 text-[#ff5870]">
                <Icon size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{title}</p>
                <p className="mt-0.5 text-xs text-black/60 dark:text-white/60">{description}</p>
              </div>
              <ChevronRight size={16} className="shrink-0 text-black/30 dark:text-white/30" />
            </>
          );

          return href ? (
            <Link key={title} href={href} className={rowClassName}>
              {content}
            </Link>
          ) : (
            <button key={title} type="button" onClick={() => toast(`${title} coming soon`)} className={rowClassName}>
              {content}
            </button>
          );
        })}
      </div>
    </div>
  );
}
