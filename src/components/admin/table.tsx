"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { RotateCcw, TriangleAlert, type LucideIcon } from "lucide-react";
import { AdminEmpty, AdminPagination, adminButton } from "@/components/admin/controls";
import { AdminCard, Avatar } from "@/components/admin/ui";

/** Building blocks of the admin list pages: summary tiles on top, then one card with tabs, filters and a table. */

export const tileTones = {
  coral: "bg-[#ff5870]/10 text-[#ff5870]",
  green: "bg-[#22a559]/10 text-[#15803d] dark:text-[#4ade80]",
  blue: "bg-[#2f6fed]/10 text-[#1d5fd6] dark:text-[#8db4ff]",
  purple: "bg-[#6a4cf0]/10 text-[#6a4cf0] dark:text-[#b3a8ff]",
  gray: "bg-black/[0.06] text-black/60 dark:bg-white/10 dark:text-white/60",
};

export interface SummaryTile {
  label: string;
  icon: LucideIcon;
  tone: keyof typeof tileTones;
  /** Undefined while loading. */
  value: number | undefined;
}

export function SummaryTiles({ tiles }: { tiles: SummaryTile[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map(({ label, icon: Icon, tone, value }) => (
        <div
          key={label}
          className="flex items-center gap-3 rounded-2xl border border-black/[0.07] bg-white p-4 dark:border-white/10 dark:bg-[#141414]"
        >
          <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tileTones[tone]}`}>
            <Icon size={19} strokeWidth={1.9} />
          </span>
          <span className="min-w-0">
            <span className="block text-xl font-semibold tabular-nums leading-tight">
              {value?.toLocaleString("en-US") ?? (
                <span className="inline-block h-5 w-8 animate-pulse rounded bg-black/[0.06] dark:bg-white/10" />
              )}
            </span>
            <span className="line-clamp-2 block text-xs leading-snug text-black/60 dark:text-white/60" title={label}>
              {label}
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}

/** Search box on the left, filter dropdowns and Reset on the right. */
export function ListToolbar({ search, children, onReset }: { search: ReactNode; children?: ReactNode; onReset?: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2.5 px-4 py-3.5 sm:px-5">
      <div className="min-w-[240px] flex-1">{search}</div>
      <div className="flex flex-wrap items-center gap-2.5">
        {children}
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-[#ff5870] hover:bg-[#ff5870]/10"
          >
            <RotateCcw size={14} /> Reset
          </button>
        )}
      </div>
    </div>
  );
}

const edge = "first:pl-4 last:pr-4 sm:first:pl-5 sm:last:pr-5";
export const cell = `px-3 py-3 ${edge}`;
export const tableRow =
  "border-b border-black/[0.05] transition-colors last:border-0 hover:bg-black/[0.02] dark:border-white/[0.06] dark:hover:bg-white/[0.03]";

/** Avatar, name and optional second line; a link only when the account still has an admin page. */
export function PersonCell({ person, detail }: { person: { name: string; avatarUrl: string | null; href: string | null }; detail?: string }) {
  const content = (
    <>
      <Avatar name={person.name} url={person.avatarUrl} size={32} />
      <span className="min-w-0 max-w-[200px]">
        <span className="block truncate font-medium">{person.name}</span>
        {detail && <span className="block truncate text-xs text-black/60 dark:text-white/60">{detail}</span>}
      </span>
    </>
  );
  return person.href ? (
    <Link href={person.href} className="inline-flex items-center gap-2.5 hover:text-[#ff5870]">
      {content}
    </Link>
  ) : (
    <span className="inline-flex items-center gap-2.5">{content}</span>
  );
}

export interface Column {
  label: string;
  className?: string;
}

interface ListState {
  data: { total: number; page: number; pageSize: number } | null;
  error: string | null;
  isLoading: boolean;
  isFiltered: boolean;
  reload: () => Promise<void>;
  setPage: (page: number) => void;
  reset: () => void;
}

/** The table with its loading, error, empty and paging states. `children` are the rows. */
export function ListTable({
  list,
  columns,
  minWidth,
  empty,
  children,
}: {
  list: ListState;
  columns: Column[];
  minWidth: string;
  empty: { icon: LucideIcon; title: string; description: string; filteredTitle: string };
  children: ReactNode;
}) {
  const { data, error, isLoading, isFiltered } = list;
  if (error) {
    return (
      <div className="border-t border-black/[0.06] dark:border-white/10" role="alert">
        <AdminEmpty
          icon={<TriangleAlert size={22} />}
          title="Could not load this list"
          description={error}
          action={
            <button type="button" onClick={() => void list.reload()} disabled={isLoading} className={adminButton.secondary}>
              {isLoading ? "Trying again..." : "Try again"}
            </button>
          }
        />
      </div>
    );
  }
  if (!data) return <ListSkeleton />;
  if (data.total === 0) {
    const Icon = empty.icon;
    return (
      <div className="border-t border-black/[0.06] dark:border-white/10">
        <AdminEmpty
          icon={<Icon size={22} />}
          title={isFiltered ? empty.filteredTitle : empty.title}
          description={isFiltered ? "Try a different search, filter or tab." : empty.description}
          action={
            isFiltered && (
              <button type="button" onClick={list.reset} className={adminButton.secondary}>
                Clear filters
              </button>
            )
          }
        />
      </div>
    );
  }
  return (
    <>
      <div className={`thin-scrollbar overflow-x-auto transition-opacity ${isLoading ? "opacity-60" : ""}`} aria-busy={isLoading}>
        <table className={`w-full text-left text-[13px] ${minWidth}`}>
          <thead>
            <tr className="border-y border-black/[0.06] bg-black/[0.02] text-[11px] uppercase tracking-wide text-black/60 dark:border-white/10 dark:bg-white/[0.02] dark:text-white/60">
              {columns.map((column) => (
                <th key={column.label} scope="col" className={`whitespace-nowrap px-3 py-2.5 font-semibold ${edge} ${column.className ?? ""}`}>
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
      <div className="border-t border-black/[0.06] px-4 pb-4 dark:border-white/10 sm:px-5">
        <AdminPagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={list.setPage} />
      </div>
    </>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-3 border-t border-black/[0.06] px-4 py-5 dark:border-white/10 sm:px-5">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="flex items-center gap-3">
          <span className="size-9 animate-pulse rounded-full bg-black/[0.06] dark:bg-white/10" />
          <span className="h-3.5 flex-1 animate-pulse rounded bg-black/[0.06] dark:bg-white/10" />
          <span className="h-3.5 w-20 animate-pulse rounded bg-black/[0.06] dark:bg-white/10" />
        </div>
      ))}
    </div>
  );
}

/** What the page shows for a moment before the URL filters are known. */
export function ListPageFallback() {
  return (
    <AdminCard className="overflow-hidden">
      <ListSkeleton />
    </AdminCard>
  );
}
