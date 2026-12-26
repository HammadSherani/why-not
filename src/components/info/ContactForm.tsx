"use client";

import { CheckCircle2, Loader2, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { apiPost } from "@/lib/api-client";
import { CONTACT_LIMITS, CONTACT_TOPICS, type ContactTopic } from "@/lib/contact";

type Field = "name" | "email" | "topic" | "message";
type Errors = Partial<Record<Field, string>>;

function validate(values: Record<Field, string>): Errors {
  const errors: Errors = {};
  if (!values.name.trim()) errors.name = "Please enter your name";
  if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) errors.email = "Please enter a valid email";
  if (!values.topic) errors.topic = "Please pick a topic";
  if (values.message.trim().length < CONTACT_LIMITS.messageMin) {
    errors.message = `Please write at least ${CONTACT_LIMITS.messageMin} characters`;
  }
  return errors;
}

const input =
  "w-full rounded-lg border border-black/15 bg-white px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[#ff5870] dark:border-white/15 dark:bg-white/5";
const label = "mb-1.5 block text-sm font-medium";
const errorText = "mt-1 text-xs text-[#ff3b5c]";

/** Sends a message to the team by email (POST /api/contact). Keeps what was typed if sending fails. */
export default function ContactForm({
  defaultTopic = "support",
  defaultName = "",
  defaultEmail = "",
}: {
  defaultTopic?: ContactTopic;
  defaultName?: string;
  defaultEmail?: string;
}) {
  const [values, setValues] = useState<Record<Field, string>>({
    name: defaultName,
    email: defaultEmail,
    topic: defaultTopic,
    message: "",
  });
  const [website, setWebsite] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const set = (field: Field, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length) return;

    setBusy(true);
    setFormError("");
    const result = await apiPost("/api/contact", { ...values, website });
    setBusy(false);
    if (result.success) {
      setSent(true);
      return;
    }
    const issues = result.issues ?? {};
    setErrors({
      name: issues.name?.[0],
      email: issues.email?.[0],
      topic: issues.topic?.[0],
      message: issues.message?.[0],
    });
    setFormError(result.error);
  }

  if (sent) {
    return (
      <div role="status" className="max-w-xl rounded-2xl border border-black/10 p-8 text-center dark:border-white/10">
        <CheckCircle2 size={36} className="mx-auto text-[#22c55e]" />
        <h2 className="mt-3 text-lg font-semibold">Message sent</h2>
        <p className="mt-1 text-sm text-black/60 dark:text-white/60">
          Thanks, {values.name.split(" ")[0]}. We&apos;ll reply to {values.email}, usually within 1–2 working days.
        </p>
        <button
          type="button"
          onClick={() => {
            setSent(false);
            setValues((current) => ({ ...current, message: "" }));
          }}
          className="mt-5 text-sm font-semibold text-[#ff5870] hover:underline"
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-xl space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className={label}>
            Your name
          </label>
          <input
            id="contact-name"
            value={values.name}
            maxLength={CONTACT_LIMITS.name}
            onChange={(event) => set("name", event.target.value)}
            autoComplete="name"
            aria-invalid={!!errors.name}
            className={input}
          />
          {errors.name && <p className={errorText}>{errors.name}</p>}
        </div>
        <div>
          <label htmlFor="contact-email" className={label}>
            Email
          </label>
          <input
            id="contact-email"
            type="email"
            value={values.email}
            maxLength={CONTACT_LIMITS.email}
            onChange={(event) => set("email", event.target.value)}
            autoComplete="email"
            aria-invalid={!!errors.email}
            className={input}
          />
          {errors.email && <p className={errorText}>{errors.email}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="contact-topic" className={label}>
          What is it about?
        </label>
        <select
          id="contact-topic"
          value={values.topic}
          onChange={(event) => set("topic", event.target.value)}
          aria-invalid={!!errors.topic}
          className={input}
        >
          {Object.entries(CONTACT_TOPICS).map(([value, text]) => (
            <option key={value} value={value} className="bg-white dark:bg-[#111]">
              {text}
            </option>
          ))}
        </select>
        {errors.topic && <p className={errorText}>{errors.topic}</p>}
      </div>

      <div>
        <label htmlFor="contact-message" className={label}>
          Message
        </label>
        <textarea
          id="contact-message"
          rows={6}
          value={values.message}
          maxLength={CONTACT_LIMITS.message}
          onChange={(event) => set("message", event.target.value)}
          aria-invalid={!!errors.message}
          placeholder="Tell us what happened or what you need. If it's about another member, include their name and the plan."
          className={`${input} resize-y`}
        />
        <div className="flex justify-between">
          {errors.message ? <p className={errorText}>{errors.message}</p> : <span />}
          <span className="mt-1 text-xs text-black/50 dark:text-white/50">
            {values.message.length}/{CONTACT_LIMITS.message}
          </span>
        </div>
      </div>

      {/* Spam trap: hidden from people and screen readers. */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        value={website}
        onChange={(event) => setWebsite(event.target.value)}
        className="absolute -left-[9999px] h-0 w-0 opacity-0"
      />

      {formError && (
        <p role="alert" className="rounded-lg bg-[#ff3b5c]/10 px-3.5 py-2.5 text-sm text-[#ff3b5c]">
          {formError}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="inline-flex h-11 items-center gap-2 rounded-lg bg-gradient-to-r from-[#ff5870] to-[#ff7651] px-6 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
        {busy ? "Sending..." : "Send message"}
      </button>
    </form>
  );
}
