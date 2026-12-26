"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent, type ReactNode } from "react";
import toast from "react-hot-toast";
import {
  CalendarDays,
  Clock3,
  Eye,
  ImagePlus,
  Loader2,
  Lock,
  MapPin,
  Send,
  ShieldCheck,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import { DateInput, TimeInput, toIsoDate } from "@/components/ui/DateTimeInputs";
import { useCategories } from "@/hooks/use-taxonomy";
import { iconFor } from "@/lib/icon-for";
import { apiPost, errorMessage, uploadImage } from "@/lib/api-client";
import { IMAGE_ACCEPT, IMAGE_RULES_HINT } from "@/lib/image-validation";
import { paymentLabel, paymentOptions } from "@/lib/plans";
import {
  PLAN_LIMITS,
  ageError,
  cityError,
  descriptionError,
  photosError,
  titleError,
  venueError,
} from "@/lib/plan-validation";
import type { PaymentSplit, Photo, PlanPrivate } from "@/types";

const ERROR_COLOR = "#e0435a";

type FieldName = "title" | "description" | "date" | "time" | "venue" | "city" | "age" | "photos";

/** Form order: the first invalid one gets focus on submit. */
const FIELD_ORDER: FieldName[] = ["title", "description", "date", "time", "venue", "city", "age", "photos"];

/** API issue keys -> form fields. */
const SERVER_FIELDS: Record<string, FieldName> = {
  title: "title",
  description: "description",
  startsAt: "date",
  venueName: "venue",
  city: "city",
  organizerAge: "age",
  photos: "photos",
};

const fieldId = (name: FieldName) => `plan-${name}`;

export default function CreateMyPlanPage() {
  const categories = useCategories();
  // The picked category key; until the user picks one, the first category in the admin's order.
  const [pickedCategory, setPickedCategory] = useState<string | null>(null);
  const activeCategory = pickedCategory ?? categories.options[0]?.key ?? "";
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [venue, setVenue] = useState("");
  const [publicArea, setPublicArea] = useState("");
  const [age, setAge] = useState("");
  const [paymentSplit, setPaymentSplit] = useState<PaymentSplit>("SPLIT_50_50");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [uploading, setUploading] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [serverErrors, setServerErrors] = useState<Partial<Record<FieldName, string>>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const slotsLeft = PLAN_LIMITS.PHOTOS_MAX - photos.length - uploading;

  function clearServerError(name: FieldName) {
    if (!serverErrors[name]) return;
    setServerErrors((current) => {
      const next = { ...current };
      delete next[name];
      return next;
    });
  }

  /** Wraps a setter so editing a field clears the server's error for it. */
  function edit<T>(name: FieldName, setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      clearServerError(name);
    };
  }

  const touch = (name: FieldName) => () => setTouched((current) => ({ ...current, [name]: true }));

  async function addFiles(files: File[]) {
    if (files.length === 0) return;
    if (slotsLeft <= 0) {
      toast.error(`You can add up to ${PLAN_LIMITS.PHOTOS_MAX} photos`);
      return;
    }
    const accepted = files.slice(0, slotsLeft);
    if (files.length > accepted.length) {
      toast.error(`Only ${slotsLeft} more photo${slotsLeft === 1 ? "" : "s"} can be added`);
    }
    clearServerError("photos");
    setTouched((current) => ({ ...current, photos: true }));
    setUploading((count) => count + accepted.length);

    await Promise.all(
      accepted.map(async (file) => {
        try {
          const photo = await uploadImage(file, "plan");
          setPhotos((current) => [...current, photo].slice(0, PLAN_LIMITS.PHOTOS_MAX));
        } catch (error) {
          toast.error(`${file.name}: ${error instanceof Error ? error.message : "Upload failed"}`);
        } finally {
          setUploading((count) => count - 1);
        }
      }),
    );
  }

  function handlePhotoSelect(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    void addFiles(files);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    void addFiles(Array.from(event.dataTransfer.files));
  }

  function removePhoto(index: number) {
    setPhotos((current) => current.filter((_, i) => i !== index));
  }

  /** Local date + time inputs -> Date in the user's timezone. */
  function startsAt() {
    return date && time ? new Date(`${date}T${time}`) : null;
  }

  // Plans can be made from today up to a year ahead.
  const now = new Date();
  const today = toIsoDate(now);
  const latestDate = toIsoDate(new Date(now.getFullYear() + 1, now.getMonth(), now.getDate()));

  const errors: Partial<Record<FieldName, string>> = {
    title: titleError(title.trim()),
    description: descriptionError(description.trim()),
    date: date ? undefined : "Please add a date",
    time: !time
      ? "Please add a time"
      : date && (startsAt()?.getTime() ?? 0) <= now.getTime()
        ? "This time has already passed"
        : undefined,
    venue: venueError(venue.trim()),
    city: cityError(publicArea.trim()),
    age: ageError(age ? Number(age) : null),
    photos: photosError(photos.length),
  };

  /** Error to show: the server's, or ours once the field was left or the form submitted. */
  function shownError(name: FieldName) {
    if (serverErrors[name]) return serverErrors[name];
    // A time already passed is shown at once; it's not something the user is still typing.
    if (name === "time" && time && errors.time) return errors.time;
    return submitted || touched[name] ? errors[name] : undefined;
  }

  function focusField(name: FieldName) {
    const element = document.getElementById(fieldId(name));
    element?.scrollIntoView({ behavior: "smooth", block: "center" });
    element?.focus({ preventScroll: true });
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (uploading > 0) {
      toast.error("Please wait for the photos to finish uploading");
      return;
    }
    const firstInvalid = FIELD_ORDER.find((name) => errors[name] || serverErrors[name]);
    if (firstInvalid) {
      toast.error("Please fix the highlighted fields");
      focusField(firstInvalid);
      return;
    }
    setIsReviewOpen(true);
  }

  async function publish() {
    setIsPublishing(true);
    const result = await apiPost<PlanPrivate>("/api/plans", {
      category: activeCategory,
      title: title.trim(),
      description: description.trim(),
      startsAt: startsAt()?.toISOString(),
      venueName: venue.trim(),
      city: publicArea.trim(),
      organizerAge: Number(age),
      paymentSplit,
      photos,
    });
    setIsPublishing(false);

    if (!result.success) {
      // Field problems go back onto the form; anything else stays a toast.
      const fieldErrors: Partial<Record<FieldName, string>> = {};
      for (const [key, messages] of Object.entries(result.issues ?? {})) {
        const name = SERVER_FIELDS[key];
        if (name && messages?.[0]) fieldErrors[name] ??= messages[0];
      }
      const firstInvalid = FIELD_ORDER.find((name) => fieldErrors[name]);
      if (firstInvalid) {
        setServerErrors(fieldErrors);
        setIsReviewOpen(false);
        focusField(firstInvalid);
      }
      toast.error(errorMessage(result));
      return;
    }
    setIsReviewOpen(false);
    toast.success("Plan published!");
    router.push(`/plan/my-plan/${result.data.id}`);
  }

  function formatDate(value: string) {
    if (!value) return "Date TBD";
    return new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  function formatTime(value: string) {
    if (!value) return "Time TBD";
    const [hours, minutes] = value.split(":").map(Number);
    const reference = new Date();
    reference.setHours(hours, minutes);
    return reference.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
  }

  /** Props wiring a text field to its error message for screen readers. */
  function describedBy(name: FieldName) {
    const error = shownError(name);
    return { "aria-invalid": !!error, "aria-describedby": error ? `${fieldId(name)}-error` : undefined };
  }

  const photoError = shownError("photos");

  return (
    <div className="w-full px-6 pb-12 sm:px-10 lg:px-16 xl:px-24">
      <h1 className="text-3xl font-semibold">Create a plan</h1>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        Share your idea and invite someone to join. All fields are required.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-8 max-w-4xl space-y-6">
        <Field label="Activity Category">
          <div className="flex flex-wrap gap-3">
            {categories.isLoading &&
              Array.from({ length: 6 }, (_, index) => (
                <span key={index} className="h-10 w-24 animate-pulse rounded-md bg-black/[0.06] dark:bg-white/10" />
              ))}
            {categories.error && (
              <button type="button" onClick={() => void categories.reload()} className="text-sm text-[#ff5870] underline">
                Couldn&apos;t load categories — try again
              </button>
            )}
            {categories.options.map(({ key, name, icon }) => {
              const Icon = iconFor(icon);
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={activeCategory === key}
                  onClick={() => setPickedCategory(key)}
                  className={`flex items-center gap-2 rounded-md border px-4 py-2.5 text-sm transition-colors ${
                    activeCategory === key
                      ? "border-[#ff5870] bg-[#ff5870] text-white"
                      : "border-black/10 bg-black/[0.03] text-black/70 hover:border-black/30 dark:border-white/20 dark:bg-white/[0.08] dark:text-white/75 dark:hover:border-white/50"
                  }`}
                >
                  <Icon size={16} />
                  {name}
                </button>
              );
            })}
          </div>
        </Field>

        <Field
          label="Plan title"
          htmlFor={fieldId("title")}
          error={shownError("title")}
          counter={`${title.length} / ${PLAN_LIMITS.TITLE_MAX}`}
        >
          <input
            id={fieldId("title")}
            value={title}
            maxLength={PLAN_LIMITS.TITLE_MAX}
            onChange={(event) => edit("title", setTitle)(event.target.value)}
            onBlur={touch("title")}
            placeholder="Dinner at Casa Bella Madrid"
            {...describedBy("title")}
            className={`h-12 w-full rounded-md border bg-transparent px-4 text-sm text-black placeholder-black/60 outline-none dark:text-white dark:placeholder-white/60 ${borderClass(!!shownError("title"))}`}
          />
        </Field>

        <Field
          label="Short Description"
          htmlFor={fieldId("description")}
          error={shownError("description")}
          counter={`${description.length} / ${PLAN_LIMITS.DESCRIPTION_MAX}`}
        >
          <textarea
            id={fieldId("description")}
            value={description}
            maxLength={PLAN_LIMITS.DESCRIPTION_MAX}
            onChange={(event) => edit("description", setDescription)(event.target.value)}
            onBlur={touch("description")}
            placeholder="Looking for company to enjoy authentic Italian cuisine together in a cozy and romantic setting."
            rows={4}
            {...describedBy("description")}
            className={`block w-full resize-none rounded-md border bg-transparent px-4 py-3 text-sm text-black placeholder-black/60 outline-none dark:text-white dark:placeholder-white/60 ${borderClass(!!shownError("description"))}`}
          />
        </Field>

        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Date" htmlFor={fieldId("date")}>
            <DateInput
              id={fieldId("date")}
              value={date}
              onChange={edit("date", setDate)}
              min={today}
              max={latestDate}
              error={shownError("date")}
            />
          </Field>
          <Field label="Time" htmlFor={fieldId("time")}>
            <TimeInput id={fieldId("time")} value={time} onChange={edit("time", setTime)} error={shownError("time")} />
          </Field>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Venue Name / Private Location" htmlFor={fieldId("venue")} error={shownError("venue")}>
            <IconField icon={<MapPin size={17} />} invalid={!!shownError("venue")}>
              <input
                id={fieldId("venue")}
                value={venue}
                maxLength={PLAN_LIMITS.VENUE_MAX}
                onChange={(event) => edit("venue", setVenue)(event.target.value)}
                onBlur={touch("venue")}
                placeholder="Casa Bella Madrid"
                {...describedBy("venue")}
                className="w-full bg-transparent text-sm text-black placeholder-black/60 outline-none dark:text-white dark:placeholder-white/60"
              />
            </IconField>
          </Field>
          <Field label="Public Area (City)" htmlFor={fieldId("city")} error={shownError("city")}>
            <IconField icon={<MapPin size={17} />} invalid={!!shownError("city")}>
              <input
                id={fieldId("city")}
                value={publicArea}
                maxLength={PLAN_LIMITS.CITY_MAX}
                autoComplete="address-level2"
                // Letters, spaces, - . ' only; no leading or double spaces.
                onChange={(event) =>
                  edit("city", setPublicArea)(
                    event.target.value.replace(/[^\p{L}\p{M} .'-]/gu, "").replace(/^\s+/, "").replace(/\s{2,}/g, " "),
                  )
                }
                onBlur={touch("city")}
                placeholder="Madrid"
                {...describedBy("city")}
                className="w-full bg-transparent text-sm text-black placeholder-black/60 outline-none dark:text-white dark:placeholder-white/60"
              />
            </IconField>
          </Field>
        </div>

        <Field label="Your Age" htmlFor={fieldId("age")} error={shownError("age")}>
          <IconField icon={<UserRound size={17} />} invalid={!!shownError("age")}>
            <input
              id={fieldId("age")}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              maxLength={3}
              value={age}
              onChange={(event) =>
                edit("age", setAge)(event.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 3))
              }
              onBlur={touch("age")}
              placeholder="Your Age"
              {...describedBy("age")}
              className="w-full bg-transparent text-sm text-black placeholder-black/60 outline-none dark:text-white dark:placeholder-white/60"
            />
          </IconField>
        </Field>

        <Field label="Payment Split">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {paymentOptions.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={paymentSplit === value}
                onClick={() => setPaymentSplit(value)}
                className={`h-12 rounded-md border text-sm font-medium transition-colors ${
                  paymentSplit === value
                    ? "border-[#ff5870] bg-[#ff5870] text-white"
                    : "border-black/20 text-black/70 hover:border-black/50 dark:border-white/30 dark:text-white/75 dark:hover:border-white/60"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </Field>

        <Field
          label={`Plan Photos (${PLAN_LIMITS.PHOTOS_MIN}–${PLAN_LIMITS.PHOTOS_MAX})`}
          htmlFor={fieldId("photos")}
          error={photoError}
          counter={`${photos.length} / ${PLAN_LIMITS.PHOTOS_MAX}`}
        >
          <p className="-mt-1 mb-3 text-xs text-black/60 dark:text-white/60">
            The first photo is the cover people see while swiping. {IMAGE_RULES_HINT}.
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {photos.map((photo, index) => (
              <div
                key={photo.publicId}
                className="group relative aspect-square overflow-hidden rounded-lg border border-black/10 dark:border-white/10"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt={`Plan photo ${index + 1}`} className="h-full w-full object-cover" />
                {index === 0 && (
                  <span className="absolute bottom-1.5 left-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    Cover
                  </span>
                )}
                <button
                  type="button"
                  aria-label={`Remove photo ${index + 1}`}
                  onClick={() => removePhoto(index)}
                  className="absolute right-1.5 top-1.5 flex size-7 items-center justify-center rounded-full bg-black/70 text-white transition-opacity focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                >
                  <X size={14} />
                </button>
              </div>
            ))}
            {Array.from({ length: uploading }, (_, index) => (
              <div
                key={`uploading-${index}`}
                className="flex aspect-square items-center justify-center rounded-lg border border-dashed border-black/25 text-black/60 dark:border-white/40 dark:text-white/60"
              >
                <Loader2 size={20} className="animate-spin" />
              </div>
            ))}
            {slotsLeft > 0 && (
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className="aspect-square"
              >
                <button
                  id={fieldId("photos")}
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  {...describedBy("photos")}
                  style={photoError && !isDragging ? { borderColor: ERROR_COLOR } : undefined}
                  className={`flex h-full w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-2 text-center transition-colors ${
                    isDragging
                      ? "border-[#ff5870] bg-[#ff5870]/10 text-[#ff5870]"
                      : "border-black/25 text-black/60 hover:border-black/50 hover:text-black dark:border-white/40 dark:text-white/60 dark:hover:border-white/70 dark:hover:text-white"
                  }`}
                >
                  <ImagePlus size={20} />
                  <span className="text-xs">
                    {photos.length === 0 ? "Add photos" : "Add more"}
                    <span className="block text-[10px]">or drop them here</span>
                  </span>
                </button>
              </div>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept={IMAGE_ACCEPT}
            multiple
            onChange={handlePhotoSelect}
            className="hidden"
          />
        </Field>

        <button
          type="submit"
          disabled={uploading > 0}
          className="disabled:opacity-60 flex h-12 w-full items-center justify-center gap-2 rounded-md bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-sm font-semibold text-white hover:opacity-90"
        >
          {uploading > 0 ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          {uploading > 0 ? "Uploading photos..." : "Publish Plan"}
        </button>
      </form>

      {isReviewOpen && (
        <ReviewModal
          title={title || "Untitled Plan"}
          description={description || "No description provided."}
          date={formatDate(date)}
          time={formatTime(time)}
          location={publicArea || venue || "Location TBD"}
          payment={paymentLabel(paymentSplit)}
          image={photos[0]?.url ?? "/assets/sign-up.jpeg"}
          isPublishing={isPublishing}
          onBack={() => setIsReviewOpen(false)}
          onConfirm={publish}
        />
      )}
    </div>
  );
}

function ReviewModal({
  title,
  description,
  date,
  time,
  location,
  payment,
  image,
  isPublishing,
  onBack,
  onConfirm,
}: {
  title: string;
  description: string;
  date: string;
  time: string;
  location: string;
  payment: string;
  image: string;
  isPublishing: boolean;
  onBack: () => void;
  onConfirm: () => void;
}) {
  // Escape goes back to the form, like the Back button (not while the plan is being published).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isPublishing) onBack();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isPublishing, onBack]);

  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onBack();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-title"
        onMouseDown={(event) => event.stopPropagation()}
        className="relative w-full max-w-md rounded-2xl border border-black/10 bg-white px-6 pb-6 pt-10 text-black shadow-2xl dark:border-white/15 dark:bg-[#0b0b0b] dark:text-white"
      >
        <span className="absolute left-1/2 top-0 flex size-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-gradient-to-r from-[#ff5870] to-[#ff7651] shadow-lg">
          <Send size={20} />
        </span>

        <h2 id="review-title" className="text-center text-xl font-semibold">
          Review &amp; Publish Your Plan
        </h2>
        <p className="mt-1 text-center text-sm text-black/60 dark:text-white/60">
          This is how your plan will appear to other users.
        </p>

        <div className="mt-6 flex items-start gap-2">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#ff5870]/20 text-[#ff5870]">
            <Eye size={13} />
          </span>
          <div>
            <p className="text-sm font-medium">Public Card Preview</p>
            <p className="text-xs text-black/60 dark:text-white/60">This information will be visible to other users.</p>
          </div>
        </div>

        <div className="mt-3 flex gap-3 rounded-lg border border-black/10 bg-black/[0.02] p-3 dark:border-white/10 dark:bg-white/[0.03]">
          <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-md">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} alt={title} className="h-full w-full object-cover" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-sm font-semibold">{title}</h3>
            <p className="mt-1 line-clamp-2 text-xs text-black/60 dark:text-white/60">{description}</p>
            <div className="mt-2 space-y-1 text-xs text-black/70 dark:text-white/70">
              <p className="flex items-center gap-1.5">
                <CalendarDays size={12} /> {date}
              </p>
              <p className="flex items-center gap-1.5">
                <Clock3 size={12} /> {time}
              </p>
              <p className="flex items-center gap-1.5">
                <MapPin size={12} /> {location}
              </p>
              <p className="flex items-center gap-1.5">
                <Wallet size={12} /> {payment}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-3 rounded-lg border border-black/10 bg-black/[0.02] p-3 dark:border-white/10 dark:bg-white/[0.03]">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#4ade80]/15 text-[#4ade80]">
            <ShieldCheck size={17} />
          </span>
          <div className="flex-1">
            <p className="text-sm font-medium">Your privacy is protected</p>
            <p className="mt-0.5 text-xs text-black/60 dark:text-white/60">
              Your exact address and contact details stay hidden until you both agree to meet.
            </p>
          </div>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#ff7651] to-[#ff5870]">
            <Lock size={16} className="text-white" />
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onBack}
            className="h-11 rounded-md border border-black/20 text-sm font-semibold text-black hover:bg-black/5 dark:border-white/25 dark:text-white dark:hover:bg-white/10"
          >
            Back
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isPublishing}
            className="disabled:opacity-60 h-11 rounded-md bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-sm font-semibold text-white hover:opacity-90"
          >
            {isPublishing ? "Publishing..." : "Confirm & Go Live"}
          </button>
        </div>
      </section>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  error,
  counter,
  children,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  counter?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <label htmlFor={htmlFor} className="block text-sm font-medium text-black dark:text-white">
          {label}
        </label>
        {counter && <span className="text-[11px] text-black/60 dark:text-white/60">{counter}</span>}
      </div>
      {children}
      {error && htmlFor && (
        <p id={`${htmlFor}-error`} role="alert" className="animate-fade-up mt-1.5 text-xs" style={{ color: ERROR_COLOR }}>
          {error}
        </p>
      )}
    </div>
  );
}

/** Tailwind border for a plain input; red when invalid. */
function borderClass(invalid: boolean) {
  return invalid
    ? "border-[#e0435a] focus:border-[#e0435a]"
    : "border-black/30 focus:border-[#ff6670] dark:border-white/50";
}

function IconField({ icon, invalid, children }: { icon: ReactNode; invalid?: boolean; children: ReactNode }) {
  return (
    <div
      className={`flex h-12 items-center gap-3 rounded-md border px-4 ${
        invalid ? "border-[#e0435a]" : "border-black/30 focus-within:border-[#ff6670] dark:border-white/50"
      }`}
    >
      <span className="text-black/60 dark:text-white/60">{icon}</span>
      {children}
    </div>
  );
}
