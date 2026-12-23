"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { apiGet } from "@/lib/api-client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Bell,
  ChevronDown,
  ChevronRight,
  Flag,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import { useLogOut } from "@/components/layout/HeaderActions";
import { useTheme } from "@/components/theme/ThemeProvider";
import { activeNavItem, adminMenuItems, adminNavGroups, type AdminNavItem, type AdminPending } from "@/components/admin/admin-nav";
import { AdminMenu, iconButton, menuDanger, menuDivider, menuItem, menuLabel, menuPanel, useDismiss } from "@/components/admin/controls";
import { ADMIN_GRADIENT, Avatar } from "@/components/admin/ui";

export interface AdminShellUser {
  name: string;
  email: string;
  avatarUrl: string | null;
}

function isActive(pathname: string, item: AdminNavItem) {
  if (item.href === "/admin") return pathname === "/admin";
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function Sidebar({ pending, onNavigate }: { pending: AdminPending; onNavigate?: () => void }) {
  const pathname = usePathname() ?? "";

  return (
    <div className="flex h-full flex-col">
      <Link href="/admin" onClick={onNavigate} className="flex h-16 shrink-0 items-center gap-3 px-5">
        <Image src="/assets/logo-black.png" alt="" width={64} height={41} className="h-auto w-12 shrink-0 dark:hidden" />
        <Image src="/assets/logo.png" alt="" width={64} height={41} className="hidden h-auto w-12 shrink-0 dark:block" />
        <span className="min-w-0">
          <span className="block truncate text-[13px] font-semibold leading-tight">WhyNot? Admin</span>
          <span className="block truncate text-[11px] text-black/60 dark:text-white/60">Control panel</span>
        </span>
      </Link>

      <nav aria-label="Admin" className="thin-scrollbar flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {adminNavGroups.map((group) => (
          <div key={group.label}>
            <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-black/60 dark:text-white/60">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(pathname, item);
                const Icon = item.icon;
                const badge = item.badge && pending[item.badge] > 0 ? pending[item.badge] : null;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={`flex h-9 items-center gap-3 rounded-lg px-3 text-[13px] transition-colors ${
                        active
                          ? `${ADMIN_GRADIENT} font-medium text-white shadow-[0_4px_12px_rgba(255,104,112,0.28)]`
                          : "text-black/70 hover:bg-black/[0.04] hover:text-black dark:text-white/70 dark:hover:bg-white/[0.06] dark:hover:text-white"
                      }`}
                    >
                      <Icon size={17} strokeWidth={1.8} className="shrink-0" />
                      <span className="flex-1 truncate">{item.label}</span>
                      {badge !== null && (
                        <span
                          className={`min-w-5 rounded-full px-1.5 py-px text-center text-[11px] font-semibold ${
                            active ? "bg-white/25 text-white" : "bg-[#ff5870] text-white"
                          }`}
                        >
                          {badge > 99 ? "99+" : badge}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

    </div>
  );
}

/** Light / Dark choice. */
function ThemeMenu() {
  const { theme, setTheme } = useTheme();
  return (
    <AdminMenu
      label="Theme"
      heading="Appearance"
      actions={[
        { label: "Light", icon: Sun, selected: theme === "light", onSelect: () => setTheme("light") },
        { label: "Dark", icon: Moon, selected: theme === "dark", onSelect: () => setTheme("dark") },
      ]}
      trigger={({ open, toggle }) => (
        <button type="button" aria-label="Change theme" aria-haspopup="menu" aria-expanded={open} onClick={toggle} className={iconButton}>
          {theme === "dark" ? <Moon size={18} strokeWidth={1.8} /> : <Sun size={18} strokeWidth={1.8} />}
        </button>
      )}
    />
  );
}

/** Bell: what is waiting for the admin. */
function AttentionBell({ pending }: { pending: AdminPending }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, () => setOpen(false));
  const total = pending.kyc + pending.reports;
  const plural = (count: number) => (count === 1 ? "" : "s");
  const items = [
    {
      label: "KYC verifications",
      href: "/admin/users?status=PENDING",
      icon: ShieldCheck,
      text: pending.kyc ? `${pending.kyc} selfie${plural(pending.kyc)} waiting for review` : "You're all caught up",
    },
    {
      label: "User reports",
      href: "/admin/reports",
      icon: Flag,
      text: pending.reports ? `${pending.reports} report${plural(pending.reports)} waiting for review` : "You're all caught up",
    },
  ];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={total ? `${total} item${plural(total)} waiting for review` : "Nothing needs attention"}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={`relative ${iconButton}`}
      >
        <Bell size={18} strokeWidth={1.8} />
        {total > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ff4d67] px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-white dark:ring-[#0f0f0f]">
            {total > 99 ? "99+" : total}
          </span>
        )}
      </button>
      {open && (
        <div role="menu" className={`${menuPanel} right-0 top-full w-72`}>
          <p className={menuLabel}>Needs attention</p>
          {items.map(({ label, href, icon: Icon, text }) => (
            <Link key={href} href={href} role="menuitem" onClick={() => setOpen(false)} className={menuItem}>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#ff5870]/10 text-[#ff5870]">
                <Icon size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-black dark:text-white">{label}</span>
                <span className="block text-xs text-black/60 dark:text-white/60">{text}</span>
              </span>
              <ChevronRight size={15} className="text-black/30 dark:text-white/30" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function ProfileMenu({ user }: { user: AdminShellUser }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const logOut = useLogOut();
  useDismiss(ref, open, () => setOpen(false));

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex items-center gap-2.5 rounded-lg py-1 pl-1 pr-2 transition-colors hover:bg-black/[0.05] aria-expanded:bg-black/[0.05] dark:hover:bg-white/[0.08] dark:aria-expanded:bg-white/[0.08]"
      >
        <Avatar name={user.name} url={user.avatarUrl} size={30} />
        <span className="hidden min-w-0 text-left sm:block">
          <span className="block max-w-36 truncate text-[13px] font-medium leading-tight">{user.name}</span>
          <span className="block text-[11px] leading-tight text-black/60 dark:text-white/60">Administrator</span>
        </span>
        <ChevronDown size={15} className={`text-black/60 transition-transform dark:text-white/60 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div role="menu" className={`${menuPanel} right-0 top-full w-60`}>
          <div className="px-3 py-2">
            <p className="truncate text-[13px] font-medium">{user.name}</p>
            <p className="truncate text-xs text-black/60 dark:text-white/60">{user.email}</p>
          </div>
          <div className={menuDivider} />
          {adminMenuItems.map(({ label, href, icon: Icon }) => (
            <Link key={href} href={href} role="menuitem" onClick={() => setOpen(false)} className={menuItem}>
              <Icon size={15} strokeWidth={1.9} />
              {label}
            </Link>
          ))}
          <div className={menuDivider} />
          <button type="button" role="menuitem" onClick={() => void logOut()} className={menuDanger}>
            <LogOut size={15} strokeWidth={1.9} />
            Log out
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Admin frame: fixed sidebar on large screens (a drawer on small ones) and a sticky top bar
 * with the breadcrumb, theme, attention bell and account menu. Pages render in a centred column.
 */
/** How often the bell and badges check for new KYC selfies and reports. */
const PENDING_POLL_MS = 30_000;

/**
 * Bell and sidebar counts. Start from the server's numbers, follow them when the layout re-renders
 * (router.refresh after a review), and poll while the tab is visible so new items appear on their own.
 */
function useLivePending(initial: AdminPending) {
  const [state, setState] = useState({ from: initial, value: initial });
  // A new server value (after router.refresh) replaces whatever the last poll said.
  if (state.from !== initial) setState({ from: initial, value: initial });

  useEffect(() => {
    let cancelled = false;
    async function refresh() {
      if (document.visibilityState !== "visible") return;
      const result = await apiGet<AdminPending>("/api/admin/pending");
      if (!cancelled && result.success) setState((current) => ({ ...current, value: result.data }));
    }
    const timer = window.setInterval(() => void refresh(), PENDING_POLL_MS);
    const onVisible = () => void refresh();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, []);

  return state.value;
}

export default function AdminShell({
  user,
  pending: initialPending,
  children,
}: {
  user: AdminShellUser;
  pending: AdminPending;
  children: ReactNode;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = usePathname() ?? "";
  const pending = useLivePending(initialPending);
  const current = activeNavItem(pathname);

  // Close the drawer whenever the page changes.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setDrawerOpen(false);
  }

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setDrawerOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  const sidebarClass = "border-r border-black/[0.07] bg-white dark:border-white/10 dark:bg-[#0f0f0f]";

  return (
    <div className="min-h-screen bg-[#f7f7f8] text-[#111] dark:bg-[#0a0a0a] dark:text-white">
      <aside className={`fixed inset-y-0 left-0 z-30 hidden w-60 lg:block ${sidebarClass}`}>
        <Sidebar pending={pending} />
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          />
          <aside className={`absolute inset-y-0 left-0 w-[min(260px,calc(100vw-3rem))] shadow-2xl ${sidebarClass}`}>
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setDrawerOpen(false)}
              className={`absolute right-2 top-3.5 ${iconButton}`}
            >
              <X size={18} />
            </button>
            <Sidebar pending={pending} onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-black/[0.07] bg-white/85 px-4 backdrop-blur-md dark:border-white/10 dark:bg-[#0f0f0f]/85 sm:px-6 lg:px-8">
          <button
            type="button"
            aria-label="Open menu"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
            className={`-ml-2 lg:hidden ${iconButton}`}
          >
            <Menu size={20} />
          </button>

          <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center gap-1.5 text-[13px]">
            <Link href="/admin" className="hidden text-black/60 hover:text-black dark:text-white/60 dark:hover:text-white sm:inline">
              Admin
            </Link>
            <ChevronRight size={14} className="hidden shrink-0 text-black/25 dark:text-white/25 sm:inline" />
            <span className="truncate font-medium">{current?.label ?? "Dashboard"}</span>
          </nav>

          <div className="flex items-center gap-1">
            <ThemeMenu />
            <AttentionBell pending={pending} />
            <span className="mx-1.5 hidden h-6 w-px bg-black/10 dark:bg-white/10 sm:block" aria-hidden="true" />
            <ProfileMenu user={user} />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1240px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
