"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, ChevronDown, UserRound } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { clearMeCache, useMe } from "@/hooks/use-me";
import { apiGet, apiPost } from "@/lib/api-client";
import type { NotificationItem, NotificationSummary } from "@/types";

const NOTIFICATIONS_POLL_MS = 30_000;

const profileMenuItems = [
  { label: "Profile", href: "/profile" },
  { label: "Terms of Service", href: "/profile/legal" },
  { label: "Privacy Policy", href: "/profile/privacy" },
];

function timeAgo(iso: string) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

function notificationLink(item: NotificationItem) {
  return item.type === "REQUEST" ? `/plan/my-plan/${item.plan.id}` : `/chat?match=${item.id}`;
}

function notificationText(item: NotificationItem) {
  return item.type === "REQUEST"
    ? `${item.user.firstName} wants to join "${item.plan.title}"`
    : `${item.user.firstName} accepted you for "${item.plan.title}"`;
}

export function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ff5870] px-1 text-[9px] font-semibold leading-none text-white">
      {count > 9 ? "9+" : count}
    </span>
  );
}

/** Notification summary: loaded on every navigation and polled while the tab is visible. */
export function useNotifications() {
  const pathname = usePathname();
  const [notifications, setNotifications] = useState<NotificationSummary | null>(null);

  const load = useCallback(async () => {
    const result = await apiGet<NotificationSummary>("/api/me/notifications");
    if (result.success) setNotifications(result.data);
  }, []);

  useEffect(() => {
    // Fetch-on-change: state is only set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [pathname, load]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, NOTIFICATIONS_POLL_MS);
    return () => clearInterval(timer);
  }, [load]);

  /** Opening the list marks everything in it as seen. */
  const markSeen = useCallback(() => {
    if (!notifications || notifications.unseen === 0) return;
    setNotifications({ ...notifications, unseen: 0 });
    void apiPost("/api/me/notifications");
  }, [notifications]);

  return { notifications, markSeen };
}

export function useLogOut() {
  const router = useRouter();
  return useCallback(async () => {
    await apiPost("/api/auth/logout");
    clearMeCache();
    router.replace("/auth/login");
    router.refresh();
  }, [router]);
}

/**
 * Bell, profile menu, theme toggle and Log out: the signed-in controls of the app header,
 * also used on the landing page. `onDark` keeps the icons light on the landing page's dark hero.
 */
export default function HeaderActions({
  notifications,
  onOpenNotifications,
  onDark = false,
  children,
}: {
  notifications: NotificationSummary | null;
  onOpenNotifications: () => void;
  onDark?: boolean;
  /** Extra controls after Log out, e.g. the app's mobile menu. */
  children?: ReactNode;
}) {
  const pathname = usePathname();
  const logOut = useLogOut();
  const { me } = useMe();
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setIsProfileMenuOpen(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setIsNotificationsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function toggleNotifications() {
    const opening = !isNotificationsOpen;
    setIsNotificationsOpen(opening);
    if (opening) onOpenNotifications();
  }

  const iconClass = onDark
    ? "text-white/80 hover:text-white"
    : "text-black/70 hover:text-black dark:text-white/80 dark:hover:text-white";
  const menuItems = me?.role === "ADMIN" ? [...profileMenuItems, { label: "Admin", href: "/admin" }] : profileMenuItems;

  return (
    <div className="flex items-center gap-3">
      <div ref={notificationsRef} className="relative">
        <button
          type="button"
          aria-label="Notifications"
          aria-expanded={isNotificationsOpen}
          onClick={toggleNotifications}
          className={`relative flex ${iconClass}`}
        >
          <Bell size={21} />
          <Badge count={notifications?.unseen ?? 0} />
        </button>

        {isNotificationsOpen && (
          <div className="absolute right-0 top-full z-50 mt-3 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-lg border border-black/10 bg-white text-black shadow-xl dark:border-white/15 dark:bg-[#121212] dark:text-white">
            <p className="border-b border-black/10 px-4 py-3 text-sm font-semibold dark:border-white/10">Notifications</p>
            <div className="max-h-96 overflow-y-auto py-1">
              {!notifications || notifications.items.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-black/50 dark:text-white/50">
                  Nothing new. Join requests and matches will show up here.
                </p>
              ) : (
                notifications.items.map((item) => (
                  <Link
                    key={`${item.type}-${item.id}`}
                    href={notificationLink(item)}
                    onClick={() => setIsNotificationsOpen(false)}
                    className="flex items-start gap-3 px-4 py-2.5 hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    <span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#ff9472] to-[#ff5870] text-sm font-semibold text-white">
                      {item.user.avatar ? (
                        <Image src={item.user.avatar.url} alt={item.user.firstName} fill sizes="36px" className="object-cover" />
                      ) : (
                        item.user.firstName.charAt(0)
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-black/80 dark:text-white/85">{notificationText(item)}</span>
                      <span className="text-[11px] text-black/40 dark:text-white/40">{timeAgo(item.createdAt)}</span>
                    </span>
                  </Link>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      <div ref={profileMenuRef} className="relative">
        <button
          type="button"
          aria-label="Profile menu"
          aria-expanded={isProfileMenuOpen}
          onClick={() => setIsProfileMenuOpen((open) => !open)}
          className={`flex items-center gap-0.5 ${iconClass}`}
        >
          {me?.avatar ? (
            <span className="relative size-7 overflow-hidden rounded-full border border-black/10 dark:border-white/20">
              <Image src={me.avatar.url} alt="Your profile photo" fill sizes="28px" className="object-cover" />
            </span>
          ) : (
            <UserRound size={21} />
          )}
          <ChevronDown size={13} className={`transition-transform ${isProfileMenuOpen ? "rotate-180" : ""}`} />
        </button>

        {isProfileMenuOpen && (
          <div className="absolute right-0 top-full z-50 mt-3 w-48 overflow-hidden rounded-lg border border-black/10 bg-white py-1 shadow-xl dark:border-white/15 dark:bg-[#121212]">
            {menuItems.map(({ label, href }) => {
              const isSelected = pathname === href || pathname?.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setIsProfileMenuOpen(false)}
                  className={`block px-4 py-2.5 text-sm ${
                    isSelected
                      ? "bg-black/5 text-black dark:bg-white/10 dark:text-white"
                      : "text-black/70 hover:bg-black/5 hover:text-black dark:text-white/75 dark:hover:bg-white/5 dark:hover:text-white"
                  }`}
                >
                  {label}
                </Link>
              );
            })}
            {/* The Log out button is hidden on small screens; it lives here instead. */}
            <button
              type="button"
              onClick={() => {
                setIsProfileMenuOpen(false);
                void logOut();
              }}
              className="block w-full border-t border-black/10 px-4 py-2.5 text-left text-sm font-semibold text-[#ff5870] hover:bg-black/5 dark:border-white/10 dark:hover:bg-white/5 sm:hidden"
            >
              Log out
            </button>
          </div>
        )}
      </div>

      <ThemeToggle />
      <button
        type="button"
        onClick={() => void logOut()}
        className="hidden rounded-full bg-gradient-to-r from-[#ff5870] to-[#ff7651] px-5 py-2.5 text-sm font-semibold text-white sm:block"
      >
        Log out
      </button>

      {children}
    </div>
  );
}
