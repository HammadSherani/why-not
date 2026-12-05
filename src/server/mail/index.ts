import { env } from "@/config/env";

interface MailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/** Sends an email through Resend. In development without RESEND_API_KEY it logs instead. */
export async function sendMail({ to, subject, html, text }: MailInput) {
  if (!env.RESEND_API_KEY) {
    if (env.NODE_ENV === "production") throw new Error("RESEND_API_KEY is not configured");
    console.info(`\n[mail:dev] to=${to} subject="${subject}"\n${text}\n`);
    return;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.MAIL_FROM, to, subject, html, text }),
  });

  if (!res.ok) {
    throw new Error(`Resend error ${res.status}: ${await res.text()}`);
  }
}
