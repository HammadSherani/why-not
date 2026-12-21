"use client";

import { ArrowRight, CheckCircle2, Loader2, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import toast from "react-hot-toast";
import SetupSkeleton from "@/components/profile-setup/SetupSkeleton";
import InterestPicker from "@/components/profile/InterestPicker";
import { useMe } from "@/hooks/use-me";
import { useUsernameCheck } from "@/hooks/use-username-check";
import { apiPatch, errorMessage } from "@/lib/api-client";
import { INTEREST_MAX } from "@/lib/profile-interests";
import {
  BIO_MAX,
  birthDateError,
  earliestBirthDate,
  latestBirthDate,
  LOCATION_MAX,
  MIN_AGE,
  NAME_MAX,
  nameError,
  sanitizeName,
} from "@/lib/profile-validation";
import { USERNAME_MAX, USERNAME_MIN } from "@/lib/username";
import { cn } from "@/lib/utils";
import type { Me } from "@/types";

const genderOptions = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
  { value: "OTHER", label: "Other" },
  { value: "PREFER_NOT_TO_SAY", label: "Prefer not to say" },
];

interface Values {
  firstName: string;
  lastName: string;
  gender: string;
  birthDate: string;
  username: string;
  bio: string;
  location: string;
}
type FieldName = keyof Values | "interests";
type Errors = Partial<Record<FieldName, string>>;

/** Everything except username availability, which comes from the live check. */
function validate(values: Values, interests: string[]): Errors {
  const errors: Errors = {};
  const first = nameError(values.firstName, "First name");
  if (first) errors.firstName = first;
  const last = nameError(values.lastName, "Last name");
  if (last) errors.lastName = last;
  if (!values.gender) errors.gender = "Please select your gender";
  const birth = birthDateError(values.birthDate);
  if (birth) errors.birthDate = birth;
  if (values.bio.trim().length > BIO_MAX) errors.bio = `Bio must be at most ${BIO_MAX} characters`;
  const location = values.location.trim();
  if (!location) errors.location = "Location is required";
  else if (location.length < 2) errors.location = "Please enter a valid location";
  else if (location.length > LOCATION_MAX) errors.location = `Location must be at most ${LOCATION_MAX} characters`;
  if (interests.length === 0) errors.interests = "Pick at least one interest";
  else if (interests.length > INTEREST_MAX) errors.interests = `Choose up to ${INTEREST_MAX} interests`;
  return errors;
}

export default function ProfileSetupPage() {
  const { me, setMe } = useMe();
  // The form starts from the saved profile; until that loads, show the step's skeleton.
  // Keyed by user so a different account never inherits the previous form's state.
  return me ? <ProfileSetupForm key={me.id} me={me} onSaved={setMe} /> : <SetupSkeleton />;
}

function step1DraftKey(userId: string) {
  return `whynot:setup-step1:${userId}`;
}

interface Step1Draft {
  values: Values;
  interests: string[];
}

function readStep1Draft(userId: string): Step1Draft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(step1DraftKey(userId));
    return raw ? (JSON.parse(raw) as Step1Draft) : null;
  } catch {
    return null;
  }
}

function ProfileSetupForm({ me, onSaved }: { me: Me; onSaved: (me: Me) => void }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [initialDraft] = useState(() => readStep1Draft(me.id));
  const [values, setValues] = useState<Values>(() => ({
    firstName: me.firstName,
    lastName: me.lastName,
    gender: me.gender ?? "",
    birthDate: me.birthDate?.slice(0, 10) ?? "",
    username: me.username ?? "",
    bio: me.bio ?? "",
    location: me.location ?? "",
    ...initialDraft?.values,
  }));
  const [interests, setInterests] = useState<string[]>(() => initialDraft?.interests ?? me.interests);
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Errors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { status: usernameStatus, markTaken } = useUsernameCheck(values.username, me.username);

  useEffect(() => {
    try {
      sessionStorage.setItem(step1DraftKey(me.id), JSON.stringify({ values, interests }));
    } catch {
      // Ignore storage quota / privacy mode errors.
    }
  }, [me.id, values, interests]);

  const errors = validate(values, interests);
  /** The message to show for a field: server errors first, then ours once the field was visited. */
  const shown = (name: FieldName) => serverErrors[name] ?? ((touched[name] || submitted) ? errors[name] : undefined);

  function set<K extends keyof Values>(name: K, value: Values[K]) {
    setValues((current) => ({ ...current, [name]: value }));
    setServerErrors((current) => {
      const next = { ...current };
      delete next[name];
      return next;
    });
  }
  const touch = (name: FieldName) => setTouched((current) => ({ ...current, [name]: true }));

  // Format problems show while typing, except "too short", which waits until the field is left.
  const usernameBlocked = usernameStatus.state === "invalid" || usernameStatus.state === "taken";
  const showUsernameInvalid =
    usernameStatus.state === "invalid" &&
    (touched.username || submitted || values.username.trim().length >= USERNAME_MIN);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);

    if (Object.keys(errors).length > 0 || usernameBlocked || usernameStatus.state === "idle") {
      // Take the user to the first problem.
      requestAnimationFrame(() => {
        const first = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
        first?.scrollIntoView({ behavior: "smooth", block: "center" });
        first?.focus({ preventScroll: true });
      });
      return;
    }

    setIsSubmitting(true);
    const result = await apiPatch<Me>("/api/me", {
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      gender: values.gender,
      birthDate: values.birthDate,
      username: values.username.trim(),
      bio: values.bio.trim(),
      location: values.location.trim(),
      interests,
    });

    if (!result.success) {
      setIsSubmitting(false);
      // Someone took the name between the live check and now.
      if (result.code === "USERNAME_TAKEN") markTaken(values.username);
      const issues: Errors = {};
      for (const [field, messages] of Object.entries(result.issues ?? {})) {
        if (messages?.[0] && field !== "username") issues[field as FieldName] = messages[0];
      }
      setServerErrors(issues);
      toast.error(errorMessage(result));
      return;
    }

    try {
      sessionStorage.removeItem(step1DraftKey(me.id));
    } catch {
      // Ignore storage errors.
    }
    onSaved({ ...me, ...result.data }); // so the next/previous step opens with fresh data, no reload
    router.push("/auth/profile-setup/photos");
  }

  const usernameInvalid = usernameBlocked && (usernameStatus.state === "taken" || showUsernameInvalid);

  return (
    <main className="min-h-screen bg-[#d0d0d0] px-3 py-6 sm:px-6 sm:py-10">
      <div className="animate-fade-up mx-auto w-full max-w-3xl rounded-xl bg-white p-5 shadow-sm sm:p-8">
        <div className="flex items-center justify-between text-[11px] font-medium text-[#303030]">
          <span>Step 1</span>
          <span>1 of 3</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#dedede]">
          <div
            className="animate-progress h-full w-1/3 rounded-full bg-gradient-to-r from-[#ff5870] to-[#ff7651]"
            style={{ "--from": "0%" } as CSSProperties}
          />
        </div>

        <div className="mt-4">
          <h1 className="text-xl font-semibold text-[#202020] sm:text-2xl">Tell us about yourself</h1>
          <p className="mt-1 text-xs text-[#666]">
            Let&apos;s start with the basics so people can get to know you.
          </p>
        </div>

        <form ref={formRef} onSubmit={handleSubmit} noValidate className="mt-5 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="First name" error={shown("firstName")}>
              <input
                value={values.firstName}
                onChange={(event) => set("firstName", sanitizeName(event.target.value))}
                onBlur={() => touch("firstName")}
                autoComplete="given-name"
                maxLength={NAME_MAX}
                placeholder="Enter your first name"
                aria-invalid={!!shown("firstName")}
                className="profile-input"
              />
            </Field>
            <Field label="Last Name" error={shown("lastName")}>
              <input
                value={values.lastName}
                onChange={(event) => set("lastName", sanitizeName(event.target.value))}
                onBlur={() => touch("lastName")}
                autoComplete="family-name"
                maxLength={NAME_MAX}
                placeholder="Enter your last name"
                aria-invalid={!!shown("lastName")}
                className="profile-input"
              />
            </Field>
            <Field label="Gender" error={shown("gender")}>
              <select
                value={values.gender}
                onChange={(event) => {
                  set("gender", event.target.value);
                  touch("gender");
                }}
                onBlur={() => touch("gender")}
                aria-invalid={!!shown("gender")}
                className="profile-input"
              >
                <option value="" disabled>
                  Select your gender
                </option>
                {genderOptions.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Date of birth" error={shown("birthDate")}>
              <input
                type="date"
                value={values.birthDate}
                onChange={(event) => set("birthDate", event.target.value)}
                onBlur={() => touch("birthDate")}
                autoComplete="bday"
                min={earliestBirthDate()}
                max={latestBirthDate()}
                aria-invalid={!!shown("birthDate")}
                className="profile-input [color-scheme:light]"
              />
              {!shown("birthDate") && (
                <span className="mt-1 block text-[10px] text-[#666]">
                  You must be {MIN_AGE} or older. Only your age is shown to others.
                </span>
              )}
            </Field>

            <Field label="User Name">
              <div className="relative">
                <input
                  value={values.username}
                  // No spaces: they're never valid, so don't let them in at all.
                  onChange={(event) => set("username", event.target.value.replace(/\s/g, ""))}
                  onBlur={() => touch("username")}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={USERNAME_MAX}
                  placeholder="Enter your username"
                  aria-invalid={usernameInvalid || (submitted && usernameStatus.state === "idle")}
                  aria-describedby="username-status"
                  className="profile-input pr-9"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2">
                  {usernameStatus.state === "checking" && <Loader2 size={15} className="animate-spin text-[#666]" />}
                  {usernameStatus.state === "available" && <CheckCircle2 size={15} className="text-emerald-500" />}
                  {usernameInvalid && <XCircle size={15} className="text-[#ff5870]" />}
                </span>
              </div>
              <UsernameMessage
                status={usernameStatus}
                username={values.username.trim()}
                isOwn={!!me.username && values.username.trim().toLowerCase() === me.username.toLowerCase()}
                showInvalid={showUsernameInvalid}
                showRequired={submitted}
              />
            </Field>
          </div>

          <Field
            label="Short bio"
            hint={`${values.bio.length}/${BIO_MAX}`}
            description="Tell people a little about yourself."
            error={shown("bio")}
          >
            <textarea
              value={values.bio}
              onChange={(event) => set("bio", event.target.value)}
              onBlur={() => touch("bio")}
              maxLength={BIO_MAX}
              placeholder="Write a short bio"
              aria-invalid={!!shown("bio")}
              className="profile-input min-h-9 resize-none py-2"
            />
          </Field>

          <Field label="Primary location" error={shown("location")}>
            <input
              value={values.location}
              onChange={(event) => set("location", event.target.value)}
              onBlur={() => touch("location")}
              autoComplete="address-level2"
              maxLength={LOCATION_MAX}
              placeholder="Enter your location"
              aria-invalid={!!shown("location")}
              className="profile-input"
            />
          </Field>

          {/* Not a <label> (unlike Field): a label would forward clicks on the options to the trigger. */}
          <div>
            <span className="block text-[10px] font-medium text-[#303030]">Interests</span>
            <span className="mt-0.5 block text-[9px] text-[#666]">Choose up to {INTEREST_MAX} things you are interested in.</span>
            <div className="mt-1">
              <InterestPicker
                surface="light"
                value={interests}
                onChange={(next) => {
                  setInterests(next);
                  touch("interests");
                }}
                invalid={!!shown("interests")}
              />
            </div>
            <FieldError message={shown("interests")} />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-xs font-semibold text-white transition-[opacity,transform] hover:opacity-90 active:scale-[0.99] disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                Saving...
              </>
            ) : (
              <>
                Next Step
                <ArrowRight size={14} />
              </>
            )}
          </button>
        </form>
      </div>
    </main>
  );
}

function UsernameMessage({
  status,
  username,
  isOwn,
  showInvalid,
  showRequired,
}: {
  status: ReturnType<typeof useUsernameCheck>["status"];
  username: string;
  isOwn: boolean;
  showInvalid: boolean;
  showRequired: boolean;
}) {
  let content: ReactNode;
  let tone = "text-[#666]";

  switch (status.state) {
    case "idle":
      content = showRequired ? "Username is required" : `${USERNAME_MIN}-${USERNAME_MAX} characters: letters, numbers, _ and .`;
      if (showRequired) tone = "text-[#e0435a]";
      break;
    case "invalid":
      content = showInvalid ? status.message : `${USERNAME_MIN}-${USERNAME_MAX} characters: letters, numbers, _ and .`;
      if (showInvalid) tone = "text-[#e0435a]";
      break;
    case "checking":
      content = "Checking availability...";
      break;
    case "available":
      content = isOwn ? "This is your current username" : `@${username} is available`;
      tone = "text-emerald-600";
      break;
    case "taken":
      content = `@${username} is already taken. Try another one.`;
      tone = "text-[#e0435a]";
      break;
    case "error":
      content = status.message;
      break;
  }

  return (
    <span id="username-status" aria-live="polite" className={cn("mt-1 block text-[10px] transition-colors", tone)}>
      {content}
    </span>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <span role="alert" className="animate-fade-up mt-1 block text-[10px] text-[#e0435a]">
      {message}
    </span>
  );
}

function Field({
  label,
  hint,
  description,
  error,
  children,
}: {
  label: string;
  hint?: string;
  description?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-[10px] font-medium text-[#303030]">
        <span>{label}</span>
        {hint && <span className="font-normal text-[#666]">{hint}</span>}
      </span>
      {description && <span className="mt-0.5 block text-[9px] text-[#666]">{description}</span>}
      <span className="mt-1 block">{children}</span>
      <FieldError message={error} />
    </label>
  );
}
