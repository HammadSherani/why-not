"use client";

import { Check, ChevronDown, ChevronLeft, ChevronRight, MoreHorizontal, Search, X, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type ReactNode, type RefObject } from "react";
import { StatusPill } from "@/components/admin/ui";
import type { VerificationStatus } from "@/types";

/** Shared admin controls: dropdowns, status tabs, search box, pagination, modal and empty state. */

/** Closes a popover on an outside click or Escape. */
export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [ref, open, close]);
}

/** One look for every admin dropdown panel and its rows. */
export const menuPanel =
  "animate-fade-up absolute z-50 mt-2 min-w-48 overflow-hidden rounded-xl border border-black/10 bg-white p-1 text-[13px] shadow-[0_12px_32px_rgba(17,17,26,0.14)] dark:border-white/10 dark:bg-[#1a1a1a] dark:shadow-[0_12px_32px_rgba(0,0,0,0.5)]";
export const menuItem =
  "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-black/75 transition-colors hover:bg-black/[0.05] hover:text-black disabled:pointer-events-none disabled:opacity-40 dark:text-white/75 dark:hover:bg-white/[0.07] dark:hover:text-white";
export const menuDanger =
  "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[#e5364f] transition-colors hover:bg-[#ff5870]/10 disabled:pointer-events-none disabled:opacity-40 dark:text-[#ff7d91]";
export const menuLabel = "px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-black/60 dark:text-white/60";
export const menuDivider = "my-1 h-px bg-black/[0.07] dark:bg-white/10";

export interface MenuAction {
  label: string;
  icon?: LucideIcon;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
  /** Shows a check mark (for choice menus). */
  selected?: boolean;
}

/**
 * Dropdown menu: `trigger` gets the open state and a toggle; the panel lists `actions`.
 * Used for row actions, the theme picker and other small menus so they all behave the same.
 */
/** Menus never grow taller than this; longer lists scroll inside. */
const MENU_MAX_HEIGHT = 320;
/** Room a menu wants below its button before it opens upward instead. */
const MENU_MIN_ROOM = 220;
/** Space kept between a menu and the edge of the screen. */
const MENU_EDGE_GAP = 12;

export function AdminMenu({
  label,
  actions,
  align = "right",
  trigger,
  heading,
}: {
  label: string;
  actions: MenuAction[];
  align?: "left" | "right";
  heading?: string;
  trigger?: (props: { open: boolean; toggle: (event: ReactMouseEvent<HTMLElement>) => void }) => ReactNode;
}) {
  const [position, setPosition] = useState<CSSProperties | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const open = position !== null;
  const close = useCallback(() => setPosition(null), []);
  useDismiss(ref, open, close);

  // The panel is fixed to the viewport so tables with overflow can't clip it. It opens on the
  // side with more room, never grows past the screen (long lists scroll inside it), and closes
  // when the page scrolls or resizes instead of drifting.
  const toggle = (event: ReactMouseEvent<HTMLElement>) => {
    if (open) {
      close();
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom - MENU_EDGE_GAP;
    const above = rect.top - MENU_EDGE_GAP;
    const openDown = below >= MENU_MIN_ROOM || below >= above;
    const vertical = openDown ? { top: rect.bottom + 6 } : { bottom: window.innerHeight - rect.top + 6 };
    const horizontal = align === "right" ? { right: window.innerWidth - rect.right } : { left: rect.left };
    const maxHeight = Math.min(MENU_MAX_HEIGHT, Math.max(openDown ? below : above, 120));
    setPosition({ position: "fixed", marginTop: 0, maxHeight, overflowY: "auto", ...vertical, ...horizontal });
  };

  useEffect(() => {
    if (!open) return;
    // Scrolling inside the menu itself must not close it.
    const onScroll = (event: Event) => {
      if (event.target instanceof Node && ref.current?.contains(event.target)) return;
      close();
    };
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
    };
  }, [open, close]);

  return (
    <div ref={ref} className="relative inline-flex">
      {trigger ? (
        trigger({ open, toggle })
      ) : (
        <button
          type="button"
          aria-label={label}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={toggle}
          className={iconButton}
        >
          <MoreHorizontal size={17} />
        </button>
      )}
      {open && (
        <div role="menu" aria-label={label} className={menuPanel} style={position}>
          {heading && <p className={`${menuLabel} sticky -top-1 z-10 -mx-1 -mt-1 bg-white px-4 pt-3 dark:bg-[#1a1a1a]`}>{heading}</p>}
          {actions.map(({ label: text, icon: Icon, onSelect, danger, disabled, selected }) => (
            <button
              key={text}
              type="button"
              role={selected === undefined ? "menuitem" : "menuitemradio"}
              aria-checked={selected}
              disabled={disabled}
              onClick={() => {
                close();
                onSelect();
              }}
              className={danger ? menuDanger : menuItem}
            >
              {Icon && <Icon size={15} strokeWidth={1.9} className="shrink-0" />}
              <span className="flex-1">{text}</span>
              {selected && <Check size={14} className="text-[#ff5870]" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Square icon-only button (row actions, top bar). */
export const iconButton =
  "flex size-9 items-center justify-center rounded-lg text-black/60 transition-colors hover:bg-black/[0.05] hover:text-black aria-expanded:bg-black/[0.05] aria-expanded:text-black dark:text-white/60 dark:hover:bg-white/[0.08] dark:hover:text-white dark:aria-expanded:bg-white/[0.08] dark:aria-expanded:text-white";

export function AdminTabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-black/10 [scrollbar-width:none] dark:border-white/10 [&::-webkit-scrollbar]:hidden">
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 pb-2.5 text-[13px] transition-colors ${
              active
                ? "border-[#ff5870] font-medium text-[#ff5870]"
                : "border-transparent text-black/60 hover:text-black dark:text-white/60 dark:hover:text-white"
            }`}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span
                className={`rounded-full px-1.5 py-px text-[11px] font-medium ${
                  active ? "bg-[#ff5870]/12 text-[#ff5870]" : "bg-black/[0.06] text-black/60 dark:bg-white/10 dark:text-white/60"
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function AdminSearch({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="flex h-9 w-full items-center gap-2 rounded-lg border border-black/15 bg-white px-3 text-black/60 focus-within:border-[#ff5870] dark:border-white/15 dark:bg-transparent dark:text-white/60">
      <Search size={15} />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full bg-transparent text-[13px] text-black outline-none placeholder:text-black/60 dark:text-white dark:placeholder:text-white/60"
      />
    </label>
  );
}

export function AdminPagination({
  page,
  pageSize,
  total,
  onChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex items-center justify-between gap-3 px-1 pt-4 text-[13px] text-black/60 dark:text-white/60">
      <span>
        {from}–{to} of {total}
      </span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          className="flex size-8 items-center justify-center rounded-lg border border-black/10 hover:bg-black/5 disabled:opacity-40 dark:border-white/15 dark:hover:bg-white/10"
        >
          <ChevronLeft size={15} />
        </button>
        <span className="px-2">
          {page} / {pages}
        </span>
        <button
          type="button"
          aria-label="Next page"
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
          className="flex size-8 items-center justify-center rounded-lg border border-black/10 hover:bg-black/5 disabled:opacity-40 dark:border-white/15 dark:hover:bg-white/10"
        >
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}

/** Centered dialog: Escape and the backdrop close it (unless `busy`). */
export function AdminModal({
  title,
  description,
  onClose,
  busy = false,
  children,
  footer,
  width = "max-w-md",
}: {
  title: string;
  description?: string;
  onClose: () => void;
  busy?: boolean;
  children: ReactNode;
  footer: ReactNode;
  width?: string;
}) {
  const titleId = useId();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose, busy]);

  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`animate-fade-up flex max-h-[calc(100dvh-2rem)] w-full ${width} flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-[#161616]`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-black/[0.06] px-5 py-4 dark:border-white/10">
          <div>
            <h2 id={titleId} className="text-base font-semibold">
              {title}
            </h2>
            {description && <p className="mt-0.5 text-[13px] text-black/60 dark:text-white/60">{description}</p>}
          </div>
          <button
            type="button"
            aria-label="Close"
            disabled={busy}
            onClick={onClose}
            className="flex size-8 shrink-0 items-center justify-center rounded-lg hover:bg-black/5 disabled:opacity-40 dark:hover:bg-white/10"
          >
            <X size={16} />
          </button>
        </div>
        <div className="thin-scrollbar overflow-y-auto px-5 py-4">{children}</div>
        <div className="flex justify-end gap-2 border-t border-black/[0.06] px-5 py-3.5 dark:border-white/10">{footer}</div>
      </div>
    </div>
  );
}

const buttonBase = "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-4 text-[13px] font-semibold transition disabled:opacity-50";

export const adminButton = {
  primary: `${buttonBase} bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-white hover:opacity-90`,
  secondary: `${buttonBase} border border-black/15 hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10`,
  destructive: `${buttonBase} bg-[#e5364f] text-white hover:bg-[#cc2a42]`,
  danger: `${buttonBase} bg-[#ff5870]/10 text-[#e5364f] hover:bg-[#ff5870]/20 dark:text-[#ff7d91]`,
};

export function AdminEmpty({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-[#ff5870]/10 text-[#ff5870]">{icon}</span>
      <p className="mt-4 text-sm font-semibold">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[13px] text-black/60 dark:text-white/60">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

const kycTone = { VERIFIED: "green", PENDING: "blue", REJECTED: "red", NONE: "gray" } as const;
const kycText = { VERIFIED: "Verified", PENDING: "Pending", REJECTED: "Rejected", NONE: "Not submitted" } as const;

export function KycPill({ status }: { status: VerificationStatus }) {
  return <StatusPill tone={kycTone[status]}>{kycText[status]}</StatusPill>;
}

/** Filter dropdown that looks like a select: "Sort: Newest ▾". */
export function AdminSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  icon: Icon,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  icon?: LucideIcon;
}) {
  const current = options.find((option) => option.value === value) ?? options[0];
  return (
    <AdminMenu
      label={label}
      heading={label}
      align="left"
      actions={options.map((option) => ({
        label: option.label,
        selected: option.value === value,
        onSelect: () => onChange(option.value),
      }))}
      trigger={({ open, toggle }) => (
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={toggle}
          className="flex h-9 items-center gap-2 rounded-lg border border-black/15 bg-white px-3 text-[13px] transition-colors hover:bg-black/[0.03] aria-expanded:border-[#ff5870] dark:border-white/15 dark:bg-transparent dark:hover:bg-white/[0.05]"
        >
          {Icon && <Icon size={15} strokeWidth={1.8} className="text-black/60 dark:text-white/60" />}
          <span className="text-black/60 dark:text-white/60">{label}:</span>
          <span className="font-medium">{current.label}</span>
          <ChevronDown size={14} className={`text-black/60 transition-transform dark:text-white/60 ${open ? "rotate-180" : ""}`} />
        </button>
      )}
    />
  );
}
