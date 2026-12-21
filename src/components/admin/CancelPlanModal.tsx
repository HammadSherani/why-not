"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { AdminModal, adminButton } from "@/components/admin/controls";
import { apiPost, errorMessage } from "@/lib/api-client";

/** Confirms and cancels a live plan. */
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

  async function submit() {
    setBusy(true);
    const result = await apiPost(`/api/admin/plans/${plan.id}/cancel`);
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
      description="This closes the plan and notifies the organizer."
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
    </AdminModal>
  );
}
