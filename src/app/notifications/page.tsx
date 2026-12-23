"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Loader2 } from "lucide-react";
import Header from "@/components/layout/Header";
import { timeAgo } from "@/components/layout/HeaderActions";
import NotificationIcon from "@/components/notifications/NotificationIcon";
import { apiGet, apiPost, errorMessage } from "@/lib/api-client";
import type { NotificationItem, NotificationPage } from "@/types";

/** Every notification, newest first, 30 at a time. Open to all signed-in users (also while KYC is pending). */
export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const loadPage = useCallback(async (before?: string) => {
    const result = await apiGet<NotificationPage>(
      `/api/me/notifications/list${before ? `?before=${encodeURIComponent(before)}` : ""}`
    );
    if (!result.success) {
      toast.error(errorMessage(result));
      return null;
    }
    return result.data;
  }, []);

  useEffect(() => {
    void loadPage().then((page) => {
      setItems(page?.items ?? []);
      setHasMore(page?.hasMore ?? false);
    });
  }, [loadPage]);

  async function loadMore() {
    if (!items?.length) return;
    setIsLoadingMore(true);
    const page = await loadPage(items[items.length - 1].createdAt);
    setIsLoadingMore(false);
    if (!page) return;
    setItems([...items, ...page.items]);
    setHasMore(page.hasMore);
  }

  function markRead(id?: string) {
    const now = new Date().toISOString();
    setItems((current) => current?.map((item) => (!item.readAt && (!id || item.id === id) ? { ...item, readAt: now } : item)) ?? null);
    void apiPost("/api/me/notifications", id ? { id } : {});
  }

  const unread = items?.filter((item) => !item.readAt).length ?? 0;

  return (
    <div className="min-h-screen bg-white text-black dark:bg-black dark:text-white">
      <Header />
      <main className="mx-auto w-full max-w-2xl px-4 pb-16 pt-6 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold">Notifications</h1>
            <p className="mt-1 text-sm text-black/60 dark:text-white/60">Join requests, matches and account updates.</p>
          </div>
          {unread > 0 && (
            <button type="button" onClick={() => markRead()} className="shrink-0 text-sm font-medium text-[#ff5870] hover:underline">
              Mark all as read
            </button>
          )}
        </div>

        <div className="mt-6 overflow-hidden rounded-2xl border border-black/10 dark:border-white/10">
          {items === null ? (
            Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="flex gap-3 border-b border-black/5 p-4 last:border-0 dark:border-white/5">
                <span className="size-10 animate-pulse rounded-full bg-black/[0.06] dark:bg-white/10" />
                <span className="flex-1 space-y-2">
                  <span className="block h-3.5 w-1/3 animate-pulse rounded bg-black/[0.06] dark:bg-white/10" />
                  <span className="block h-3 w-2/3 animate-pulse rounded bg-black/[0.06] dark:bg-white/10" />
                </span>
              </div>
            ))
          ) : items.length === 0 ? (
            <p className="px-6 py-14 text-center text-sm text-black/60 dark:text-white/60">
              Nothing here yet. We&apos;ll let you know when something happens.
            </p>
          ) : (
            items.map((item) => (
              <Link
                key={item.id}
                href={item.link ?? "#"}
                onClick={() => {
                  if (!item.readAt) markRead(item.id);
                }}
                className={`flex gap-3 border-b border-black/5 p-4 last:border-0 hover:bg-black/[0.03] dark:border-white/5 dark:hover:bg-white/5 ${
                  item.readAt ? "" : "bg-[#ff5870]/[0.05]"
                }`}
              >
                <NotificationIcon type={item.type} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-3">
                    <span className="truncate text-sm font-semibold">{item.title}</span>
                    <span className="shrink-0 text-xs text-black/60 dark:text-white/60" title={new Date(item.createdAt).toLocaleString()}>
                      {timeAgo(item.createdAt)}
                    </span>
                  </span>
                  <span className="mt-0.5 block break-words text-sm text-black/65 dark:text-white/65">{item.body}</span>
                </span>
                {!item.readAt && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-[#ff5870]" aria-label="Unread" />}
              </Link>
            ))
          )}
        </div>

        {hasMore && (
          <button
            type="button"
            onClick={() => void loadMore()}
            disabled={isLoadingMore}
            className="mx-auto mt-5 flex items-center gap-2 rounded-full border border-black/15 px-5 py-2 text-sm font-medium hover:bg-black/5 disabled:opacity-50 dark:border-white/20 dark:hover:bg-white/10"
          >
            {isLoadingMore && <Loader2 size={14} className="animate-spin" />}
            {isLoadingMore ? "Loading" : "Load more"}
          </button>
        )}
      </main>
    </div>
  );
}
