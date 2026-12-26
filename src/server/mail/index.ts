import nodemailer, { type Transporter } from "nodemailer";
import { env } from "@/config/env";

interface MailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Replies go here instead of the sender address (e.g. the contact form's visitor). */
  replyTo?: string;
}

let smtp: Transporter | null = null;

/** One pooled SMTP connection for the whole server (Gmail: smtp.gmail.com + an App Password). */
function smtpTransport() {
  smtp ??= nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    pool: true,
    // Google shows App Passwords as "abcd efgh ijkl mnop"; the spaces are not part of it.
    auth: { user: env.SMTP_USER?.trim(), pass: env.SMTP_PASS?.replace(/\s/g, "") },
  });
  return smtp;
}

/**
 * Sends an email through SMTP if configured, otherwise Resend.
 * In development with neither configured it logs instead.
 */
export async function sendMail({ to, subject, html, text, replyTo }: MailInput) {
  if (env.SMTP_USER && env.SMTP_PASS) {
    await smtpTransport().sendMail({
      from: env.MAIL_FROM ?? `Why Not? <${env.SMTP_USER}>`,
      to,
      subject,
      html,
      text,
      replyTo,
    });
    return;
  }

  if (!env.RESEND_API_KEY) {
    if (env.NODE_ENV === "production") throw new Error("No email provider configured (SMTP_USER/SMTP_PASS or RESEND_API_KEY)");
    console.info(`\n[mail:dev] to=${to}${replyTo ? ` reply-to=${replyTo}` : ""} subject="${subject}"\n${text}\n`);
    return;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env.MAIL_FROM ?? "Why Not? <onboarding@resend.dev>",
      to,
      subject,
      html,
      text,
      ...(replyTo ? { reply_to: replyTo } : {}),
    }),
  });

  if (!res.ok) {
    throw new Error(`Resend error ${res.status}: ${await res.text()}`);
  }
}
