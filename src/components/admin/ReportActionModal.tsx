"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { AdminModal, adminButton } from "@/components/admin/controls";
import { Consequences, ReasonField, type Consequence } from "@/components/admin/user-actions";
import { apiPost, errorMessage } from "@/lib/api-client";
import { REPORT_NOTE_MAX, REPORT_NOTE_MIN } from "@/lib/reports";
import type { AdminReportAction } from "@/types";

interface ActionCopy {
  title: (name: string) => string;
  button: string;
  busy: string;
  done: (name: string) => string;
  style: string;
  /** The note is sent to the reported user, so it is required. */
  userSeesNote: boolean;
  consequences: Consequence[];
}

const COPY: Record<AdminReportAction, ActionCopy> = {
  SUSPEND: {
    title: (name) => `Suspend ${name}?`,
    button: "Suspend account",
    busy: "Suspending...",
    done: (name) => `${name} has been suspended`,
    style: adminButton.destructive,
    userSeesNote: true,
    consequences: [
      { tone: "remove", text: "They can't use the app. They see an “account inactive” screen with your reason." },
      { tone: "remove", text: "Their live plans are cancelled and pending join requests are closed." },
      { tone: "info", text: "They get an email, and every open report about them is closed." },
      { tone: "keep", text: "You can reactivate the account from their user page." },
    ],
  },
  WARN: {
    title: (name) => `Warn ${name}?`,
    button: "Send warning",
    busy: "Sending...",
    done: (name) => `${name} has been warned`,
    style: adminButton.primary,
    userSeesNote: true,
    consequences: [
      { tone: "info", text: "They get your message as a notification and by email." },
      { tone: "keep", text: "They can keep using the app. The person who reported them is not named." },
    ],
  },
  REVIEWED: {
    title: () => "Mark as reviewed?",
    button: "Mark reviewed",
    busy: "Saving...",
    done: () => "Report marked as reviewed",
    style: adminButton.primary,
    userSeesNote: false,
    consequences: [{ tone: "keep", text: "The report is closed and kept on record. Nobody is notified." }],
  },
  DISMISS: {
    title: () => "Dismiss this report?",
    button: "Dismiss report",
    busy: "Dismissing...",
    done: () => "Report dismissed",
    style: adminButton.primary,
    userSeesNote: false,
    consequences: [{ tone: "keep", text: "The report is closed because nothing was wrong. Nobody is notified." }],
  },
};

/** Confirms and applies one decision on a report. */
export default function ReportActionModal({
  reportId,
  action,
  name,
  onClose,
  onDone,
}: {
  reportId: string;
  action: AdminReportAction;
  /** The reported user. */
  name: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const copy = COPY[action];
  const length = note.trim().length;
  const error =
    length > REPORT_NOTE_MAX
      ? `Keep it under ${REPORT_NOTE_MAX} characters`
      : copy.userSeesNote && length < REPORT_NOTE_MIN
        ? `Tell them why (at least ${REPORT_NOTE_MIN} characters)`
        : null;

  async function submit() {
    setTried(true);
    if (error) return;
    setBusy(true);
    const result = await apiPost(`/api/admin/reports/${reportId}`, { action, note: note.trim() || undefined });
    setBusy(false);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    toast.success(copy.done(name));
    onDone();
  }

  return (
    <AdminModal
      title={copy.title(name)}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={adminButton.secondary}>
            Cancel
          </button>
          <button type="button" onClick={() => void submit()} disabled={busy} className={copy.style}>
            {busy ? copy.busy : copy.button}
          </button>
        </>
      }
    >
      <Consequences items={copy.consequences} />
      <ReasonField
        id="report-note"
        label={copy.userSeesNote ? "Message" : "Note"}
        value={note}
        onChange={setNote}
        error={tried ? error : null}
        required={copy.userSeesNote}
        hint={copy.userSeesNote ? "shown to the user" : "only you see it"}
        placeholder={copy.userSeesNote ? "e.g. Your messages in chat were insulting to another member." : "e.g. Checked the chat, nothing against the rules."}
      />
    </AdminModal>
  );
}
