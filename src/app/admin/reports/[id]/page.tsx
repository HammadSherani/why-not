"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ChevronRight, MessageSquare, TriangleAlert, UserX } from "lucide-react";
import ChatTranscript from "@/components/admin/ChatTranscript";
import ReportActionModal from "@/components/admin/ReportActionModal";
import { BackLink, DetailError, DetailSkeleton, PersonCard } from "@/components/admin/DetailParts";
import { adminButton } from "@/components/admin/controls";
import { AdminCard, StatusPill, formatDateTime } from "@/components/admin/ui";
import { apiGet, errorMessage } from "@/lib/api-client";
import { REPORT_REASON_LABELS, REPORT_STATUS } from "@/lib/reports";
import type { AdminReportAction, AdminReportDetail } from "@/types";

export default function AdminReportPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [report, setReport] = useState<AdminReportDetail | null>(null);
  const [error, setError] = useState<{ title: string; description: string; retry: boolean } | null>(null);
  const [action, setAction] = useState<AdminReportAction | null>(null);

  const load = useCallback(async () => {
    const result = await apiGet<AdminReportDetail>(`/api/admin/reports/${id}`);
    if (result.success) {
      setReport(result.data);
      setError(null);
    } else if (result.code === "REPORT_NOT_FOUND") {
      setError({ title: "Report not found", description: "It may have been removed.", retry: false });
    } else setError({ title: "Could not load this report", description: errorMessage(result), retry: true });
  }, [id]);

  useEffect(() => {
    // Fetch-on-mount: state is only set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const back = <BackLink href="/admin/reports">Back to Reports</BackLink>;
  if (!report) {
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

  const { reportedUser, reporter, chat, otherReports } = report;
  const canPunish = !reportedUser.suspendedAt && !reportedUser.deletedAt && reportedUser.role === "USER";
  const userSawNote = report.status === "WARNED" || report.status === "ACTIONED";

  return (
    <>
      {back}
      <AdminCard className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold">{REPORT_REASON_LABELS[report.reason]}</h1>
          <StatusPill tone={REPORT_STATUS[report.status].tone}>{REPORT_STATUS[report.status].label}</StatusPill>
        </div>
        <p className="mt-1 text-[13px] text-black/60 dark:text-white/60">
          {reporter.name} reported {reportedUser.name} · {formatDateTime(report.createdAt)}
        </p>
        <p className="mt-4 whitespace-pre-line rounded-xl bg-black/[0.03] p-3.5 text-[13px] [overflow-wrap:anywhere] dark:bg-white/[0.04]">
          {report.details || <span className="text-black/60 dark:text-white/60">No extra details were given.</span>}
        </p>

        {report.status === "OPEN" ? (
          <div className="mt-5 border-t border-black/[0.06] pt-5 dark:border-white/10">
            {!canPunish && (
              <p className="mb-3 text-[13px] text-black/60 dark:text-white/60">
                {reportedUser.deletedAt
                  ? "This account is already deleted."
                  : reportedUser.suspendedAt
                    ? "This account is already suspended."
                    : "This account can't be warned or suspended."}{" "}
                You can close the report.
              </p>
            )}
            <div className="flex flex-wrap gap-2.5">
              {canPunish && (
                <>
                  <button type="button" onClick={() => setAction("SUSPEND")} className={adminButton.destructive}>
                    <UserX size={15} /> Suspend user
                  </button>
                  <button type="button" onClick={() => setAction("WARN")} className={adminButton.danger}>
                    <TriangleAlert size={15} /> Warn user
                  </button>
                </>
              )}
              <button type="button" onClick={() => setAction("REVIEWED")} className={adminButton.secondary}>
                Mark reviewed
              </button>
              <button type="button" onClick={() => setAction("DISMISS")} className={adminButton.secondary}>
                Dismiss
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 border-t border-black/[0.06] pt-4 text-[13px] dark:border-white/10">
            <p className="font-medium">
              {REPORT_STATUS[report.status].label}
              {report.reviewedAt && <span className="font-normal text-black/60 dark:text-white/60"> · {formatDateTime(report.reviewedAt)}</span>}
            </p>
            {report.resolutionNote && (
              <p className="mt-1 text-black/65 [overflow-wrap:anywhere] dark:text-white/65">
                {userSawNote ? "Message to the user: " : "Note: "}
                {report.resolutionNote}
              </p>
            )}
          </div>
        )}
      </AdminCard>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <AdminCard className="min-w-0 self-start overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] px-5 py-4 dark:border-white/10">
            <div className="min-w-0">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <MessageSquare size={16} className="text-[#ff5870]" /> Their chat
              </h2>
              {chat?.plan && (
                <p className="mt-0.5 truncate text-xs text-black/60 dark:text-white/60">
                  About{" "}
                  <Link href={`/admin/plans/${chat.plan.id}`} className="hover:text-[#ff5870]">
                    {chat.plan.title}
                  </Link>
                </p>
              )}
            </div>
            {chat?.hasOlder && (
              <Link href={`/admin/chats/${chat.matchId}`} className={adminButton.secondary}>
                Open full chat
              </Link>
            )}
          </div>
          {/* Reversed column: opens scrolled to the latest message. */}
          <div className="thin-scrollbar flex max-h-[560px] flex-col-reverse overflow-y-auto p-5">
            {chat?.messages.length ? (
              <ChatTranscript messages={chat.messages} left={reportedUser} right={reporter} highlight={[reportedUser.id]} />
            ) : (
              <p className="py-10 text-center text-[13px] text-black/60 dark:text-white/60">
                {chat ? "They matched but never wrote to each other." : "This report was made from a profile, not from a chat."}
              </p>
            )}
          </div>
        </AdminCard>

        <div className="min-w-0 space-y-5">
          <PersonCard label="Reported user" person={reportedUser}>
            <p className="mt-3 text-xs text-black/60 dark:text-white/60">
              {otherReports.total === 0
                ? "No other reports about this person."
                : `${otherReports.total} other report${otherReports.total === 1 ? "" : "s"} about this person:`}
            </p>
            {otherReports.items.length > 0 && (
              <ul className="mt-2 space-y-1">
                {otherReports.items.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/admin/reports/${item.id}`}
                      className="flex items-center gap-2 rounded-lg bg-black/[0.03] px-3 py-2 text-xs hover:text-[#ff5870] dark:bg-white/[0.04]"
                    >
                      <span className="min-w-0 flex-1 truncate">{REPORT_REASON_LABELS[item.reason]}</span>
                      <span className="shrink-0 text-black/60 dark:text-white/60">{REPORT_STATUS[item.status].label}</span>
                      <ChevronRight size={13} className="shrink-0 text-black/30 dark:text-white/30" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </PersonCard>
          <PersonCard label="Reported by" person={reporter}>
            <p className="mt-3 text-xs text-black/60 dark:text-white/60">
              Has filed {reporter.reportsFiled} report{reporter.reportsFiled === 1 ? "" : "s"} in total.
            </p>
          </PersonCard>
        </div>
      </div>

      {action && (
        <ReportActionModal
          reportId={report.id}
          action={action}
          name={reportedUser.name}
          onClose={() => setAction(null)}
          onDone={() => {
            setAction(null);
            void load();
            router.refresh(); // the sidebar's open reports count
          }}
        />
      )}
    </>
  );
}
