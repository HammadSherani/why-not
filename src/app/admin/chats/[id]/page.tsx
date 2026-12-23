"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { ChevronRight, Loader2, Lock } from "lucide-react";
import ChatTranscript from "@/components/admin/ChatTranscript";
import { BackLink, DetailError, DetailSkeleton, PersonCard } from "@/components/admin/DetailParts";
import { adminButton } from "@/components/admin/controls";
import { AdminCard, StatusPill, formatDateTime } from "@/components/admin/ui";
import { apiGet, errorMessage } from "@/lib/api-client";
import { REPORT_REASON_LABELS, REPORT_STATUS } from "@/lib/reports";
import type { AdminChatDetail } from "@/types";

export default function AdminChatPage() {
  const { id } = useParams<{ id: string }>();
  const [chat, setChat] = useState<AdminChatDetail | null>(null);
  const [error, setError] = useState<{ title: string; description: string; retry: boolean } | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);

  const load = useCallback(async () => {
    const result = await apiGet<AdminChatDetail>(`/api/admin/chats/${id}`);
    if (result.success) {
      setChat(result.data);
      setError(null);
    } else if (result.code === "CHAT_NOT_FOUND") {
      setError({ title: "Chat not available", description: "Only chats attached to a report can be opened.", retry: false });
    } else setError({ title: "Could not load this chat", description: errorMessage(result), retry: true });
  }, [id]);

  useEffect(() => {
    // Fetch-on-mount: state is only set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function loadOlder() {
    if (!chat?.messages.length) return;
    setLoadingOlder(true);
    const before = encodeURIComponent(chat.messages[0].createdAt);
    const result = await apiGet<AdminChatDetail>(`/api/admin/chats/${id}?before=${before}`);
    setLoadingOlder(false);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    setChat({ ...chat, hasOlder: result.data.hasOlder, messages: [...result.data.messages, ...chat.messages] });
  }

  const back = <BackLink href="/admin/chats">Back to Chats</BackLink>;
  if (!chat) {
    return (
      <>
        {back}
        {error ? (
          <DetailError title={error.title} description={error.description} onRetry={error.retry ? () => void load() : undefined} />
        ) : (
          <DetailSkeleton />
        )}
      </>
    );
  }

  return (
    <>
      {back}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <AdminCard className="min-w-0 self-start overflow-hidden">
          <div className="border-b border-black/[0.06] px-5 py-4 dark:border-white/10">
            <h1 className="truncate text-base font-semibold">
              {chat.organizer.name} &amp; {chat.participant.name}
            </h1>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-black/60 dark:text-white/60">
              {chat.plan ? (
                <Link href={`/admin/plans/${chat.plan.id}`} className="hover:text-[#ff5870]">
                  {chat.plan.title}
                </Link>
              ) : (
                "Deleted plan"
              )}
              <span>· Matched {formatDateTime(chat.createdAt)} ·</span>
              <span className="inline-flex items-center gap-1">
                <Lock size={11} /> Read-only
              </span>
            </p>
          </div>
          <div className="p-5">
            {chat.hasOlder && (
              <div className="mb-5 text-center">
                <button type="button" onClick={() => void loadOlder()} disabled={loadingOlder} className={adminButton.secondary}>
                  {loadingOlder && <Loader2 size={14} className="animate-spin" />}
                  {loadingOlder ? "Loading" : "Load older messages"}
                </button>
              </div>
            )}
            {chat.messages.length ? (
              <ChatTranscript
                messages={chat.messages}
                left={chat.organizer}
                right={chat.participant}
                highlight={chat.reports.map((report) => report.reportedUserId)}
              />
            ) : (
              <p className="py-10 text-center text-[13px] text-black/60 dark:text-white/60">They never wrote to each other.</p>
            )}
          </div>
        </AdminCard>

        <div className="min-w-0 space-y-5">
          <AdminCard className="p-5">
            <h2 className="text-sm font-semibold">Reports about this chat</h2>
            <ul className="mt-3 space-y-2">
              {chat.reports.map((report) => (
                <li key={report.id}>
                  <Link
                    href={`/admin/reports/${report.id}`}
                    className="flex items-center gap-2 rounded-xl bg-black/[0.03] px-3 py-2.5 text-[13px] hover:text-[#ff5870] dark:bg-white/[0.04]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{REPORT_REASON_LABELS[report.reason]}</span>
                      <span className="block truncate text-xs text-black/60 dark:text-white/60">{formatDateTime(report.createdAt)}</span>
                    </span>
                    <StatusPill tone={REPORT_STATUS[report.status].tone}>{REPORT_STATUS[report.status].label}</StatusPill>
                    <ChevronRight size={14} className="shrink-0 text-black/30 dark:text-white/30" />
                  </Link>
                </li>
              ))}
            </ul>
          </AdminCard>
          <PersonCard label="Host" person={chat.organizer} />
          <PersonCard label="Guest" person={chat.participant} />
        </div>
      </div>
    </>
  );
}
