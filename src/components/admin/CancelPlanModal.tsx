"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { AdminModal, adminButton } from "@/components/admin/controls";
import { ReasonField } from "@/components/admin/user-actions";
import { apiPost, errorMessage } from "@/lib/api-client";

const REASON_MIN = 3;
const REASON_MAX = 300;

/** Asks for a reason and cancels a live plan. */
export default function CancelPlanModal({
  plan,
  onClose,
  onDone,
}: {
  plan: { id: string; title: string };
  onClose: () => void;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const length = reason.trim().length;
  const error =
    length < REASON_MIN
      ? `Give a short reason (at least ${REASON_MIN} characters)`
      : length > REASON_MAX
        ? `Keep it under ${REASON_MAX} characters`
        : null;

  async function submit() {
    setTried(true);
    if (error) return;
    setBusy(true);
    const result = await apiPost(`/api/admin/plans/${plan.id}/cancel`, { reason: reason.trim() });
    setBusy(false);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    toast.success("Plan cancelled and organizer notified");
    onDone();
  }

  return (
    <AdminModal
      title={`Cancel "${plan.title}"?`}
      description="This closes the plan and notifies the organizer and everyone waiting to join."
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={adminButton.secondary}>
            Keep plan
          </button>
          <button type="button" onClick={() => void submit()} disabled={busy} className={adminButton.destructive}>
            {busy ? "Cancelling..." : "Cancel plan"}
          </button>
        </>
      }
    >
      <p className="text-[13px] text-black/70 dark:text-white/70">
        Pending join requests will be declined, the plan&apos;s photos are deleted, and it disappears from Discover. This can&apos;t be undone.
      </p>
      <ReasonField
        id="cancel-plan-reason"
        value={reason}
        onChange={setReason}
        error={tried ? error : null}
        required
        hint="shown to the organizer"
        placeholder="e.g. The venue address is fake"
      />
    </AdminModal>
  );
}
