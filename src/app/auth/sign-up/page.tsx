"use client";

import Image from "next/image";
import AuthHomeLogo from "@/components/auth/AuthHomeLogo";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { User, Mail, Phone, Lock, Check, Circle } from "lucide-react";
import InputField from "@/components/ui/InputField";
import { apiPost, errorMessage, otpSentTimers, saveAuthFlow } from "@/lib/api-client";
import {
  EMAIL_MAX,
  emailError,
  MIN_AGE,
  NAME_MAX,
  nameError,
  PHONE_INPUT_MAX,
  phoneError,
  sanitizeName,
  sanitizePhone,
} from "@/lib/profile-validation";
import { cn } from "@/lib/utils";

// Mirrors the server's password rules (auth.schema.ts) so users see them before submitting.
const PASSWORD_RULES = [
  { label: "8+ characters", test: (value: string) => value.length >= 8 },
  { label: "A letter", test: (value: string) => /[A-Za-z]/.test(value) },
  { label: "A number", test: (value: string) => /[0-9]/.test(value) },
];

export default function SignupCard() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [touched, setTouched] = useState({ first: false, last: false, email: false, phone: false });
  const touch = (field: keyof typeof touched) => setTouched((current) => ({ ...current, [field]: true }));

  // Shown once the field was left (or on submit), so nobody is told off mid-typing.
  const firstNameError = submitted || touched.first ? nameError(firstName, "First name") ?? undefined : undefined;
  const lastNameError = submitted || touched.last ? nameError(lastName, "Last name") ?? undefined : undefined;
  const emailFieldError = submitted || touched.email ? emailError(email) ?? undefined : undefined;
  const phoneFieldError = submitted || touched.phone ? phoneError(phone) ?? undefined : undefined;

  const passwordValid = PASSWORD_RULES.every((rule) => rule.test(password));
  const passwordsMatch = password === confirmPassword;
  // Only complain once the user has started confirming (or tried to submit).
  const confirmError =
    confirmPassword && !passwordsMatch
      ? "Passwords do not match"
      : submitted && !confirmPassword
        ? "Please confirm your password"
        : undefined;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (nameError(firstName, "First name") || nameError(lastName, "Last name")) return;
    if (emailError(email) || phoneError(phone)) return;
    if (!passwordValid || !confirmPassword || !passwordsMatch) return;

    const body = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim(),
      phone: phone.trim() || undefined,
      password,
      confirmPassword,
    };

    setIsSubmitting(true);
    const result = await apiPost<{ email: string }>("/api/auth/signup", body);
    setIsSubmitting(false);

    if (!result.success) {
      toast.error(errorMessage(result));
      if (result.code === "EMAIL_TAKEN") {
        router.push(`/auth/login?email=${encodeURIComponent(body.email.trim().toLowerCase())}`);
      }
      return;
    }

    saveAuthFlow({ email: result.data.email, purpose: "SIGNUP", ...otpSentTimers() });
    toast.success("We've sent a code to your email");
    router.push("/auth/otp");
  }

  return (
    <div className="relative min-h-screen w-full overflow-hidden md:rounded-3xl">
      {/* Background image */}
      <Image
        src="/assets/sign-up.jpeg"
        alt="Background"
        fill
        priority
        className="object-cover"
      />

      {/* Dark overlay for readability */}
      <div className="absolute inset-0 bg-black/50" />
      <AuthHomeLogo />

      {/* Card wrapper - positioned right on desktop, centered on mobile */}
      <div className="relative z-10 flex min-h-screen items-center justify-center px-4 pt-14 md:justify-end md:pt-0 md:pr-24">
        <div className="my-6 w-full max-w-sm rounded-2xl border border-white/20 bg-white/[0.08] p-5 backdrop-blur-xl shadow-2xl">
          {/* Logo */}
          <div className="mb-3 flex justify-center">
            <div className="flex items-center gap-2">
              <Image
                src="/assets/logo.png"
                alt="WhyNot"
                width={112}
                height={72}
                className="h-auto w-20"
              />
            </div>
          </div>

          {/* Heading */}
          <h1 className="text-center text-2xl font-semibold text-white">
            Create an Account
          </h1>
          <p className="mt-1 text-center text-sm text-white/75">
            Join WhyNot? and find plans happening near you
          </p>

          {/* Form */}
          <form onSubmit={handleSubmit} className="mt-4 space-y-2">
            <InputField
              icon={<User size={16} />}
              placeholder="First name"
              aria-label="First name"
              name="firstName"
              autoComplete="given-name"
              maxLength={NAME_MAX}
              required
              value={firstName}
              onChange={(event) => setFirstName(sanitizeName(event.target.value))}
              onBlur={() => touch("first")}
              error={firstNameError}
            />
            <InputField
              icon={<User size={16} />}
              placeholder="Last name"
              aria-label="Last name"
              name="lastName"
              autoComplete="family-name"
              maxLength={NAME_MAX}
              required
              value={lastName}
              onChange={(event) => setLastName(sanitizeName(event.target.value))}
              onBlur={() => touch("last")}
              error={lastNameError}
            />
            <InputField
              icon={<Mail size={16} />}
              placeholder="Email"
              aria-label="Email"
              type="email"
              name="email"
              autoComplete="email"
              maxLength={EMAIL_MAX}
              required
              value={email}
              onChange={(event) => setEmail(event.target.value.replace(/\s/g, ""))}
              onBlur={() => touch("email")}
              error={emailFieldError}
            />
            <InputField
              icon={<Phone size={16} />}
              placeholder="Mobile number "
              aria-label="Mobile number"
              type="tel"
              inputMode="tel"
              name="phone"
              autoComplete="tel"
              maxLength={PHONE_INPUT_MAX}
              value={phone}
              onChange={(event) => setPhone(sanitizePhone(event.target.value))}
              onBlur={() => touch("phone")}
              error={phoneFieldError}
            />
            <InputField
              icon={<Lock size={16} />}
              placeholder="Password"
              aria-label="Password"
              type="password"
              name="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              error={submitted && !passwordValid ? "Password doesn't meet the requirements below" : undefined}
            />
            <InputField
              icon={<Lock size={16} />}
              placeholder="Confirm password"
              aria-label="Confirm password"
              type="password"
              name="confirmPassword"
              autoComplete="new-password"
              maxLength={72}
              required
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              error={confirmError}
            />

            {/* Live password requirements */}
            <ul className="flex flex-wrap gap-x-3 gap-y-1 px-1 text-[11px]" aria-label="Password requirements">
              {PASSWORD_RULES.map((rule) => {
                const met = rule.test(password);
                return (
                  <li
                    key={rule.label}
                    className={cn("flex items-center gap-1 transition-colors", met ? "text-emerald-300" : "text-white/60")}
                  >
                    {met ? <Check size={12} aria-hidden /> : <Circle size={8} aria-hidden />}
                    {rule.label}
                    <span className="sr-only">{met ? "(met)" : "(not met)"}</span>
                  </li>
                );
              })}
              {confirmPassword && passwordsMatch && (
                <li className="flex items-center gap-1 text-emerald-300">
                  <Check size={12} aria-hidden />
                  Passwords match
                </li>
              )}
            </ul>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-1 block w-full rounded-lg bg-gradient-to-r from-[#ff5870] to-[#ff7651] py-2.5 text-center text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {isSubmitting ? "Creating account..." : "Sign Up"}
            </button>
          </form>

          <p className="mt-3 text-center text-xs text-white/75">
            By signing up you confirm you are {MIN_AGE} or older and agree to our{" "}
            <Link href="/legal/terms" className="font-semibold text-white underline">
              Terms
            </Link>{" "}
            and{" "}
            <Link href="/legal/privacy" className="font-semibold text-white underline">
              Privacy Policy
            </Link>
            .
          </p>

          {/* Footer */}
          <p className="mt-3 text-center text-sm text-white/70">
            Already have an account?{" "}
            <Link href="/auth/login" className="font-semibold text-white underline">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

