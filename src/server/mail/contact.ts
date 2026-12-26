import { env } from "@/config/env";
import { prisma } from "@/lib/prisma";
import { CONTACT_TOPICS } from "@/lib/contact";
import { sendMail } from "@/server/mail";
import type { ContactInput } from "@/server/validations/contact.schema";

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);

/** Where contact messages go: SUPPORT_EMAIL, or the admin account's email if that isn't set. */
async function supportInbox() {
  if (env.SUPPORT_EMAIL) return env.SUPPORT_EMAIL;
  const admin = await prisma.user.findFirst({ where: { role: "ADMIN", deletedAt: null }, select: { email: true } });
  return admin?.email ?? null;
}

export class NoSupportInboxError extends Error {}

/** Emails a contact-form message to the team; replying answers the sender directly. */
export async function sendContactMessage(input: ContactInput, signedInUserId?: string) {
  const to = await supportInbox();
  if (!to) throw new NoSupportInboxError("No SUPPORT_EMAIL and no admin account to send contact messages to");

  const topic = CONTACT_TOPICS[input.topic];
  const account = signedInUserId ? `Signed-in member (user id ${signedInUserId})` : "Not signed in";
  await sendMail({
    to,
    replyTo: input.email,
    subject: `[WhyNot? contact] ${topic} — ${input.name}`,
    text: `From: ${input.name} <${input.email}>\nTopic: ${topic}\nAccount: ${account}\n\n${input.message}`,
    html: `<p><strong>From:</strong> ${escapeHtml(input.name)} &lt;${escapeHtml(input.email)}&gt;<br/><strong>Topic:</strong> ${escapeHtml(
      topic,
    )}<br/><strong>Account:</strong> ${escapeHtml(account)}</p><p style="white-space:pre-wrap">${escapeHtml(input.message)}</p>`,
  });
}
