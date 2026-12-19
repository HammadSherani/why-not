import { kycReasonLabel } from "@/lib/kyc";
import { sendMail } from "@/server/mail";

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);

/** Tells the user the admin's KYC decision (they may not have the app open). */
export async function sendKycDecisionEmail(input: {
  to: string;
  firstName: string;
  approved: boolean;
  reason?: string | null;
  note?: string | null;
}) {
  const name = escapeHtml(input.firstName);
  if (input.approved) {
    await sendMail({
      to: input.to,
      subject: "You're verified - Why Not?",
      text: `Hi ${input.firstName}, your identity is verified. You now have full access to Why Not?: browse plans, create your own and start matching.`,
      html: `<p>Hi ${name},</p><p>Your identity is <strong>verified</strong>. You now have full access to <strong>Why Not?</strong> — browse plans, create your own and start matching.</p>`,
    });
    return;
  }

  const reason = kycReasonLabel(input.reason);
  const note = input.note?.trim();
  await sendMail({
    to: input.to,
    subject: "Your verification needs another try - Why Not?",
    text: `Hi ${input.firstName}, we couldn't verify your selfie. Reason: ${reason}.${note ? ` Note: ${note}` : ""} Open Why Not? and submit a new selfie to try again.`,
    html: `<p>Hi ${name},</p><p>We couldn't verify your selfie.</p><p><strong>Reason:</strong> ${escapeHtml(reason)}</p>${
      note ? `<p><strong>Note from our team:</strong> ${escapeHtml(note)}</p>` : ""
    }<p>Open <strong>Why Not?</strong> and submit a new selfie to try again.</p>`,
  });
}
