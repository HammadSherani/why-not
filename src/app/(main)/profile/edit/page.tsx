"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import toast from "react-hot-toast";
import { ArrowLeft, Loader2, Plus, RefreshCw, Send, Star, Trash2, X } from "lucide-react";
import InterestPicker from "@/components/profile/InterestPicker";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import { useMe } from "@/hooks/use-me";
import { apiPatch, errorMessage, uploadImage } from "@/lib/api-client";
import { IMAGE_ACCEPT, IMAGE_RULES_HINT, imageFileError } from "@/lib/image-validation";
import { INTEREST_MAX } from "@/lib/profile-interests";
import { BIO_MAX, birthDateError, earliestBirthDate, latestBirthDate } from "@/lib/profile-validation";
import type { Me, Photo } from "@/types";

/** Gallery photos besides the main profile photo (same as profile setup). */
const MAX_GALLERY = 5;
const ERROR_COLOR = "#e0435a";

type Errors = Partial<Record<"bio" | "photos" | "interests", string>>;

/** Same rules as profile setup: a main photo, at least one interest, a short bio. */
function validate(bio: string, avatar: Photo | null, interests: string[]): Errors {
  const errors: Errors = {};
  if (bio.trim().length > BIO_MAX) errors.bio = `Bio must be at most ${BIO_MAX} characters`;
  if (!avatar) errors.photos = "Please add a profile photo";
  if (interests.length === 0) errors.interests = "Pick at least one interest";
  else if (interests.length > INTEREST_MAX) errors.interests = `Choose up to ${INTEREST_MAX} interests`;
  return errors;
}

export default function EditProfilePage() {
  const { me, setMe } = useMe();
  if (!me) return <EditProfileSkeleton />;
  return <EditProfileForm me={me} onSaved={setMe} />;
}

function EditProfileForm({ me, onSaved }: { me: Me; onSaved: (me: Me) => void }) {
  const [bio, setBio] = useState(me.bio ?? "");
  // One state object, so uploads finishing together never overwrite each other's results.
  const [{ avatar, gallery }, setPhotos] = useState<{ avatar: Photo | null; gallery: Photo[] }>({
    avatar: me.avatar,
    gallery: me.photos,
  });
  const [isAvatarUploading, setIsAvatarUploading] = useState(false);
  const [interests, setInterests] = useState<string[]>(me.interests);
  // Only for accounts from before the date of birth was asked; it can't be changed once saved.
  const [birthDate, setBirthDate] = useState("");
  const [uploading, setUploading] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const router = useRouter();
  const errors = validate(bio, avatar, interests);

  // What was loaded, so Save can tell whether anything actually changed.
  const [initial] = useState(() => ({
    bio: (me.bio ?? "").trim(),
    avatar: me.avatar?.publicId ?? "",
    gallery: me.photos.map((photo) => photo.publicId).join(","),
    interests: [...interests].sort().join(","),
  }));
  const isDirty =
    birthDate !== "" ||
    bio.trim() !== initial.bio ||
    (avatar?.publicId ?? "") !== initial.avatar ||
    gallery.map((photo) => photo.publicId).join(",") !== initial.gallery ||
    [...interests].sort().join(",") !== initial.interests;
  // Bio is checked while typing; photos and interests once a save was tried (or the user emptied them).
  const shown: Errors = {
    bio: errors.bio,
    photos: submitted || me.avatar ? errors.photos : undefined,
    interests: submitted || me.interests.length > 0 ? errors.interests : undefined,
  };
  const fileInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const isBusy = uploading > 0 || isAvatarUploading;
  const dragIndex = useRef<number | null>(null);

  function removeGalleryPhoto(publicId: string) {
    setPhotos((current) => ({ ...current, gallery: current.gallery.filter((photo) => photo.publicId !== publicId) }));
  }

  /** Makes a gallery photo the profile photo; the old profile photo takes its place in the gallery. */
  function makeMain(photo: Photo) {
    setPhotos((current) => ({
      avatar: photo,
      gallery: current.gallery
        .map((item) => (item.publicId === photo.publicId ? current.avatar : item))
        .filter((item): item is Photo => !!item),
    }));
  }

  async function handleAvatarPick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const problem = imageFileError(file);
    if (problem) {
      toast.error(`${file.name}: ${problem}`);
      return;
    }
    setIsAvatarUploading(true);
    try {
      const photo = await uploadImage(file, "profile");
      setPhotos((current) => ({ ...current, avatar: photo }));
    } catch (error) {
      toast.error(`${file.name}: ${error instanceof Error ? error.message : "Upload failed"}`);
    } finally {
      setIsAvatarUploading(false);
    }
  }

  async function handleAddPhoto(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;

    // Quick checks first, so each wrong file is named with the reason.
    const valid = files.filter((file) => {
      const problem = imageFileError(file);
      if (problem) toast.error(`${file.name}: ${problem}`);
      return !problem;
    });
    const slotsLeft = MAX_GALLERY - gallery.length - uploading;
    const accepted = valid.slice(0, Math.max(0, slotsLeft));
    if (valid.length > accepted.length) toast.error(`You can have up to ${MAX_GALLERY} gallery photos`);
    if (accepted.length === 0) return;

    setUploading((count) => count + accepted.length);
    await Promise.all(
      accepted.map(async (file) => {
        try {
          const photo = await uploadImage(file, "profile");
          setPhotos((current) =>
            current.gallery.length < MAX_GALLERY ? { ...current, gallery: [...current.gallery, photo] } : current,
          );
        } catch (error) {
          toast.error(`${file.name}: ${error instanceof Error ? error.message : "Upload failed"}`);
        } finally {
          setUploading((count) => count - 1);
        }
      }),
    );
  }

  function handleDragStart(index: number) {
    dragIndex.current = index;
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
  }

  function handleDrop(index: number) {
    const from = dragIndex.current;
    dragIndex.current = null;
    if (from === null || from === index) return;
    setPhotos((current) => {
      const next = [...current.gallery];
      const [moved] = next.splice(from, 1);
      next.splice(index, 0, moved);
      return { ...current, gallery: next };
    });
  }

  async function handleSave() {
    if (isBusy || !isDirty) return;
    setSubmitted(true);
    const problem = errors.bio ?? errors.photos ?? errors.interests ?? (birthDate ? birthDateError(birthDate) : null);
    if (problem) {
      toast.error(problem);
      return;
    }
    setIsSaving(true);
    const result = await apiPatch<Me>("/api/me", {
      bio: bio.trim(),
      ...(birthDate && { birthDate }),
      interests,
      avatar,
      photos: gallery,
    });
    setIsSaving(false);

    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    onSaved({ ...me, ...result.data });
    toast.success("Profile updated!");
    router.push("/profile");
  }

  return (
    <div className="w-full px-6 pb-12 sm:px-10 lg:px-16 xl:px-24">
      <Link
        href="/profile"
        className="inline-flex items-center gap-1.5 text-sm text-black/60 hover:text-black dark:text-white/60 dark:hover:text-white"
      >
        <ArrowLeft size={15} /> Back to Profile
      </Link>
      <h1 className="mt-3 text-3xl font-semibold">Edit Profile</h1>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        Update your personal information and showcase your best self.
      </p>

      <section className="mt-6 rounded-xl border border-black/10 bg-black/[0.02] p-5 dark:border-white/10 dark:bg-[#101010]">
        <h2 className="text-lg font-semibold">Bio</h2>
        <p className="mt-1 text-sm text-black/60 dark:text-white/60">Tell people about yourself</p>

        <textarea
          aria-label="Bio"
          value={bio}
          // Older bios may be longer than today's limit: they show an error until shortened.
          onChange={(event) => setBio(event.target.value.slice(0, Math.max(BIO_MAX, bio.length)))}
          rows={3}
          aria-invalid={!!shown.bio}
          aria-describedby={shown.bio ? "bio-error" : undefined}
          style={shown.bio ? { borderColor: ERROR_COLOR } : undefined}
          className="mt-4 w-full resize-none rounded-lg border border-black/15 bg-white px-4 py-3 text-sm outline-none focus:border-[#ff6670] dark:border-white/15 dark:bg-white/[0.03]"
        />

        <div className="mt-2 flex items-center justify-between gap-3 text-xs text-black/60 dark:text-white/60">
          <span>Share what makes you unique, your passions, and what you&apos;re looking for.</span>
          <span className="shrink-0" style={bio.length > BIO_MAX ? { color: ERROR_COLOR } : undefined}>
            {bio.length}/{BIO_MAX}
          </span>
        </div>
        <FieldError id="bio-error" message={shown.bio} />
      </section>

      {!me.birthDate && (
        <section className="mt-6 rounded-xl border border-black/10 bg-black/[0.02] p-5 dark:border-white/10 dark:bg-[#101010]">
          <h2 className="text-lg font-semibold">Date of birth</h2>
          <p id="birth-date-help" className="mt-1 text-sm text-black/60 dark:text-white/60">
            Only your age is shown to others. You can&apos;t change this once it&apos;s saved.
          </p>
          <input
            type="date"
            aria-label="Date of birth"
            aria-describedby="birth-date-help"
            value={birthDate}
            min={earliestBirthDate()}
            max={latestBirthDate()}
            onChange={(event) => setBirthDate(event.target.value)}
            className="mt-4 h-11 w-full max-w-xs rounded-lg border border-black/15 bg-white px-4 text-sm outline-none focus:border-[#ff6670] dark:border-white/15 dark:bg-white/[0.03] dark:[color-scheme:dark]"
          />
        </section>
      )}

      <section className="mt-6 rounded-xl border border-black/10 bg-black/[0.02] p-5 dark:border-white/10 dark:bg-[#101010]">
        <h2 className="text-lg font-semibold">Profile Photo</h2>
        <p className="mt-1 text-sm text-black/60 dark:text-white/60">This is the photo people see first on your plans and profile.</p>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div
              className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#ff5870] bg-black/[0.04] dark:bg-white/[0.06] sm:size-24"
              style={shown.photos ? { borderColor: ERROR_COLOR } : undefined}
            >
              {avatar ? (
                <Image src={avatar.url} alt="Profile photo" fill sizes="96px" className="object-cover" />
              ) : (
                <span className="text-[11px] text-black/60 dark:text-white/60">No photo</span>
              )}
              {isAvatarUploading && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-white">
                  <Loader2 size={20} className="animate-spin" />
                </span>
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">
                {me.firstName} {me.lastName}
              </p>
              <p className="mt-0.5 text-xs text-black/60 dark:text-white/60">Main profile photo</p>
              <p className="mt-1 text-xs text-black/50 dark:text-white/50">Or tap a gallery photo below to use it here.</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 sm:justify-end">
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={isAvatarUploading}
              className="inline-flex h-10 items-center gap-2 rounded-md border border-black/20 px-4 text-sm font-semibold hover:border-[#ff5870] hover:text-[#ff5870] disabled:opacity-60 dark:border-white/25"
            >
              <RefreshCw size={15} /> {avatar ? "Replace" : "Upload"}
            </button>
            {avatar && (
              <button
                type="button"
                onClick={() => setPhotos((current) => ({ ...current, avatar: null }))}
                disabled={isAvatarUploading}
                className="inline-flex h-10 items-center gap-2 rounded-md border border-black/20 px-4 text-sm font-semibold hover:border-[#ff5870] hover:text-[#ff5870] disabled:opacity-60 dark:border-white/25"
              >
                <Trash2 size={15} /> Remove
              </button>
            )}
          </div>
        </div>
        <FieldError id="photos-error" message={shown.photos} />
        <input ref={avatarInputRef} type="file" accept={IMAGE_ACCEPT} onChange={handleAvatarPick} className="hidden" />
      </section>

      <section className="mt-6">
        <h2 className="text-lg font-semibold">
          Gallery Photos{" "}
          <span className="text-sm font-normal text-black/50 dark:text-white/50">
            ({gallery.length}/{MAX_GALLERY})
          </span>
        </h2>
        <p className="mt-1 text-sm text-black/60 dark:text-white/60">
          More pictures that show who you are. Drag to reorder.
        </p>

        <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {gallery.map((photo, index) => (
            <div
              key={photo.publicId}
              draggable
              onDragStart={() => handleDragStart(index)}
              onDragOver={handleDragOver}
              onDrop={() => handleDrop(index)}
              className="group relative aspect-square cursor-grab overflow-hidden rounded-lg border border-black/10 active:cursor-grabbing dark:border-white/10"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt={`Gallery photo ${index + 1}`} className="h-full w-full object-cover" draggable={false} />
              <button
                type="button"
                onClick={() => makeMain(photo)}
                aria-label={`Use gallery photo ${index + 1} as profile photo`}
                className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/60 py-1.5 text-[11px] font-medium text-white transition-opacity focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
              >
                <Star size={11} /> Set as main
              </button>
              <button
                type="button"
                aria-label={`Remove gallery photo ${index + 1}`}
                onClick={() => removeGalleryPhoto(photo.publicId)}
                className="absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full bg-black/70 text-white transition-opacity focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
              >
                <X size={13} />
              </button>
            </div>
          ))}

          {Array.from({ length: uploading }).map((_, index) => (
            <div
              key={`uploading-${index}`}
              aria-label="Uploading photo"
              className="flex aspect-square items-center justify-center rounded-lg border border-dashed border-black/25 text-black/60 dark:border-white/40 dark:text-white/60"
            >
              <Loader2 size={20} className="animate-spin" />
            </div>
          ))}

          {gallery.length + uploading < MAX_GALLERY && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex aspect-square flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-black/25 text-black/60 hover:border-black/50 hover:text-black dark:border-white/40 dark:text-white/60 dark:hover:border-white/70 dark:hover:text-white"
            >
              <Plus size={20} />
              <span className="text-xs">Add Photos</span>
            </button>
          )}
        </div>
        <p className="mt-2 text-xs text-black/60 dark:text-white/60">{IMAGE_RULES_HINT}</p>
        <input ref={fileInputRef} type="file" accept={IMAGE_ACCEPT} multiple onChange={handleAddPhoto} className="hidden" />
      </section>

      <section className="mt-6">
        <h2 className="text-lg font-semibold">Interests</h2>
        <p className="mt-1 text-sm text-black/60 dark:text-white/60">Choose topics you&apos;re passionate about.</p>

        <div className="mt-4">
          <InterestPicker value={interests} onChange={setInterests} invalid={!!shown.interests} />
        </div>
        <FieldError id="interests-error" message={shown.interests} />
      </section>

      <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row">
        <Link
          href="/profile"
          className="flex h-12 items-center justify-center rounded-md border border-black/20 px-6 text-sm font-semibold hover:bg-black/5 dark:border-white/25 dark:hover:bg-white/10 sm:w-40"
        >
          Cancel
        </Link>
        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving || isBusy || !isDirty}
          title={!isDirty ? "Nothing to save yet" : undefined}
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded-md bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSaving || isBusy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          {isBusy ? "Uploading photos..." : isSaving ? "Saving..." : isDirty ? "Save Changes" : "No changes to save"}
        </button>
      </div>
    </div>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="animate-fade-up mt-2 text-xs" style={{ color: ERROR_COLOR }}>
      {message}
    </p>
  );
}

/** Stands in for the form while the profile loads: bio, photos, interests and the save button. */
function EditProfileSkeleton() {
  const section = "mt-6 rounded-xl border border-black/10 bg-black/[0.02] p-5 dark:border-white/10 dark:bg-[#101010]";
  return (
    <SkeletonRegion label="Loading your profile" className="w-full px-6 pb-12 sm:px-10 lg:px-16 xl:px-24">
      <Skeleton className="h-4 w-16" />
      <Skeleton className="mt-4 h-8 w-48" />
      <Skeleton className="mt-3 h-4 w-72 max-w-full" />
      <div className={section}>
        <Skeleton className="h-5 w-12" />
        <Skeleton className="mt-2 h-3.5 w-40" />
        <Skeleton className="mt-4 h-28 w-full rounded-lg" />
      </div>
      <div className={section}>
        <Skeleton className="h-5 w-28" />
        <div className="mt-4 flex items-center gap-4">
          <Skeleton className="size-20 rounded-full sm:size-24" />
          <div>
            <Skeleton className="h-4 w-32" />
            <Skeleton className="mt-2 h-3 w-24" />
          </div>
        </div>
      </div>
      <div className="mt-6">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="mt-2 h-3.5 w-64 max-w-full" />
        <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {[0, 1, 2, 3, 4].map((photo) => (
            <Skeleton key={photo} className="aspect-square rounded-lg" />
          ))}
        </div>
      </div>
      <div className="mt-6">
        <Skeleton className="h-5 w-24" />
        <div className="mt-4 flex flex-wrap gap-2">
          {["w-16", "w-24", "w-20", "w-28", "w-16", "w-24", "w-20"].map((width, index) => (
            <Skeleton key={index} className={`h-9 rounded-full ${width}`} />
          ))}
        </div>
      </div>
      <Skeleton className="mt-8 h-11 w-40 rounded-md" />
    </SkeletonRegion>
  );
}
