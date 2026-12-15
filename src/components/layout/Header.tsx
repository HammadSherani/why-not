"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, ChevronDown, Menu, UserRound, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { clearMeCache, useMe } from "@/hooks/use-me";
import { apiGet, apiPost } from "@/lib/api-client";
import type { NotificationItem, NotificationSummary } from "@/types";

const NOTIFICATIONS_POLL_MS = 30_000;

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

function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ff5870] px-1 text-[9px] font-semibold leading-none text-white">
      {count > 9 ? "9+" : count}
    </span>
  );
}

const planMenuItems = [
  { label: "Create Plan", href: "/plan/create-my-plan" },
  { label: "My Plan", href: "/plan/my-plan" },
];

const profileMenuItems = [
  { label: "Profile", href: "/profile" },
  { label: "Terms of Service", href: "/profile/legal" },
  { label: "Privacy Policy", href: "/profile/privacy" },
];

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [isPlanMenuOpen, setIsPlanMenuOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationSummary | null>(null);
  const { me } = useMe();
  const menuRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    const result = await apiGet<NotificationSummary>("/api/me/notifications");
    if (result.success) setNotifications(result.data);
  }, []);

  // On every navigation (e.g. after reading a chat) and on a slow timer while the tab is visible.
  useEffect(() => {
    // Fetch-on-change: state is only set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadNotifications();
  }, [pathname, loadNotifications]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void loadNotifications();
    }, NOTIFICATIONS_POLL_MS);
    return () => clearInterval(timer);
  }, [loadNotifications]);

  function toggleNotifications() {
    const opening = !isNotificationsOpen;
    setIsNotificationsOpen(opening);
    if (opening && notifications && notifications.unseen > 0) {
      setNotifications({ ...notifications, unseen: 0 });
      void apiPost("/api/me/notifications");
    }
  }

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsPlanMenuOpen(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setIsProfileMenuOpen(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setIsNotificationsOpen(false);
      }
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(event.target as Node)) {
        setIsMobileMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setIsMobileMenuOpen(false);
    }
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isMobileMenuOpen]);

  async function logOut() {
    await apiPost("/api/auth/logout");
    clearMeCache();
    router.replace("/auth/login");
    router.refresh();
  }

  const isDiscoverActive = pathname?.startsWith("/discover");
  const isPlanActive = pathname?.startsWith("/plan");
  const isChatActive = pathname?.startsWith("/chat");
  const isActive = (href: string) => pathname === href || pathname?.startsWith(`${href}/`);

  const mobileLinks = [
    { label: "Discover", href: "/discover", active: !!isDiscoverActive, badge: 0 },
    ...planMenuItems.map(({ label, href }) => ({ label, href, active: !!isActive(href), badge: 0 })),
    { label: "Chat", href: "/chat", active: !!isChatActive, badge: notifications?.unreadMessages ?? 0 },
  ];

  return (
    <header className="relative flex items-center justify-between gap-4 px-6 py-6 sm:px-10 sm:py-8 lg:px-16 xl:px-24">
      <Link href="/discover">
        <Image src="/assets/logo.png" alt="WhyNot" width={90} height={58} className="hidden h-auto w-16 dark:block" />
        <Image
          src="/assets/logo-black.png"
          alt="WhyNot"
          width={90}
          height={58}
          className="block h-auto w-16 dark:hidden"
        />
      </Link>

      <nav className="hidden items-center gap-8 text-sm text-black/70 dark:text-white/75 sm:flex">
        <Link
          href="/discover"
          className={`border-b-2 pb-2 ${
            isDiscoverActive
              ? "border-[#ff5870] font-semibold text-[#ff5870]"
              : "border-transparent hover:text-black dark:hover:text-white"
          }`}
        >
          Discover
        </Link>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setIsPlanMenuOpen((open) => !open)}
            className={`flex items-center gap-1 border-b-2 pb-2 ${
              isPlanActive
                ? "border-[#ff5870] font-semibold text-[#ff5870]"
                : "border-transparent hover:text-black dark:hover:text-white"
            }`}
          >
            Plan
            <ChevronDown size={13} className={`transition-transform ${isPlanMenuOpen ? "rotate-180" : ""}`} />
          </button>

          {isPlanMenuOpen && (
            <div className="absolute left-0 top-full z-50 mt-3 w-44 overflow-hidden rounded-lg border border-black/10 bg-white py-1 shadow-xl dark:border-white/15 dark:bg-[#121212]">
              {planMenuItems.map(({ label, href }) => {
                const isSelected = pathname === href || pathname?.startsWith(`${href}/`);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setIsPlanMenuOpen(false)}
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
            </div>
          )}
        </div>

        <Link
          href="/chat"
          className={`relative border-b-2 pb-2 ${
            isChatActive
              ? "border-[#ff5870] font-semibold text-[#ff5870]"
              : "border-transparent hover:text-black dark:hover:text-white"
          }`}
        >
          Chat
          <Badge count={notifications?.unreadMessages ?? 0} />
        </Link>
      </nav>

      <div className="flex items-center gap-3">
        <div ref={notificationsRef} className="relative">
          <button
            type="button"
            aria-label="Notifications"
            onClick={toggleNotifications}
            className="relative flex text-black/70 hover:text-black dark:text-white/80 dark:hover:text-white"
          >
            <Bell size={21} />
            <Badge count={notifications?.unseen ?? 0} />
          </button>

          {isNotificationsOpen && (
            <div className="absolute right-0 top-full z-50 mt-3 w-80 overflow-hidden rounded-lg border border-black/10 bg-white shadow-xl dark:border-white/15 dark:bg-[#121212]">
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
            onClick={() => setIsProfileMenuOpen((open) => !open)}
            className="flex items-center gap-0.5 text-black/70 hover:text-black dark:text-white/80 dark:hover:text-white"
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
              {(me?.role === "ADMIN" ? [...profileMenuItems, { label: "Admin", href: "/admin" }] : profileMenuItems).map(({ label, href }) => {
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
            </div>
          )}
        </div>
        <ThemeToggle />
        <button
          type="button"
          onClick={logOut}
          className="hidden rounded-full bg-gradient-to-r from-[#ff5870] to-[#ff7651] px-5 py-2.5 text-sm font-semibold text-white sm:block"
        >
          Log out
        </button>

        {/* Small screens: the nav above is hidden, so it lives in this menu instead. */}
        <div ref={mobileMenuRef} className="sm:hidden">
          <button
            type="button"
            aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={isMobileMenuOpen}
            aria-controls="mobile-menu"
            onClick={() => setIsMobileMenuOpen((open) => !open)}
            className="relative flex text-black/70 hover:text-black dark:text-white/80 dark:hover:text-white"
          >
            {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            {!isMobileMenuOpen && <Badge count={notifications?.unreadMessages ?? 0} />}
          </button>

          {isMobileMenuOpen && (
            <nav
              id="mobile-menu"
              className="absolute inset-x-4 top-full z-50 overflow-hidden rounded-xl border border-black/10 bg-white py-2 shadow-xl dark:border-white/15 dark:bg-[#121212]"
            >
              {mobileLinks.map(({ label, href, active, badge }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center justify-between px-5 py-3 text-sm ${
                    active
                      ? "bg-[#ff5870]/10 font-semibold text-[#ff5870]"
                      : "text-black/75 hover:bg-black/5 dark:text-white/80 dark:hover:bg-white/5"
                  }`}
                >
                  {label}
                  {badge > 0 && (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#ff5870] px-1.5 text-[10px] font-semibold text-white">
                      {badge > 9 ? "9+" : badge}
                    </span>
                  )}
                </Link>
              ))}
              <div className="mx-5 my-2 border-t border-black/10 dark:border-white/10" />
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  void logOut();
                }}
                className="block w-full px-5 py-3 text-left text-sm font-semibold text-[#ff5870] hover:bg-black/5 dark:hover:bg-white/5"
              >
                Log out
              </button>
            </nav>
          )}
        </div>
      </div>
    </header>
  );
}
