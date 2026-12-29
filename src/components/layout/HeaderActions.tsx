"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, BellRing, ChevronDown, FileText, LayoutDashboard, LogOut, Moon, Shield, ShieldCheck, Sun, UserRound } from "lucide-react";
import NotificationIcon from "@/components/notifications/NotificationIcon";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import toast from "react-hot-toast";
import { useTheme } from "@/components/theme/ThemeProvider";
import { clearMeCache, useMe } from "@/hooks/use-me";
import { apiGet, apiPatch, apiPost } from "@/lib/api-client";
import { VERIFICATION_PATH, pathForStep } from "@/lib/kyc";
import {
  PUSH_STATUS_EVENT,
  detachPush,
  enablePush,
  onPushMessage,
  pushStatus,
  syncPush,
  type PushStatus,
} from "@/lib/push-client";
import { NOTIFICATIONS_EVENT } from "@/components/plans/MatchCelebration";
import type { NotificationSummary } from "@/types";

const NOTIFICATIONS_POLL_MS = 30_000;

const profileMenuItems = [
  { label: "My profile", href: "/profile", icon: UserRound },
  { label: "Terms of Service", href: "/legal/terms", icon: FileText },
  { label: "Privacy Policy", href: "/legal/privacy", icon: Shield },
];

export function timeAgo(iso: string) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ff5870] px-1 text-[9px] font-semibold leading-none text-white">
      {count > 9 ? "9+" : count}
    </span>
  );
}

/**
 * The bell's data. No sockets (Vercel): loaded on every navigation, polled every 30s while the
 * tab is visible, and refreshed as soon as the tab becomes visible again.
 */
export function useNotifications() {
  const pathname = usePathname();
  const [notifications, setNotifications] = useState<NotificationSummary | null>(null);

  const load = useCallback(async () => {
    const result = await apiGet<NotificationSummary>("/api/me/notifications");
    if (result.success) {
      setNotifications(result.data);
      window.dispatchEvent(new CustomEvent(NOTIFICATIONS_EVENT, { detail: result.data }));
    }
  }, []);

  useEffect(() => {
    // Fetch-on-change: state is only set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [pathname, load]);

  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    const timer = setInterval(refreshIfVisible, NOTIFICATIONS_POLL_MS);
    document.addEventListener("visibilitychange", refreshIfVisible);
    // A push that arrives while the tab is open refreshes the bell at once and alerts the user.
    const stopPush = onPushMessage((payload) => {
      void load();
      // The open chat page already shows new messages.
      const isOpenChat = payload?.link?.startsWith("/chat") && window.location.pathname === "/chat";
      if (payload?.title && !isOpenChat) {
        toast(payload.body ? `${payload.title}: ${payload.body}` : payload.title);
      }
    });
    void syncPush();
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfVisible);
      stopPush();
    };
  }, [load]);

  /** Marks one notification (or all, without an id) as read; the UI updates at once. */
  const markRead = useCallback((id?: string) => {
    setNotifications((current) => {
      if (!current) return current;
      const now = new Date().toISOString();
      const items = current.items.map((item) => (!item.readAt && (!id || item.id === id) ? { ...item, readAt: now } : item));
      const changed = items.filter((item, index) => item !== current.items[index]).length;
      return { ...current, items, unread: id ? Math.max(0, current.unread - changed) : 0 };
    });
    void apiPost("/api/me/notifications", id ? { id } : {});
  }, []);

  return { notifications, markRead };
}

export function useLogOut() {
  const router = useRouter();
  /** `everywhere` also ends the account's sessions on every other device; returns false if that failed. */
  return useCallback(async (options?: { everywhere?: boolean }) => {
    const everywhere = options?.everywhere === true;
    if (everywhere) {
      // The server removes every push device of the account; this only tidies up this browser.
      const result = await apiPost("/api/auth/logout-all");
      if (!result.success) return false;
      await detachPush();
    } else {
      await detachPush();
      await apiPost("/api/auth/logout");
    }
    clearMeCache();
    try {
      for (let i = sessionStorage.length - 1; i >= 0; i--) {
        const key = sessionStorage.key(i);
        if (key && (key.startsWith("whynot:setup-") || key.startsWith("whynot:kyc-draft:"))) {
          sessionStorage.removeItem(key);
        }
      }
    } catch {
      // Ignore storage errors.
    }
    router.replace("/auth/login");
    router.refresh();
    return true;
  }, [router]);
}

/** Browser push status for the bell, and a click handler that asks for permission. */
function usePushStatus() {
  const { me, setMe } = useMe();
  const [status, setStatus] = useState<PushStatus | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      void pushStatus().then((value) => {
        if (active) setStatus(value);
      });
    };
    refresh();
    window.addEventListener(PUSH_STATUS_EVENT, refresh);
    return () => {
      active = false;
      window.removeEventListener(PUSH_STATUS_EVENT, refresh);
    };
  }, []);

  const enable = useCallback(async () => {
    setIsBusy(true);
    setError(null);
    try {
      const next = await enablePush();
      setStatus(next);
      if (next === "on" && me && !me.notifications.push) {
        const res = await apiPatch("/api/me", { notifications: { push: true } });
        if (res.success) setMe({ ...me, notifications: { ...me.notifications, push: true } });
      }
    } catch (err) {
      console.error("Could not enable push notifications", err);
      setError(err instanceof Error && err.message ? err.message : "Couldn't turn on notifications. Please try again.");
    } finally {
      setIsBusy(false);
    }
  }, [me, setMe]);

  return { status, isBusy, error, enable };
}

function PushPrompt() {
  const { status, isBusy, error, enable } = usePushStatus();
  if (status === "denied") {
    return (
      <p className="border-b border-black/10 px-4 py-2.5 text-[11px] text-black/60 dark:border-white/10 dark:text-white/60">
        Notifications are blocked for this site. Allow them in your browser settings to get alerts.
      </p>
    );
  }
  if (status !== "off") return null;
  return (
    <div className="flex items-center gap-3 border-b border-black/10 bg-[#ff5870]/[0.06] px-4 py-2.5 dark:border-white/10">
      <BellRing size={16} className="shrink-0 text-[#ff5870]" />
      <span className="min-w-0 flex-1 text-xs text-black/70 dark:text-white/75">
        {error ?? "Get alerts for requests and matches, even when WhyNot? is closed."}
      </span>
      <button
        type="button"
        disabled={isBusy}
        onClick={() => void enable()}
        className="shrink-0 rounded-full bg-[#ff5870] px-3 py-1 text-[11px] font-semibold text-white disabled:opacity-60"
      >
        {isBusy ? "Turning on…" : "Turn on"}
      </button>
    </div>
  );
}

/** Closes a popover on an outside click or Escape. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) close();
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
}

const panelClass =
  "animate-fade-up absolute right-0 top-full z-50 mt-3 overflow-hidden rounded-2xl border border-black/10 bg-white text-black shadow-[0_16px_40px_rgba(0,0,0,0.18)] dark:border-white/10 dark:bg-[#151515] dark:text-white";

/**
 * Bell, theme, account menu: the signed-in controls of the app header, also used on the
 * landing page. `onDark` keeps the controls light on the landing page's dark hero.
 */
export default function HeaderActions({
  notifications,
  onMarkRead,
  onDark = false,
  children,
}: {
  notifications: NotificationSummary | null;
  onMarkRead: (id?: string) => void;
  onDark?: boolean;
  /** Extra controls at the end, e.g. the app's mobile menu. */
  children?: ReactNode;
}) {
  const pathname = usePathname();
  const logOut = useLogOut();
  const { me } = useMe();
  const { theme, toggleTheme } = useTheme();
  const [open, setOpen] = useState<"notifications" | "account" | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const notificationsRef = useDismiss(open === "notifications", close);
  const accountRef = useDismiss(open === "account", close);
  const toggle = (menu: "notifications" | "account") => setOpen((current) => (current === menu ? null : menu));

  // One look for every round control; light on the landing hero, themed elsewhere.
  const iconButton = `relative flex size-10 items-center justify-center rounded-full transition-colors ${
    onDark
      ? "text-white/85 hover:bg-white/10 hover:text-white aria-expanded:bg-white/15"
      : "text-black/70 hover:bg-black/[0.05] hover:text-black aria-expanded:bg-black/[0.06] dark:text-white/80 dark:hover:bg-white/10 dark:hover:text-white dark:aria-expanded:bg-white/10"
  }`;

  // Until KYC is approved the app pages are closed, so the menu routes directly to the active step.
  const menuItems =
    me?.role === "ADMIN"
      ? // The admin has no member profile: only the panel and the legal pages.
        [{ label: "Admin panel", href: "/admin", icon: LayoutDashboard }, ...profileMenuItems.filter((item) => item.href !== "/profile")]
      : me && me.step !== "DONE"
        ? [
            me.step === "PROFILE"
              ? { label: "Finish profile setup", href: pathForStep("PROFILE"), icon: ShieldCheck }
              : me.step === "KYC"
                ? { label: "Verify your identity", href: pathForStep("KYC"), icon: ShieldCheck }
                : { label: "Verification status", href: VERIFICATION_PATH, icon: ShieldCheck },
          ]
        : profileMenuItems;
  const unread = notifications?.unread ?? 0;
  const isDark = theme === "dark";
  const fullName = me ? `${me.firstName} ${me.lastName}`.trim() : "";

  return (
    <div className="flex items-center gap-1 sm:gap-1.5">
      {/* Notifications (members only: the admin has no member notifications page) */}
      {me?.role !== "ADMIN" && (
      <div ref={notificationsRef} className="sm:relative">
        <button
          type="button"
          aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
          aria-expanded={open === "notifications"}
          onClick={() => toggle("notifications")}
          className={iconButton}
        >
          <Bell size={20} strokeWidth={1.8} />
          {unread > 0 && (
            <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ff5870] px-1 text-[9px] font-semibold leading-none text-white ring-2 ring-white dark:ring-black">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>

        {open === "notifications" && (
          <div className={`${panelClass} max-sm:inset-x-3 max-sm:mt-0 sm:w-[22rem] sm:max-w-[calc(100vw-1.5rem)]`}>
            <div className="flex items-center justify-between px-4 py-3">
              <p className="text-sm font-semibold">
                Notifications
                {unread > 0 && <span className="ml-2 rounded-full bg-[#ff5870]/12 px-2 py-0.5 text-[11px] text-[#ff5870]">{unread} new</span>}
              </p>
              {unread > 0 && (
                <button type="button" onClick={() => onMarkRead()} className="text-xs font-medium text-[#ff5870] hover:underline">
                  Mark all as read
                </button>
              )}
            </div>
            <PushPrompt />
            <div className="thin-scrollbar max-h-96 overflow-y-auto border-t border-black/[0.07] py-1 dark:border-white/10">
              {!notifications || notifications.items.length === 0 ? (
                <div className="flex flex-col items-center px-6 py-8 text-center">
                  <span className="flex size-11 items-center justify-center rounded-full bg-black/[0.04] text-black/60 dark:bg-white/[0.06] dark:text-white/60">
                    <Bell size={20} />
                  </span>
                  <p className="mt-3 text-sm font-medium">You&apos;re all caught up</p>
                  <p className="mt-1 text-xs text-black/60 dark:text-white/60">Join requests, matches and account updates show up here.</p>
                </div>
              ) : (
                notifications.items.map((item) => (
                  <Link
                    key={item.id}
                    href={item.link ?? "/notifications"}
                    onClick={() => {
                      close();
                      if (!item.readAt) onMarkRead(item.id);
                    }}
                    className={`mx-1 flex items-start gap-3 rounded-xl px-3 py-2.5 hover:bg-black/[0.04] dark:hover:bg-white/[0.05] ${
                      item.readAt ? "" : "bg-[#ff5870]/[0.06]"
                    }`}
                  >
                    <NotificationIcon type={item.type} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-black/85 dark:text-white/90">{item.title}</span>
                      <span className="mt-0.5 line-clamp-2 block text-xs text-black/60 dark:text-white/65">{item.body}</span>
                      <span className="text-[11px] text-black/60 dark:text-white/60">{timeAgo(item.createdAt)}</span>
                    </span>
                    {!item.readAt && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-[#ff5870]" aria-label="Unread" />}
                  </Link>
                ))
              )}
            </div>
            <Link
              href="/notifications"
              onClick={close}
              className="block border-t border-black/[0.07] px-4 py-3 text-center text-xs font-semibold text-[#ff5870] hover:bg-black/[0.03] dark:border-white/10 dark:hover:bg-white/[0.04]"
            >
              See all notifications
            </Link>
          </div>
        )}
      </div>
      )}

      {/* Theme */}
      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        title={isDark ? "Light mode" : "Dark mode"}
        onClick={toggleTheme}
        className={iconButton}
      >
        {isDark ? <Sun size={20} strokeWidth={1.8} /> : <Moon size={20} strokeWidth={1.8} />}
      </button>

      {/* Account */}
      <div ref={accountRef} className="relative ml-1">
        <button
          type="button"
          aria-label="Account menu"
          aria-expanded={open === "account"}
          onClick={() => toggle("account")}
          className={`flex h-10 items-center gap-2 rounded-full border py-1 pl-1 pr-2.5 transition-colors ${
            onDark
              ? "border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.12] aria-expanded:bg-white/[0.14]"
              : "border-black/10 text-black hover:bg-black/[0.04] aria-expanded:bg-black/[0.05] dark:border-white/15 dark:text-white dark:hover:bg-white/[0.08] dark:aria-expanded:bg-white/10"
          }`}
        >
          <AccountAvatar url={me?.avatar?.url ?? null} name={fullName} size={32} />
          <span className="hidden max-w-28 truncate text-sm font-medium md:block">{me?.firstName ?? "Account"}</span>
          <ChevronDown size={15} className={`opacity-60 transition-transform ${open === "account" ? "rotate-180" : ""}`} />
        </button>

        {open === "account" && (
          <div className={`${panelClass} w-64 p-1.5`}>
            {me && (
              <>
                <div className="flex items-center gap-3 px-2.5 py-2.5">
                  <AccountAvatar url={me.avatar?.url ?? null} name={fullName} size={40} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{fullName}</p>
                    <p className="truncate text-xs text-black/60 dark:text-white/60">{me.username ? `@${me.username}` : me.email}</p>
                  </div>
                </div>
                <div className="mx-1 my-1 h-px bg-black/[0.07] dark:bg-white/10" />
              </>
            )}
            {menuItems.map(({ label, href, icon: Icon }) => {
              const isSelected = pathname === href || pathname?.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={close}
                  className={`flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm transition-colors ${
                    isSelected
                      ? "bg-[#ff5870]/10 font-medium text-[#ff5870]"
                      : "text-black/75 hover:bg-black/[0.05] hover:text-black dark:text-white/75 dark:hover:bg-white/[0.06] dark:hover:text-white"
                  }`}
                >
                  <Icon size={17} strokeWidth={1.8} className="shrink-0" />
                  {label}
                </Link>
              );
            })}
            <div className="mx-1 my-1 h-px bg-black/[0.07] dark:bg-white/10" />
            <button
              type="button"
              onClick={() => {
                close();
                void logOut();
              }}
              className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm font-medium text-[#e5364f] transition-colors hover:bg-[#ff5870]/10"
            >
              <LogOut size={17} strokeWidth={1.8} />
              Log out
            </button>
          </div>
        )}
      </div>

      {children}
    </div>
  );
}

function AccountAvatar({ url, name, size }: { url: string | null; name: string; size: number }) {
  return (
    <span
      className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#ff5870] to-[#ff7651] text-xs font-semibold text-white"
      style={{ width: size, height: size }}
    >
      {url ? (
        <Image src={url} alt="" fill sizes={`${size}px`} className="object-cover" />
      ) : name ? (
        name.charAt(0).toUpperCase()
      ) : (
        <UserRound size={size * 0.5} />
      )}
    </span>
  );
}
