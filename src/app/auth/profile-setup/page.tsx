"use client";

import { ArrowRight, Link2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { useMe } from "@/hooks/use-me";
import { apiPatch, errorMessage } from "@/lib/api-client";
import type { Me } from "@/types";

const socialLinks = ["My Links", "Instagram", "TikTok", "Spotify", "Discord"];

const genderOptions = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
  { value: "OTHER", label: "Other" },
  { value: "PREFER_NOT_TO_SAY", label: "Prefer not to say" },
];

const interestOptions = ["Technology", "Music", "Travel", "Sports", "Art & Design"];

export default function ProfileSetupPage() {
  const { me } = useMe();
  // The form's defaultValues come from the saved profile, so render it once that has loaded.
  return me ? <ProfileSetupForm me={me} /> : <main className="min-h-screen bg-[#d0d0d0]" />;
}

function ProfileSetupForm({ me }: { me: Me }) {
  const [bio, setBio] = useState(me.bio ?? "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const interest = String(form.get("interest") ?? "");

    setIsSubmitting(true);
    const result = await apiPatch<Me>("/api/me", {
      firstName: String(form.get("firstName") ?? ""),
      lastName: String(form.get("lastName") ?? ""),
      gender: String(form.get("gender") ?? ""),
      username: String(form.get("username") ?? ""),
      bio,
      location: String(form.get("location") ?? ""),
      // Keep any other interests already chosen (e.g. on Edit Profile), with this one first.
      interests: [interest, ...me.interests.filter((item) => item !== interest)],
    });
    setIsSubmitting(false);

    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    router.push("/auth/profile-setup/photos");
  }

  return (
    <main className="min-h-screen bg-[#d0d0d0] px-3 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-3xl rounded-xl bg-white p-5 shadow-sm sm:p-8">
        <div className="flex items-center justify-between text-[11px] font-medium text-[#303030]">
          <span>Step 1</span>
          <span>1 of 3</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#dedede]">
          <div className="h-full w-1/3 rounded-full bg-gradient-to-r from-[#ff5870] to-[#ff7651]" />
        </div>

        <div className="mt-4">
          <h1 className="text-xl font-semibold text-[#202020] sm:text-2xl">
            Tell us about yourself
          </h1>
          <p className="mt-1 text-xs text-[#666]">
            Let&apos;s start with the basics so people can get to know you.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="First name">
              <input
                name="firstName"
                defaultValue={me.firstName}
                placeholder="Enter your first name"
                required
                className="profile-input"
              />
            </Field>
            <Field label="Last Name">
              <input
                name="lastName"
                defaultValue={me.lastName}
                placeholder="Enter your last name"
                required
                className="profile-input"
              />
            </Field>
            <Field label="Gender">
              <select name="gender" defaultValue={me.gender ?? ""} required className="profile-input">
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
            <Field label="User Name">
              <input
                name="username"
                defaultValue={me.username ?? ""}
                minLength={3}
                maxLength={30}
                pattern="[A-Za-z0-9_.]+"
                title="Letters, numbers, _ and ."
                placeholder="Enter your username"
                required
                className="profile-input"
              />
            </Field>
          </div>

          <Field
            label="Short bio"
            hint={`${bio.length}/160`}
            description="Tell people a little about yourself."
          >
            <textarea
              name="bio"
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              maxLength={160}
              placeholder="Write a short bio"
              className="profile-input min-h-9 resize-none py-2"
            />
          </Field>

          <Field label="Primary location">
            <input
              name="location"
              defaultValue={me.location ?? ""}
              placeholder="Enter your location"
              required
              className="profile-input"
            />
          </Field>

          <Field label="Interest" description="Choose what you are interested in.">
            <select
              name="interest"
              defaultValue={interestOptions.find((option) => me.interests.includes(option)) ?? ""}
              required
              className="profile-input"
            >
              <option value="" disabled>
                Select an interest
              </option>
              {interestOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </Field>

          <div className="flex flex-wrap gap-2 pt-1">
            {socialLinks.map((link) => (
              <button
                key={link}
                type="button"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#d5d5d5] px-2.5 text-[11px] text-[#555] transition-colors hover:border-[#ff6670] hover:text-[#ff5870]"
              >
                <Link2 size={12} />
                {link}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="disabled:opacity-60 flex h-10 w-full items-center justify-center gap-2 rounded-md bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-xs font-semibold text-white transition-opacity hover:opacity-90"
          >
            Next Step
            <ArrowRight size={14} />
          </button>
        </form>
      </div>
    </main>
  );
}

function Field({
  label,
  hint,
  description,
  children,
}: {
  label: string;
  hint?: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-[10px] font-medium text-[#303030]">
        <span>{label}</span>
        {hint && <span className="font-normal text-[#888]">{hint}</span>}
      </span>
      {description && <span className="mt-0.5 block text-[9px] text-[#999]">{description}</span>}
      <span className="mt-1 block">{children}</span>
    </label>
  );
}
