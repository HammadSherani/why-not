"use client";

import Image from "next/image";
import { ArrowRight, Camera, CheckCircle2, ScanFace, ShieldCheck, Upload } from "lucide-react";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import toast from "react-hot-toast";
import { clearMeCache } from "@/hooks/use-me";
import { apiPost, errorMessage, uploadImage } from "@/lib/api-client";
import { IMAGE_ACCEPT } from "@/lib/image-validation";
import LiveSelfieCheck from "@/components/verification/LiveSelfieCheck";
import type { Me, Photo } from "@/types";

function kycDraftStorageKey(draftKey?: string) {
  return draftKey ? `whynot:kyc-draft:${draftKey}` : null;
}

type KycDraft = { photo: Photo; liveCheck: boolean };

function readKycDraft(draftKey?: string): KycDraft | null {
  const key = kycDraftStorageKey(draftKey);
  if (!key || typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const saved = JSON.parse(raw) as KycDraft | Photo;
    // Drafts saved before the live check stored just the photo.
    return "photo" in saved ? saved : { photo: saved, liveCheck: false };
  } catch {
    return null;
  }
}

/**
 * The KYC selfie step: take the selfie with the live face check (or, if the camera can't be used,
 * upload one), then submit it for the admin's review.
 * Used by the sign-up wizard and by /verification to resubmit after a rejection.
 */
export default function KycCapture({
  submitLabel = "Submit For Verification",
  draftKey,
  onSubmitted,
}: {
  submitLabel?: string;
  draftKey?: string;
  onSubmitted: (me: Me) => void;
}) {
  // Local blob URL during upload/selection, or restored uploaded URL after a page refresh.
  const [initialDraft] = useState(() => readKycDraft(draftKey));
  const [preview, setPreview] = useState(() => initialDraft?.photo.url ?? "");
  const [previewFailed, setPreviewFailed] = useState(false);
  const [uploaded, setUploaded] = useState<Photo | null>(() => initialDraft?.photo ?? null);
  // Whether the selfie came from the live face check; the reviewer sees this.
  const [liveCheck, setLiveCheck] = useState(() => initialDraft?.liveCheck ?? false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraIssue, setCameraIssue] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => {
    if (preview.startsWith("blob:")) URL.revokeObjectURL(preview);
  }, [preview]);

  useEffect(() => {
    const key = kycDraftStorageKey(draftKey);
    if (!key) return;
    try {
      if (uploaded) sessionStorage.setItem(key, JSON.stringify({ photo: uploaded, liveCheck } satisfies KycDraft));
      else sessionStorage.removeItem(key);
    } catch {
      // Ignore storage quota / privacy mode errors.
    }
  }, [draftKey, uploaded, liveCheck]);

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void uploadSelfie(file, false);
  }

  function handleLiveCapture(file: File) {
    setCameraOpen(false);
    void uploadSelfie(file, true);
  }

  function handleCameraUnavailable(message: string) {
    setCameraOpen(false);
    setCameraIssue(message);
  }

  async function uploadSelfie(file: File, live: boolean) {
    setPreview(URL.createObjectURL(file));
    setLiveCheck(live);
    setPreviewFailed(false);
    setUploaded(null);
    setError("");
    setIsUploading(true);
    try {
      setUploaded(await uploadImage(file, "selfie"));
    } catch (uploadError) {
      setPreview("");
      toast.error(uploadError instanceof Error ? uploadError.message : "Upload failed");
    } finally {
      setIsUploading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isUploading || isSubmitting) return;
    if (!uploaded) {
      setError("Please take or upload a selfie first.");
      return;
    }

    setIsSubmitting(true);
    const result = await apiPost<Me>("/api/me/verification", { selfie: uploaded, liveCheck });
    setIsSubmitting(false);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    const key = kycDraftStorageKey(draftKey);
    if (key) {
      try {
        sessionStorage.removeItem(key);
      } catch {
        // Ignore storage errors.
      }
    }
    clearMeCache();
    onSubmitted(result.data);
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          {cameraOpen ? (
            <LiveSelfieCheck
              onCaptured={handleLiveCapture}
              onCancel={() => setCameraOpen(false)}
              onUnavailable={handleCameraUnavailable}
            />
          ) : (
          <div
            className={`relative flex min-h-[260px] items-center justify-center overflow-hidden rounded-lg bg-[#fff1ef] p-6 ${
              error ? "ring-2 ring-[#ff5870]" : ""
            }`}
          >
            {preview && !previewFailed ? (
              <>
                <Image
                  src={preview}
                  alt="Your selfie"
                  fill
                  unoptimized
                  onError={() => setPreviewFailed(true)}
                  className="object-cover"
                />
                {isUploading ? (
                  <span className="absolute inset-x-0 bottom-0 bg-black/55 py-2 text-center text-[11px] font-medium text-white">
                    Uploading...
                  </span>
                ) : (
                  liveCheck && (
                    <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                      <CheckCircle2 size={11} /> Face check passed
                    </span>
                  )
                )}
              </>
            ) : uploaded ? (
              <div className="z-10 flex flex-col items-center text-center">
                <CheckCircle2 size={30} className="text-emerald-600" />
                <span className="mt-2 text-xs font-semibold text-[#303030]">Selfie uploaded &amp; ready</span>
                <span className="mt-1 text-[11px] text-[#666]">
                  Click {submitLabel} below, or choose another photo.
                </span>
              </div>
            ) : (
              <>
                <div className="absolute inset-x-[28%] inset-y-[4%] rounded-[50%] border border-dashed border-[#ff7580]" />
                <div className="absolute left-[17%] top-3 h-5 w-6 border-l-2 border-t-2 border-[#888]" />
                <div className="absolute right-[17%] top-3 h-5 w-6 border-r-2 border-t-2 border-[#888]" />
                <div className="absolute bottom-3 left-[17%] h-5 w-6 border-b-2 border-l-2 border-[#888]" />
                <div className="absolute bottom-3 right-[17%] h-5 w-6 border-b-2 border-r-2 border-[#888]" />
                <div className="z-10 flex flex-col items-center text-center text-[10px] text-[#666]">
                  <Camera size={22} strokeWidth={1.5} />
                  <span className="mt-2">Position Your Face</span>
                  <span>inside your frame</span>
                </div>
              </>
            )}
          </div>
          )}

          {!cameraOpen && (
            <button
              type="button"
              onClick={() => {
                setCameraIssue("");
                setError("");
                setCameraOpen(true);
              }}
              disabled={isUploading || isSubmitting}
              className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-md bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              <ScanFace size={15} />
              {uploaded ? "Retake with Face Check" : "Start Face Check"}
            </button>
          )}
          {cameraIssue && (
            <p className="mt-2 rounded-md bg-[#fff4e5] px-3 py-2 text-[11px] text-[#8a5300]" role="alert">
              {cameraIssue}
            </p>
          )}
          {/* The plain way, for when the camera or the face check can't be used. */}
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-[#666]">
            <span>Camera not working?</span>
            {/* On phones this offers camera or gallery itself, so one option covers both. */}
            <label className="flex cursor-pointer items-center gap-1 font-semibold text-[#ff5870] hover:underline">
              <Upload size={12} /> Upload a selfie
              <input type="file" accept={IMAGE_ACCEPT} onChange={handleFile} className="sr-only" />
            </label>
          </div>
          {error && (
            <p className="mt-2 text-xs text-[#ff3b5c]" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="rounded-lg bg-[#fafafa] p-4">
          <h2 className="text-xs font-semibold text-[#303030]">Before you take your selfie</h2>
          <ul className="mt-2 space-y-1 text-[11px] text-[#666]">
            <li>• Face the camera in good light, with your whole face visible.</li>
            <li>• No sunglasses, masks or filters.</li>
            <li>• It must be you, today — not a photo of a photo.</li>
            <li>• The face check asks you to blink and turn your head, then takes the photo for you.</li>
          </ul>
          <div className="mt-3 flex items-end justify-between border-b border-[#ddd] pb-3">
            {[1, 2, 3, 4].map((faceNumber) => (
              <div key={faceNumber} className="relative flex size-16 items-center justify-center sm:size-20">
                <Image
                  src={`/assets/face-images/${faceNumber}.png`}
                  alt={`Selfie example ${faceNumber}`}
                  width={100}
                  height={100}
                  className="size-full object-contain"
                />
              </div>
            ))}
          </div>

          <h2 className="mt-4 text-xs font-semibold text-[#303030]">Reference Pose</h2>
          <div className="relative mt-2 flex min-h-[105px] items-center justify-center overflow-hidden rounded-md bg-white">
            <Image
              src="/assets/face-images/5.png"
              alt="Reference selfie pose"
              width={180}
              height={180}
              className="h-40 w-40 object-contain"
            />
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-center gap-2 rounded-md bg-[#ff8b78] px-3 py-2 text-center text-[10px] text-white">
        <ShieldCheck size={14} />
        Your selfie is private: only our review team sees it, and it&apos;s used for verification only.
      </div>

      <button
        type="submit"
        disabled={isUploading || isSubmitting}
        className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-md bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {isUploading ? "Uploading selfie..." : isSubmitting ? "Submitting..." : submitLabel}
        <ArrowRight size={14} />
      </button>
    </form>
  );
}
