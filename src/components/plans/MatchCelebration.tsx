"use client";

import Image from "next/image";
import { Dancing_Script } from "next/font/google";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Heart, Sparkles } from "lucide-react";
import { useMe } from "@/hooks/use-me";
import { apiGet } from "@/lib/api-client";
import type { Conversation, NotificationSummary } from "@/types";

const scriptFont = Dancing_Script({ subsets: ["latin"], weight: "700" });

/** Fired by the bell each time it loads, so a new "It's a match!" can open the popup on any page. */
export const NOTIFICATIONS_EVENT = "whynot:notifications";
/** Fired by the organizer's Accept button with the new match id. */
const MATCH_EVENT = "whynot:match";
/** Matches older than this never pop up (e.g. a user returning after weeks). */
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const SEEN_KEY = "whynot:seen-matches";

/** Shows the "It's a match" popup for a match you just made by accepting a request. */
export function celebrateMatch(matchId: string) {
  window.dispatchEvent(new CustomEvent(MATCH_EVENT, { detail: matchId }));
}

function seenMatches(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}

function markSeen(matchId: string) {
  try {
    // Kept short: only recent matches can pop up anyway.
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seenMatches().filter((id) => id !== matchId), matchId].slice(-50)));
  } catch {
    // Storage can be unavailable (private mode); the popup then just shows once per page load.
  }
}

/** The match id in a REQUEST_ACCEPTED notification's link (/chat?match=<id>). */
function matchIdOf(link: string | null) {
  if (!link) return null;
  return new URL(link, "http://x").searchParams.get("match");
}

/**
 * Opens the "It's a match" popup on both sides of a match, wherever in the app they are:
 * the organizer right after accepting, the participant as soon as the bell brings the news
 * (on load, every poll, or a push). Each match pops up once per browser.
 */
export default function MatchCelebration() {
  const { me } = useMe();
  const [match, setMatch] = useState<Conversation | null>(null);
  const shownRef = useRef(new Set<string>());

  const show = useCallback(async (matchId: string) => {
    if (shownRef.current.has(matchId) || seenMatches().includes(matchId)) return;
    shownRef.current.add(matchId);
    const result = await apiGet<Conversation[]>("/api/matches");
    const found = result.success ? result.data.find((conversation) => conversation.id === matchId) : undefined;
    // Not when either side has blocked the other or the plan was called off since.
    if (!found || found.blockedByMe || found.blockedMe || found.plan.status === "CANCELLED") {
      markSeen(matchId);
      return;
    }
    setMatch(found);
  }, []);

  useEffect(() => {
    const onMatch = (event: Event) => void show((event as CustomEvent<string>).detail);
    const onNotifications = (event: Event) => {
      const summary = (event as CustomEvent<NotificationSummary>).detail;
      const fresh = summary.items.find(
        (item) =>
          item.type === "REQUEST_ACCEPTED" &&
          !item.readAt &&
          Date.now() - new Date(item.createdAt).getTime() < MAX_AGE_MS &&
          matchIdOf(item.link) &&
          !seenMatches().includes(matchIdOf(item.link)!)
      );
      const matchId = fresh && matchIdOf(fresh.link);
      if (matchId) void show(matchId);
    };
    window.addEventListener(MATCH_EVENT, onMatch);
    window.addEventListener(NOTIFICATIONS_EVENT, onNotifications);
    return () => {
      window.removeEventListener(MATCH_EVENT, onMatch);
      window.removeEventListener(NOTIFICATIONS_EVENT, onNotifications);
    };
  }, [show]);

  if (!match) return null;
  const close = () => {
    markSeen(match.id);
    setMatch(null);
  };
  return (
    <MatchModal
      name={match.otherUser.firstName}
      photo={match.otherUser.avatar?.url ?? null}
      myName={me?.firstName ?? "You"}
      myPhoto={me?.avatar?.url ?? null}
      place={match.plan.venueName ?? match.plan.title}
      matchId={match.id}
      onClose={close}
    />
  );
}

/** Hearts around the title and photos only, so none sit on the text or buttons. */
const confetti = [
  { top: "6%", left: "8%", size: 14, rotate: -15, opacity: 0.55, icon: Heart },
  { top: "11%", left: "86%", size: 11, rotate: 20, opacity: 0.4, icon: Sparkles },
  { top: "30%", left: "6%", size: 13, rotate: 10, opacity: 0.4, icon: Heart },
  { top: "34%", left: "88%", size: 16, rotate: -20, opacity: 0.5, icon: Heart },
  { top: "20%", left: "16%", size: 9, rotate: 5, opacity: 0.35, icon: Sparkles },
  { top: "22%", left: "78%", size: 10, rotate: -10, opacity: 0.4, icon: Heart },
  { top: "3%", left: "48%", size: 10, rotate: 0, opacity: 0.35, icon: Sparkles },
  { top: "44%", left: "12%", size: 11, rotate: 15, opacity: 0.35, icon: Sparkles },
];

function MatchModal({
  name,
  photo,
  myName,
  myPhoto,
  place,
  matchId,
  onClose,
}: {
  name: string;
  photo: string | null;
  myName: string;
  myPhoto: string | null;
  place: string;
  matchId: string;
  onClose: () => void;
}) {
  const router = useRouter();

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
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="match-title"
        onMouseDown={(event) => event.stopPropagation()}
        className="animate-fade-up relative w-full max-w-sm overflow-hidden rounded-2xl border border-black/10 bg-gradient-to-b from-[#ffe1e7] via-white to-[#fff3ee] px-6 pb-6 pt-8 text-center text-[#2b0e15] shadow-2xl dark:border-white/10 dark:from-[#3a0f1e] dark:via-[#1c0a12] dark:to-black dark:text-white"
      >
        {confetti.map(({ top, left, size, rotate, opacity, icon: Icon }, index) => (
          <Icon
            key={index}
            size={size}
            style={{ position: "absolute", top, left, opacity, transform: `rotate(${rotate}deg)` }}
            className="pointer-events-none fill-[#ff5870] text-[#ff5870]"
          />
        ))}

        <h2 id="match-title" className={`${scriptFont.className} text-5xl leading-tight`}>
          It&apos;s a match
        </h2>

        <div className="mt-6 flex justify-center">
          <div className="relative inline-flex items-center">
            <MatchAvatar name={name} photo={photo} gradient="from-[#ff9472] to-[#ff5870]" />
            <MatchAvatar name={myName} photo={myPhoto} gradient="from-[#6a5cff] to-[#3d2b9e]" className="-ml-6" />
            <span className="absolute left-1/2 top-1/2 flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#ff5870] shadow-lg">
              <Heart size={16} fill="currentColor" />
            </span>
          </div>
        </div>

        <p className="mt-6 text-base font-semibold [overflow-wrap:anywhere]">
          You and {name} are going to {place}!
        </p>
        <p className="mt-2 text-sm text-black/60 dark:text-white/60">
          Get ready for a great time, memorable moments, and an even better conversation.
        </p>

        <div className="mt-6 space-y-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              router.push(`/chat?match=${matchId}`);
            }}
            className="h-12 w-full rounded-md bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-sm font-semibold text-white hover:opacity-90"
          >
            Open Chat Now
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              router.push("/discover");
            }}
            className="h-12 w-full rounded-md border border-black/20 text-sm font-semibold text-black hover:bg-black/5 dark:border-white/25 dark:text-white dark:hover:bg-white/10"
          >
            Keep Browsing Plans
          </button>
        </div>
      </section>
    </div>
  );
}

function MatchAvatar({ name, photo, gradient, className = "" }: { name: string; photo: string | null; gradient: string; className?: string }) {
  return (
    <div
      className={`relative flex size-28 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-gradient-to-br text-3xl font-semibold text-white dark:border-[#1c0a12] ${gradient} ${className}`}
    >
      {/* The initial sits underneath: it shows if there is no photo or the photo fails to load. */}
      {name.charAt(0).toUpperCase()}
      {/* Empty alt: the names are in the sentence below, and a broken image must not print the name. */}
      {photo && <Image src={photo} alt="" fill sizes="112px" className="object-cover" />}
    </div>
  );
}
