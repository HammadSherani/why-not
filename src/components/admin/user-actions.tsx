"use client";

import { useState, type ReactNode } from "react";
import toast from "react-hot-toast";
import { CheckCircle2, MinusCircle, XCircle } from "lucide-react";
import { AdminModal, adminButton } from "@/components/admin/controls";
import { apiDelete, apiPost, apiRequest, errorMessage } from "@/lib/api-client";

/** Deactivate, reactivate and delete dialogs, shared by the users list and the user page. */

interface TargetUser {
  id: string;
  firstName: string;
  lastName: string;
}

const REASON_MIN = 3;
const REASON_MAX = 500;

const fullName = (user: TargetUser) => `${user.firstName} ${user.lastName}`.trim();

export interface Consequence {
  tone: "remove" | "keep" | "info";
  text: ReactNode;
}

/** "What happens" list: each line with a tone icon. */
export function Consequences({ items }: { items: Consequence[] }) {
  const icon = {
    remove: <XCircle size={15} className="mt-px shrink-0 text-[#e5364f]" />,
    keep: <MinusCircle size={15} className="mt-px shrink-0 text-black/60 dark:text-white/60" />,
    info: <CheckCircle2 size={15} className="mt-px shrink-0 text-[#15803d] dark:text-[#4ade80]" />,
  };
  return (
    <ul className="space-y-2 rounded-xl bg-black/[0.03] p-3.5 text-[13px] text-black/70 dark:bg-white/[0.04] dark:text-white/70">
      {items.map((item, index) => (
        <li key={index} className="flex gap-2.5">
          {icon[item.tone]}
          <span>{item.text}</span>
        </li>
      ))}
    </ul>
  );
}

export function ReasonField({
  id,
  label = "Reason",
  value,
  onChange,
  error,
  required,
  hint,
  placeholder = "e.g. Repeated harassment reports",
}: {
  id: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  error: string | null;
  required: boolean;
  hint: string;
  placeholder?: string;
}) {
  return (
    <div className="mt-4">
      <label className="block text-[13px] font-medium" htmlFor={id}>
        {label} <span className="font-normal text-black/60 dark:text-white/60">({required ? "required" : "optional"} · {hint})</span>
      </label>
      <textarea
        id={id}
        rows={3}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={REASON_MAX + 50}
        placeholder={placeholder}
        aria-invalid={!!error}
        className={`mt-1.5 w-full resize-none rounded-lg border bg-transparent px-3 py-2 text-[13px] outline-none focus:border-[#ff5870] ${
          error ? "border-[#ff5870]" : "border-black/15 dark:border-white/15"
        }`}
      />
      <div className="mt-1 flex justify-between text-[11px]">
        <span className="text-[#e5364f]">{error}</span>
        <span className="text-black/60 dark:text-white/60">
          {value.trim().length} / {REASON_MAX}
        </span>
      </div>
    </div>
  );
}

/** Make the account inactive: blocked from the app, plans hidden until reactivated. */
export function DeactivateModal({ user, onClose, onDone }: { user: TargetUser; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const trimmed = reason.trim();
  const error =
    trimmed.length < REASON_MIN ? "Give a short reason (at least 3 characters)" : trimmed.length > REASON_MAX ? `Keep it under ${REASON_MAX} characters` : null;

  async function submit() {
    setTried(true);
    if (error) return;
    setBusy(true);
    const result = await apiPost(`/api/admin/users/${user.id}/suspension`, { reason: trimmed });
    setBusy(false);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    toast.success(`${user.firstName}'s account is now inactive`);
    onDone();
  }

  return (
    <AdminModal
      title={`Deactivate ${fullName(user)}?`}
      description="You can reactivate the account at any time."
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={adminButton.secondary}>
            Cancel
          </button>
          <button type="button" onClick={() => void submit()} disabled={busy} className={adminButton.destructive}>
            {busy ? "Deactivating..." : "Deactivate account"}
          </button>
        </>
      }
    >
      <Consequences
        items={[
          { tone: "remove", text: "They can't use the app. They see an “account inactive” screen with your reason." },
          { tone: "remove", text: "Their live plans are hidden from Discover and pending join requests are closed." },
          { tone: "info", text: "They get an email telling them the account was deactivated." },
          { tone: "keep", text: "Profile, photos and chats are kept. Reactivating brings their upcoming plans back." },
        ]}
      />
      <ReasonField
        id="deactivate-reason"
        value={reason}
        onChange={setReason}
        error={tried ? error : null}
        required
        hint="shown to the user"
      />
    </AdminModal>
  );
}

/** Undo a deactivation. */
export function ReactivateModal({ user, onClose, onDone }: { user: TargetUser; onClose: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    const result = await apiDelete(`/api/admin/users/${user.id}/suspension`);
    setBusy(false);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    toast.success(`${user.firstName}'s account is active again`);
    onDone();
  }

  return (
    <AdminModal
      title={`Reactivate ${fullName(user)}?`}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={adminButton.secondary}>
            Cancel
          </button>
          <button type="button" onClick={() => void submit()} disabled={busy} className={adminButton.primary}>
            {busy ? "Reactivating..." : "Reactivate account"}
          </button>
        </>
      }
    >
      <Consequences
        items={[
          { tone: "info", text: "They can sign in and use the app again." },
          { tone: "info", text: "Their upcoming plans go live again. Plans whose date has passed stay closed." },
          { tone: "info", text: "They get an email saying the account is active again." },
        ]}
      />
    </AdminModal>
  );
}

/** Soft-delete the account: moves it to Trash where it can be restored or deleted permanently. */
export function DeleteUserModal({ user, onClose, onDone }: { user: TargetUser; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const tooLong = reason.trim().length > REASON_MAX;

  async function submit() {
    if (!confirmed || tooLong) return;
    setBusy(true);
    const result = await apiRequest("DELETE", `/api/admin/users/${user.id}`, { reason: reason.trim() || undefined });
    setBusy(false);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    toast.success(`${user.firstName}'s account was moved to Trash`);
    onDone();
  }

  return (
    <AdminModal
      title={`Move ${fullName(user)} to Trash?`}
      description="You can restore this account or delete it permanently from Trash."
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={adminButton.secondary}>
            Cancel
          </button>
          <button type="button" onClick={() => void submit()} disabled={busy || !confirmed || tooLong} className={adminButton.destructive}>
            {busy ? "Moving..." : "Move to Trash"}
          </button>
        </>
      }
    >
      <p className="mb-2.5 text-[13px] font-medium">What happens:</p>
      <Consequences
        items={[
          { tone: "remove", text: "They are signed out everywhere and cannot log in." },
          { tone: "remove", text: "Their open plans are cancelled and pending join requests are closed." },
          { tone: "keep", text: "Profile, photos, KYC history and past plans stay in Trash until restored or purged." },
          { tone: "info", text: "They get an email that their account was deleted." },
        ]}
      />
      <ReasonField
        id="delete-reason"
        value={reason}
        onChange={setReason}
        error={tooLong ? `Keep it under ${REASON_MAX} characters` : null}
        required={false}
        hint="included in the email and Trash log"
      />
      <label className="mt-1 flex cursor-pointer items-start gap-2.5 text-[13px]">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(event) => setConfirmed(event.target.checked)}
          className="mt-0.5 size-4 accent-[#e5364f]"
        />
        I want to move {user.firstName}&apos;s account to Trash.
      </label>
    </AdminModal>
  );
}
