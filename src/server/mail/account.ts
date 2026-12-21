import { sendMail } from "@/server/mail";

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);

type AccountEvent = "WARNED" | "DEACTIVATED" | "REACTIVATED" | "DELETED";

const copy: Record<AccountEvent, { subject: string; line: string }> = {
  WARNED: {
    subject: "A warning about your account - Why Not?",
    line: "Our team reviewed activity on your Why Not? account and is sending you a warning. Another violation can get your account deactivated.",
  },
  DEACTIVATED: {
    subject: "Your account has been deactivated - Why Not?",
    line: "Our team has deactivated your Why Not? account. You can't sign in, and your plans are hidden from other users for now.",
  },
  REACTIVATED: {
    subject: "Your account is active again - Why Not?",
    line: "Good news: your Why Not? account is active again. You can sign in, and your upcoming plans are live again.",
  },
  DELETED: {
    subject: "Your account has been deleted - Why Not?",
    line: "Our team has deleted your Why Not? account. Your profile, photos and plans have been removed.",
  },
};

/** Tells the user an admin changed their account (they can't see in-app notifications once blocked). */
export async function sendAccountStatusEmail(input: { to: string; firstName: string; event: AccountEvent; reason?: string | null }) {
  const { subject, line } = copy[input.event];
  const reason = input.reason?.trim();
  const footer = input.event === "REACTIVATED" ? "" : " If you think this is a mistake, reply to this email.";
  await sendMail({
    to: input.to,
    subject,
    text: `Hi ${input.firstName}, ${line}${reason ? ` Reason: ${reason}.` : ""}${footer}`,
    html: `<p>Hi ${escapeHtml(input.firstName)},</p><p>${escapeHtml(line)}</p>${
      reason ? `<p><strong>Reason:</strong> ${escapeHtml(reason)}</p>` : ""
    }${footer ? `<p>${escapeHtml(footer.trim())}</p>` : ""}`,
  });
}
