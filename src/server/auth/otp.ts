import { createHmac, randomInt, timingSafeEqual } from "crypto";
import type { OtpPurpose } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { env } from "@/config/env";
import { sendMail } from "@/server/mail";
import { hit, rateRules } from "@/server/rate-limit";
import { OTP } from "@/constants";

const OTP_TTL_MS = OTP.TTL_SECONDS * 1000;
const RESEND_COOLDOWN_MS = OTP.RESEND_COOLDOWN_SECONDS * 1000;
const MAX_ATTEMPTS = OTP.MAX_ATTEMPTS;
const TTL_MINUTES = OTP.TTL_SECONDS / 60;

const subjects: Record<OtpPurpose, string> = {
  SIGNUP: "Verify your email",
  RESET_PASSWORD: "Reset your password",
  TWO_FACTOR: "Your sign-in code",
};

function hashCode(email: string, code: string) {
  return createHmac("sha256", env.JWT_SECRET).update(`${email}:${code}`).digest("hex");
}

export class OtpCooldownError extends Error {
  constructor(
    public retryAfterSeconds: number,
    message = "Please wait before requesting a new code",
    /** True when the wait is only the resend cooldown: the last code was just sent and still works. */
    public codeStillValid = false
  ) {
    super(message);
  }
}

/** The code could not be emailed. Nothing is kept, so the user can ask again straight away. */
export class OtpDeliveryError extends Error {
  constructor() {
    super("We couldn't send the email right now. Please try again in a moment.");
  }
}

/** Creates a fresh 6-digit code (invalidating older ones) and emails it. */
export async function issueOtp(email: string, purpose: OtpPurpose) {
  const latest = await prisma.otpCode.findFirst({
    where: { email, purpose },
    orderBy: { createdAt: "desc" },
  });
  if (latest) {
    const elapsed = Date.now() - latest.createdAt.getTime();
    if (elapsed < RESEND_COOLDOWN_MS) {
      throw new OtpCooldownError(Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000), undefined, true);
    }
  }

  // Caps codes per address across every route that sends one (signup, login, resend, forgot password),
  // so nobody can flood an inbox or keep drawing fresh codes to guess.
  const quota = await hit(rateRules.otpEmail, email);
  if (!quota.allowed) throw new OtpCooldownError(quota.retryAfterSeconds, rateRules.otpEmail.message);

  const code = randomInt(0, 10 ** OTP.LENGTH).toString().padStart(OTP.LENGTH, "0");
  const now = new Date();

  const [, created] = await prisma.$transaction([
    prisma.otpCode.updateMany({ where: { email, purpose, consumedAt: null }, data: { consumedAt: now } }),
    prisma.otpCode.create({
      // consumedAt is written as an explicit null: on MongoDB, `consumedAt: null` filters don't match a missing field.
      data: {
        email,
        purpose,
        codeHash: hashCode(email, code),
        expiresAt: new Date(now.getTime() + OTP_TTL_MS),
        consumedAt: null,
      },
    }),
  ]);

  try {
    await sendMail({
      to: email,
      subject: `${subjects[purpose]} - Why Not?`,
      text: `Your Why Not? code is ${code}. It expires in ${TTL_MINUTES} minutes. If you didn't request it, ignore this email.`,
      html: `<p>Your <strong>Why Not?</strong> code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p><p>It expires in ${TTL_MINUTES} minutes. If you didn't request it, ignore this email.</p>`,
    });
  } catch (error) {
    // Drop the unsent code so the resend cooldown doesn't block a retry.
    // Only the error kind: provider messages can contain the address.
    const kind = (error as { code?: string; name?: string } | null)?.code ?? (error as Error | null)?.name ?? "unknown";
    console.error(`OTP email (${purpose}) failed: ${kind}`);
    await prisma.otpCode.delete({ where: { id: created.id } }).catch(() => {});
    throw new OtpDeliveryError();
  }
}

/** Checks a code and consumes it on success. Counts failed attempts against the active code. */
export async function verifyOtp(email: string, purpose: OtpPurpose, code: string) {
  const otp = await prisma.otpCode.findFirst({
    where: { email, purpose, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!otp || otp.expiresAt < new Date() || otp.attempts >= MAX_ATTEMPTS) return false;

  const expected = Buffer.from(otp.codeHash, "hex");
  const actual = Buffer.from(hashCode(email, code), "hex");
  const matches = expected.length === actual.length && timingSafeEqual(expected, actual);

  if (!matches) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    return false;
  }

  await prisma.otpCode.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
  return true;
}
