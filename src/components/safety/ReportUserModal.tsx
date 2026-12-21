"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { ChevronDown, Lock, ShieldAlert } from "lucide-react";
import { apiPost, errorMessage } from "@/lib/api-client";
import { REPORT_DETAILS_MAX, REPORT_REASON_LABELS } from "@/lib/reports";
import type { ReportReason } from "@/types";

/** Reports a user to the admin and blocks them. Mount it while open. */
export default function ReportUserModal({
  user,
  matchId,
  onClose,
  onReported,
}: {
  user: { id: string; firstName: string; lastName: string };
  /** The chat it is about, if there is one: the admin sees its last messages. */
  matchId?: string | null;
  onClose: () => void;
  onReported: () => void;
}) {
  const [reason, setReason] = useState<ReportReason | "">("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && !busy && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  async function submit() {
    if (!reason || busy) return;
    setBusy(true);
    const result = await apiPost("/api/reports", {
      userId: user.id,
      matchId: matchId ?? undefined,
      reason,
      details: details.trim() || undefined,
    });
    setBusy(false);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    toast.success(`${`${user.firstName} ${user.lastName}`.trim()} has been reported and blocked`);
    onReported();
  }

  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        className="max-h-full w-full max-w-md overflow-y-auto rounded-2xl border border-[#ff5870]/60 bg-white p-6 text-black shadow-2xl dark:bg-[#111] dark:text-white"
      >
        <div className="flex flex-col items-center text-center">
          <span className="flex size-12 items-center justify-center rounded-full border-2 border-[#ff5870]/50 bg-[#ff5870]/10 text-[#ff5870]">
            <ShieldAlert size={22} />
          </span>
          <h2 id="report-title" className="mt-3 text-lg font-semibold">
            Report &amp; Block {user.firstName}
          </h2>
          <p className="mt-1.5 text-sm text-black/60 dark:text-white/60">
            Your report helps us keep WhyNot safe and respectful for everyone. The user will be blocked immediately.
          </p>
        </div>

        <div className="mt-5">
          <label htmlFor="report-reason" className="mb-2 block text-sm font-medium">
            Reason for reporting
          </label>
          <div className="relative">
            <select
              id="report-reason"
              autoFocus
              value={reason}
              onChange={(event) => setReason(event.target.value as ReportReason)}
              className="h-11 w-full appearance-none rounded-lg border border-black/20 bg-transparent px-3 pr-9 text-sm outline-none focus:border-[#ff6670] dark:border-white/20"
            >
              <option value="" disabled className="bg-white dark:bg-[#111]">
                Select a reason
              </option>
              {Object.entries(REPORT_REASON_LABELS).map(([value, label]) => (
                <option key={value} value={value} className="bg-white dark:bg-[#111]">
                  {label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-black/60 dark:text-white/60" size={16} />
          </div>
        </div>

        <div className="mt-4">
          <label htmlFor="report-details" className="mb-2 block text-sm font-medium">
            Additional Context <span className="font-normal text-black/60 dark:text-white/60">(Optional)</span>
          </label>
          <textarea
            id="report-details"
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            rows={3}
            maxLength={REPORT_DETAILS_MAX}
            placeholder="Provide any additional details that can help us understand the situation..."
            className="block w-full resize-none rounded-lg border border-black/20 bg-transparent px-3 py-2.5 text-sm outline-none placeholder-black/60 focus:border-[#ff6670] dark:border-white/20 dark:placeholder-white/60"
          />
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-lg bg-[#ff5870]/10 px-3 py-2.5 text-xs text-black/70 dark:text-white/70">
          <Lock size={14} className="mt-0.5 shrink-0 text-[#ff5870]" />
          <span>
            Reports are confidential: {user.firstName} won&apos;t be told who reported them. Our team reviews every report
            {matchId ? " and can read this chat to do so." : "."}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="h-11 rounded-md border border-black/20 text-sm font-semibold hover:bg-black/5 disabled:opacity-50 dark:border-white/25 dark:hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={!reason || busy}
            className="h-11 rounded-md bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Sending..." : "Report and block"}
          </button>
        </div>
      </section>
    </div>
  );
}
