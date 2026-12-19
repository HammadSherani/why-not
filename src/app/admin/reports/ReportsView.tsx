"use client";

import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { apiGet, apiPost, errorMessage } from "@/lib/api-client";
import type { AdminReport, ReportReason, ReportStatus } from "@/types";
import AdminUserCell from "../AdminUserCell";

const statuses: { value: ReportStatus; label: string }[] = [
  { value: "OPEN", label: "Open" },
  { value: "ACTIONED", label: "Suspended" },
  { value: "REVIEWED", label: "Reviewed" },
  { value: "DISMISSED", label: "Dismissed" },
];

const reasonLabels: Record<ReportReason, string> = {
  HARASSMENT: "Harassment or bullying",
  INAPPROPRIATE_CONTENT: "Inappropriate messages or photos",
  FAKE_PROFILE: "Fake profile",
  SPAM: "Spam or scam",
  SAFETY_CONCERN: "Safety concern",
  OTHER: "Other",
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

type Action = "DISMISS" | "REVIEWED" | "SUSPEND";

export default function AdminReportsPage() {
  const [status, setStatus] = useState<ReportStatus>("OPEN");
  const [reports, setReports] = useState<AdminReport[] | null>(null);

  const load = useCallback(async (next: ReportStatus) => {
    setReports(null);
    const result = await apiGet<AdminReport[]>(`/api/admin/reports?status=${next}`);
    if (result.success) setReports(result.data);
    else {
      setReports([]);
      toast.error(errorMessage(result));
    }
  }, []);

  useEffect(() => {
    // Fetch-on-change: state is only set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(status);
  }, [status, load]);

  return (
    <>
      <AdminPageHeader title="Reports & Safety" description="Review reports people made from their chats." />
      <div>
        <div className="flex flex-wrap gap-2">
          {statuses.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              onClick={() => setStatus(value)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                status === value
                  ? "bg-[#ff5870] text-white"
                  : "border border-black/15 text-black/60 hover:border-black/30 dark:border-white/15 dark:text-white/60"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
  
        <div className="mt-5 space-y-4">
          {reports === null && <p className="text-sm text-black/50 dark:text-white/50">Loading reports...</p>}
          {reports?.length === 0 && (
            <p className="rounded-xl border border-black/10 bg-white p-6 text-center text-sm text-black/50 dark:border-white/10 dark:bg-[#111] dark:text-white/50">
              No {statuses.find((item) => item.value === status)?.label.toLowerCase()} reports.
            </p>
          )}
          {reports?.map((report) => (
            <ReportCard key={report.id} report={report} onResolved={() => load(status)} />
          ))}
        </div>
      </div>
    </>
  );
}

function ReportCard({ report, onResolved }: { report: AdminReport; onResolved: () => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<Action | null>(null);
  const reportedName = report.reportedUser.firstName;

  async function resolve(action: Action) {
    if (action === "SUSPEND" && !window.confirm(`Suspend ${reportedName}? They'll be signed out and their open plans cancelled.`)) {
      return;
    }
    setBusy(action);
    const result = await apiPost(`/api/admin/reports/${report.id}`, { action, note: note.trim() || undefined });
    setBusy(null);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    toast.success(action === "SUSPEND" ? `${reportedName} has been suspended` : "Report closed");
    onResolved();
  }

  return (
    <article className="rounded-xl border border-black/10 bg-white p-5 dark:border-white/10 dark:bg-[#111]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[#ff5870]">{reasonLabels[report.reason]}</p>
          <p className="mt-0.5 text-xs text-black/50 dark:text-white/50">
            {formatDate(report.createdAt)}
            {report.plan && ` · Chat about "${report.plan.title}"`}
            {report.reportsAgainstUser > 1 && ` · ${report.reportsAgainstUser} reports against this user`}
          </p>
        </div>
        {report.reviewedAt && (
          <p className="text-xs text-black/50 dark:text-white/50">Handled {formatDate(report.reviewedAt)}</p>
        )}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <AdminUserCell user={report.reportedUser} label="Reported" />
        <AdminUserCell user={report.reporter} label="Reported by" />
      </div>

      {report.details && (
        <p className="mt-4 rounded-lg bg-black/[0.03] p-3 text-sm text-black/70 dark:bg-white/5 dark:text-white/75">
          “{report.details}”
        </p>
      )}

      {report.messages.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer text-xs font-semibold text-black/60 dark:text-white/60">
            Last {report.messages.length} messages in this chat
          </summary>
          <div className="mt-2 max-h-64 space-y-1.5 overflow-y-auto rounded-lg border border-black/10 p-3 text-xs dark:border-white/10">
            {report.messages.map((message) => {
              const fromReported = message.senderId === report.reportedUser.id;
              return (
                <p key={message.id}>
                  <span className={`font-semibold ${fromReported ? "text-[#ff5870]" : "text-black/70 dark:text-white/70"}`}>
                    {fromReported ? report.reportedUser.firstName : report.reporter.firstName}:
                  </span>{" "}
                  {message.kind === "PLAN" ? "📍 shared a plan" : message.text}
                  <span className="ml-2 text-black/30 dark:text-white/30">{formatDate(message.createdAt)}</span>
                </p>
              );
            })}
          </div>
        </details>
      )}

      {report.resolutionNote && (
        <p className="mt-4 text-xs text-black/60 dark:text-white/60">Admin note: {report.resolutionNote}</p>
      )}

      {report.status === "OPEN" && (
        <div className="mt-4 border-t border-black/10 pt-4 dark:border-white/10">
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={2}
            maxLength={500}
            placeholder="Note (optional): what you decided and why"
            className="w-full resize-none rounded-lg border border-black/15 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#ff6670] dark:border-white/15"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => resolve("SUSPEND")}
              disabled={busy !== null || !!report.reportedUser.suspendedAt || report.reportedUser.role === "ADMIN"}
              className="rounded-md bg-gradient-to-r from-[#ff5870] to-[#ff7651] px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              Suspend {reportedName}
            </button>
            <button
              type="button"
              onClick={() => resolve("REVIEWED")}
              disabled={busy !== null}
              className="rounded-md border border-black/20 px-4 py-2 text-sm font-semibold hover:bg-black/5 disabled:opacity-50 dark:border-white/25 dark:hover:bg-white/10"
            >
              Mark reviewed
            </button>
            <button
              type="button"
              onClick={() => resolve("DISMISS")}
              disabled={busy !== null}
              className="rounded-md px-4 py-2 text-sm font-semibold text-black/60 hover:bg-black/5 disabled:opacity-50 dark:text-white/60 dark:hover:bg-white/10"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
