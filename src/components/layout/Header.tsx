"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import HeaderActions, { Badge, useLogOut, useNotifications } from "@/components/layout/HeaderActions";

const planMenuItems = [
  { label: "Create Plan", href: "/plan/create-my-plan" },
  { label: "My Plan", href: "/plan/my-plan" },
  { label: "Requests", href: "/plan/requested" },
];

export default function Header() {
  const pathname = usePathname();
  const [isPlanMenuOpen, setIsPlanMenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { notifications, markRead } = useNotifications();
  const logOut = useLogOut();
  const menuRef = useRef<HTMLDivElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsPlanMenuOpen(false);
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
    <header className="sticky top-0 z-40 flex items-center justify-between gap-4 border-b border-black/5 bg-white/85 px-6 py-4 backdrop-blur-md supports-[backdrop-filter]:bg-white/70 dark:border-white/10 dark:bg-black/85 dark:supports-[backdrop-filter]:bg-black/70 sm:px-10 sm:py-5 lg:px-16 xl:px-24">
      <Link href="/" aria-label="WhyNot home" className="shrink-0">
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

      <HeaderActions notifications={notifications} onMarkRead={markRead}>
        {/* Small screens: the nav above is hidden, so it lives in this menu instead. */}
        <div ref={mobileMenuRef} className="sm:hidden">
          <button
            type="button"
            aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={isMobileMenuOpen}
            aria-controls="mobile-menu"
            onClick={() => setIsMobileMenuOpen((open) => !open)}
            className="relative flex size-10 items-center justify-center rounded-full text-black/70 transition-colors hover:bg-black/[0.05] hover:text-black dark:text-white/80 dark:hover:bg-white/10 dark:hover:text-white"
          >
            {isMobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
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
      </HeaderActions>
    </header>
  );
}
