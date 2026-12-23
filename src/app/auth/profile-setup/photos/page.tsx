"use client";

import Image from "next/image";
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Plus, RefreshCw, Star, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import toast from "react-hot-toast";
import SetupSkeleton from "@/components/profile-setup/SetupSkeleton";
import { useMe } from "@/hooks/use-me";
import { apiPatch, errorMessage, uploadImage } from "@/lib/api-client";
import { IMAGE_ACCEPT, IMAGE_RULES_HINT, imageFileError } from "@/lib/image-validation";
import { isProfileBasicsComplete } from "@/lib/kyc";
import { cn } from "@/lib/utils";
import type { Me, Photo } from "@/types";

const MAX_GALLERY = 5;
const MAX_TOTAL = MAX_GALLERY + 1; // main photo + gallery

interface Photos {
  avatar: Photo | null;
  gallery: Photo[];
}

/** Fills the main photo first, then the gallery; photos that no longer fit are dropped. */
function place(current: Photos, added: Photo[]): Photos {
  let { avatar } = current;
  const gallery = [...current.gallery];
  for (const photo of added) {
    if (!avatar) avatar = photo;
    else if (gallery.length < MAX_GALLERY) gallery.push(photo);
  }
  return { avatar, gallery };
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

function step2DraftKey(userId: string) {
  return `whynot:setup-step2:${userId}`;
}

function readStep2Draft(userId: string): Photos | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(step2DraftKey(userId));
    return raw ? (JSON.parse(raw) as Photos) : null;
  } catch {
    return null;
  }
}

export default function ProfilePhotosPage() {
  const router = useRouter();
  const { me, setMe } = useMe();
  const needsBasics = !!me && !isProfileBasicsComplete(me);

  useEffect(() => {
    if (needsBasics) router.replace("/auth/profile-setup");
  }, [needsBasics, router]);

  return me && !needsBasics ? <ProfilePhotosForm key={me.id} me={me} onSaved={setMe} /> : <SetupSkeleton wide />;
}

function ProfilePhotosForm({ me, onSaved }: { me: Me; onSaved: (me: Me) => void }) {
  // One state object, so uploads finishing together never overwrite each other's results.
  const [photos, setPhotos] = useState<Photos>(() => readStep2Draft(me.id) ?? { avatar: me.avatar, gallery: me.photos });
  const [pending, setPending] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const router = useRouter();

  useEffect(() => {
    try {
      sessionStorage.setItem(step2DraftKey(me.id), JSON.stringify(photos));
    } catch {
      // Ignore storage quota / privacy mode errors.
    }
  }, [me.id, photos]);

  const { avatar, gallery } = photos;
  const slotsLeft = Math.max(0, MAX_TOTAL - (avatar ? 1 : 0) - gallery.length - pending);

  /** Uploads every picked file in parallel and adds them in the order they were picked. */
  async function addFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    if (!files.length) return;

    // Quick checks first, so a wrong file is named with the reason instead of failing mid-upload.
    const valid = files.filter((file) => {
      const problem = imageFileError(file);
      if (problem) toast.error(`${file.name}: ${problem}`);
      return !problem;
    });
    if (!valid.length) return;

    if (slotsLeft === 0) {
      toast.error(`You can add up to ${MAX_TOTAL} photos. Remove one to add another.`);
      return;
    }
    const accepted = valid.slice(0, slotsLeft);
    if (accepted.length < valid.length) {
      toast(`Only ${plural(slotsLeft, "more photo")} fit, so the first ${accepted.length} were added.`);
    }

    setPending((count) => count + accepted.length);
    const results = await Promise.allSettled(accepted.map((file) => uploadImage(file, "profile")));
    setPending((count) => count - accepted.length);

    const uploaded = results.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
    const failed = results.length - uploaded.length;
    if (uploaded.length) setPhotos((current) => place(current, uploaded));
    if (failed) {
      const reason = results.find((result) => result.status === "rejected")?.reason;
      toast.error(`${plural(failed, "photo")} couldn't be uploaded${reason instanceof Error ? `: ${reason.message}` : ""}`);
    }
  }

  function onPick(event: ChangeEvent<HTMLInputElement>) {
    const files = event.target.files;
    // Copy first: clearing the input empties its live FileList.
    const picked = files ? Array.from(files) : [];
    event.target.value = ""; // lets the same files be picked again later
    void addFiles(picked);
  }

  function onDragOver(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    if (!isDragging) setIsDragging(true);
  }

  function onDragLeave(event: DragEvent<HTMLElement>) {
    // Ignore leaving into a child element of the drop zone.
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false);
  }

  function onDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setIsDragging(false);
    void addFiles(event.dataTransfer.files);
  }

  async function replaceProfilePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setPending((count) => count + 1);
    try {
      const photo = await uploadImage(file, "profile");
      setPhotos((current) => ({ ...current, avatar: photo }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setPending((count) => count - 1);
    }
  }

  function removeProfilePhoto() {
    setPhotos((current) => ({ ...current, avatar: null }));
  }

  function removeGalleryPhoto(photo: Photo) {
    setPhotos((current) => ({
      ...current,
      gallery: current.gallery.filter((item) => item.publicId !== photo.publicId),
    }));
  }

  /** Makes a gallery photo the main photo; the previous main photo takes its place in the gallery. */
  function selectGalleryPhoto(photo: Photo) {
    setPhotos((current) => ({
      avatar: photo,
      gallery: current.gallery
        .map((item) => (item.publicId === photo.publicId ? current.avatar : item))
        .filter((item): item is Photo => !!item),
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending > 0) return;
    if (!avatar) {
      toast.error("Please add a main profile photo");
      return;
    }

    setIsSaving(true);
    const result = await apiPatch<Me>("/api/me", { avatar, photos: gallery });

    if (!result.success) {
      setIsSaving(false);
      toast.error(errorMessage(result));
      return;
    }
    try {
      sessionStorage.removeItem(step2DraftKey(me.id));
    } catch {
      // Ignore storage errors.
    }
    onSaved({ ...me, ...result.data }); // going back to step 1 then shows the saved data straight away
    router.push("/auth/profile-setup/verify-identity");
  }

  return (
    <main className="min-h-screen bg-[#d0d0d0] px-3 py-6 sm:px-6 sm:py-10">
      <div className="animate-fade-up mx-auto w-full max-w-5xl rounded-2xl bg-white p-5 shadow-sm sm:p-9">
        <button
          type="button"
          aria-label="Go back"
          onClick={() => router.push("/auth/profile-setup")}
          className="mb-3 flex size-7 items-center justify-center rounded-full bg-[#ff5870] text-white transition-opacity hover:opacity-90"
        >
          <ArrowLeft size={15} />
        </button>

        <div className="flex items-center justify-between text-[11px] font-medium text-[#303030]">
          <span>Step 2</span>
          <span>2 of 3</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#dedede]">
          <div
            className="animate-progress h-full w-2/3 rounded-full bg-gradient-to-r from-[#ff5870] to-[#ff7651]"
            style={{ "--from": "33.333%" } as CSSProperties}
          />
        </div>

        <div className="mt-5">
          <h1 className="text-xl font-semibold text-[#202020] sm:text-2xl">
            Add Your Photos
          </h1>
          <p className="mt-1 text-xs text-[#666]">
            Upload a profile photo and pictures that represent you.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5">
          {/* One input for everything: pick or drop several photos at once. */}
          <label
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            className={cn(
              "flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-7 text-center transition-colors",
              slotsLeft === 0
                ? "cursor-not-allowed border-[#e0e0e0] bg-[#fafafa] text-[#aaa]"
                : isDragging
                  ? "cursor-copy border-[#ff5870] bg-[#fff1f2] text-[#ff5870]"
                  : "cursor-pointer border-[#cfcfcf] text-[#555] hover:border-[#ff6670] hover:bg-[#fff8f8]"
            )}
          >
            <ImagePlus size={28} className={isDragging ? "text-[#ff5870]" : "text-[#ff6670]"} />
            <span className="mt-2 text-sm font-semibold text-[#303030]">
              {isDragging ? "Drop your photos here" : "Drag & drop photos, or click to choose"}
            </span>
            <span className="mt-1 text-[11px] text-[#666]">
              Select several at once · {IMAGE_RULES_HINT} ·{" "}
              {slotsLeft === 0 ? "Photo limit reached" : `${plural(slotsLeft, "photo")} left`}
            </span>
            {!avatar && slotsLeft > 0 && (
              <span className="mt-1 text-[11px] text-[#ff5870]">The first photo becomes your main photo</span>
            )}
            <input
              type="file"
              accept={IMAGE_ACCEPT}
              multiple
              onChange={onPick}
              disabled={slotsLeft === 0}
              className="sr-only"
            />
          </label>

          <section className="mt-5 rounded-lg border border-[#e3e3e3] p-4 sm:p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="relative size-16 shrink-0 overflow-hidden rounded-full border-2 border-[#ff5870] bg-[#f2f2f2] sm:size-20">
                  {avatar ? (
                    <Image src={avatar.url} alt="Profile photo" fill sizes="80px" className="object-cover" />
                  ) : (
                    <span className="flex size-full items-center justify-center text-[10px] text-[#666]">
                      No photo
                    </span>
                  )}
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#303030]">
                    {me.firstName} {me.lastName}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#555]">Main Profile Photo</p>
                  <p className="mt-1 text-[10px] text-[#666]" aria-live="polite">
                    {pending > 0 ? `Uploading ${plural(pending, "photo")}...` : "Tap a gallery photo to make it your main photo"}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 sm:justify-end">
                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-[#cfcfcf] px-3 text-xs text-[#444] hover:border-[#ff6670] hover:text-[#ff5870]">
                  <RefreshCw size={14} />
                  {avatar ? "Replace" : "Upload"}
                  <input type="file" accept={IMAGE_ACCEPT} onChange={replaceProfilePhoto} className="sr-only" />
                </label>
                {avatar && (
                  <button
                    type="button"
                    onClick={removeProfilePhoto}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#cfcfcf] px-3 text-xs text-[#444] hover:border-[#ff6670] hover:text-[#ff5870]"
                  >
                    <Trash2 size={14} />
                    Delete
                  </button>
                )}
              </div>
            </div>
          </section>

          <section className="mt-5">
            <h2 className="text-xs font-semibold text-[#303030]">
              Gallery Photos ({gallery.length}/{MAX_GALLERY})
            </h2>

            <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-6">
              {gallery.map((photo, index) => (
                <div key={photo.publicId} className="animate-chip-in group relative aspect-square overflow-hidden rounded-lg bg-[#ededed]">
                  <button
                    type="button"
                    onClick={() => selectGalleryPhoto(photo)}
                    aria-label={`Set gallery photo ${index + 1} as main photo`}
                    className="absolute inset-0"
                  >
                    <Image src={photo.url} alt={`Gallery photo ${index + 1}`} fill sizes="160px" className="object-cover" />
                    <span className="absolute inset-x-0 bottom-0 hidden items-center justify-center gap-1 bg-black/55 py-1 text-[10px] text-white group-hover:flex">
                      <Star size={10} /> Set as main
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove gallery photo ${index + 1}`}
                    onClick={() => removeGalleryPhoto(photo)}
                    // Always visible on touch screens, where there is no hover.
                    className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-black/60 text-white transition-opacity focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}

              {Array.from({ length: pending }).map((_, index) => (
                <div
                  key={`pending-${index}`}
                  className="flex aspect-square items-center justify-center rounded-lg bg-[#f2f2f2] text-[#666]"
                  aria-label="Uploading photo"
                >
                  <Loader2 size={20} className="animate-spin" />
                </div>
              ))}

              {slotsLeft > 0 && (
                <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-[#bdbdbd] text-[#666] transition-colors hover:border-[#ff6670] hover:text-[#ff5870]">
                  <Plus size={18} />
                  <span className="mt-1 text-[10px]">Add Photos</span>
                  <input type="file" accept={IMAGE_ACCEPT} multiple onChange={onPick} className="sr-only" />
                </label>
              )}
            </div>
          </section>

          <button
            type="submit"
            disabled={isSaving || pending > 0}
            className="disabled:opacity-60 mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-md bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-xs font-semibold text-white transition-opacity hover:opacity-90"
          >
            {pending > 0 ? "Uploading..." : isSaving ? "Saving..." : "Save & continue"}
            <ArrowRight size={14} />
          </button>
        </form>
      </div>
    </main>
  );
}
