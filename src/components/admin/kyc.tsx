"use client";

import Image from "next/image";
import { useState } from "react";
import toast from "react-hot-toast";
import { AdminModal, adminButton } from "@/components/admin/controls";
import { apiPost, errorMessage } from "@/lib/api-client";
import { KYC_NOTE_MAX, KYC_REJECT_REASONS, type KycRejectReason } from "@/lib/kyc";
import type { Photo } from "@/types";

/** KYC review pieces used on the admin user page: photo tiles and the reject dialog. */

export function PhotoTile({
  photo,
  label,
  highlight = false,
  small = false,
  privateImage = false,
}: {
  photo: Photo | null;
  label: string;
  highlight?: boolean;
  small?: boolean;
  /** Selfies are private: shown straight from Cloudinary's signed URL, never through the shared image cache. */
  privateImage?: boolean;
}) {
  return (
    <figure className="shrink-0">
      <div
        className={`relative overflow-hidden rounded-xl bg-black/[0.04] dark:bg-white/5 ${small ? "h-24 w-[72px]" : "h-48 w-36"} ${
          highlight ? "ring-2 ring-[#ff5870] ring-offset-2 ring-offset-white dark:ring-offset-[#121212]" : ""
        }`}
      >
        {photo ? (
          privateImage ? (
            <Image src={photo.url} alt={label || "Selfie"} fill unoptimized className="object-cover" />
          ) : (
            <Image src={photo.url} alt={label} fill sizes="144px" className="object-cover" />
          )
        ) : (
          <span className="flex size-full items-center justify-center text-xs text-black/60 dark:text-white/60">No photo</span>
        )}
      </div>
      {label && (
        <figcaption className={`mt-1.5 text-center text-xs ${highlight ? "font-semibold text-[#ff5870]" : "text-black/60 dark:text-white/60"}`}>
          {label}
        </figcaption>
      )}
    </figure>
  );
}

export function KycRejectModal({
  user,
  onClose,
  onDone,
}: {
  user: { id: string; firstName: string };
  onClose: () => void;
  onDone: () => void;
}) {
  const [reason, setReason] = useState<KycRejectReason | null>(null);
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const noteTooLong = note.trim().length > KYC_NOTE_MAX;
  // "Other" needs a note: otherwise the user wouldn't know what to fix.
  const noteMissing = reason === "OTHER" && !note.trim();

  async function submit() {
    setTried(true);
    if (!reason || noteTooLong || noteMissing) return;
    setBusy(true);
    const result = await apiPost(`/api/admin/verifications/${user.id}`, {
      decision: "REJECT",
      reason,
      note: note.trim() || undefined,
    });
    setBusy(false);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    toast.success(`${user.firstName} was told why and can resubmit`);
    onDone();
  }

  return (
    <AdminModal
      title={`Reject ${user.firstName}'s selfie`}
      description="The user sees this reason (in-app and by email) and can submit a new selfie."
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={adminButton.secondary}>
            Cancel
          </button>
          <button type="button" onClick={() => void submit()} disabled={busy} className={adminButton.primary}>
            {busy ? "Rejecting..." : "Reject & notify"}
          </button>
        </>
      }
    >
      <fieldset>
        <legend className="text-[13px] font-medium">Reason</legend>
        <div className="mt-2 space-y-1.5">
          {KYC_REJECT_REASONS.map((option) => (
            <label
              key={option.value}
              className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-[13px] transition-colors ${
                reason === option.value
                  ? "border-[#ff5870] bg-[#ff5870]/[0.06]"
                  : "border-black/10 hover:border-black/25 dark:border-white/15 dark:hover:border-white/30"
              }`}
            >
              <input
                type="radio"
                name="kyc-reason"
                value={option.value}
                checked={reason === option.value}
                onChange={() => setReason(option.value)}
                className="accent-[#ff5870]"
              />
              {option.label}
            </label>
          ))}
        </div>
        {tried && !reason && <p className="mt-1.5 text-[11px] text-[#e5364f]">Pick a reason</p>}
      </fieldset>

      <label className="mt-4 block text-[13px] font-medium" htmlFor="kyc-note">
        Note for the user <span className="font-normal text-black/60 dark:text-white/60">({reason === "OTHER" ? "required" : "optional"})</span>
      </label>
      <textarea
        id="kyc-note"
        rows={3}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder="e.g. Please remove your sunglasses and retake in daylight."
        className={`mt-1.5 w-full resize-none rounded-lg border bg-transparent px-3 py-2 text-[13px] outline-none focus:border-[#ff5870] ${
          tried && (noteTooLong || noteMissing) ? "border-[#ff5870]" : "border-black/15 dark:border-white/15"
        }`}
      />
      <div className="mt-1 flex justify-between text-[11px]">
        <span className="text-[#e5364f]">
          {tried && noteMissing ? "Explain what to fix" : noteTooLong ? `Keep it under ${KYC_NOTE_MAX} characters` : ""}
        </span>
        <span className="text-black/60 dark:text-white/60">
          {note.trim().length} / {KYC_NOTE_MAX}
        </span>
      </div>
    </AdminModal>
  );
}
