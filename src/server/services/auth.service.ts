import { randomUUID } from "crypto";
import { Prisma, type OtpPurpose, type User } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { signToken, verifyToken } from "@/server/auth/jwt";
import { createSession } from "@/server/auth/session";
import { issueOtp, OtpCooldownError, verifyOtp } from "@/server/auth/otp";
import type { LoginInput, SignupInput } from "@/server/validations/auth.schema";
import { equalsText } from "@/server/text-match";

const RESET_TOKEN_TTL = 15 * 60;

// Compared against when the user does not exist, so login timing doesn't reveal which emails are registered.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword(randomUUID()));

export class AuthError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string
  ) {
    super(message);
  }
}

/**
 * A deleted or deactivated account can't sign in, get codes or reset its password.
 * Returns the error to show, or null when the account can be used.
 */
function blockedAccountError(user: Pick<User, "deletedAt" | "deletedReason" | "suspendedAt">) {
  if (user.deletedAt) {
    const selfDeleted = user.deletedReason === "Deleted by user";
    return new AuthError(
      403,
      "ACCOUNT_DELETED",
      selfDeleted
        ? "You deleted this account, so you can't sign in or reset its password. Contact support if you want it restored."
        : "This account has been deleted by an admin, so you can't sign in or reset its password. Contact support if you think this is a mistake."
    );
  }
  if (user.suspendedAt) {
    return new AuthError(
      403,
      "ACCOUNT_SUSPENDED",
      "Your account has been deactivated by the WhyNot? team. Contact support if you think this is a mistake."
    );
  }
  return null;
}

export const authService = {
  /** Creates (or refreshes an unverified) account and emails a SIGNUP code. */
  async signup(input: SignupInput) {
    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing?.emailVerified && !existing.deletedAt) {
      const message =
        existing.verificationStatus === "VERIFIED"
          ? "An account with this email already exists. Please log in."
          : "An account with this email already exists. Log in to complete your profile & verification.";
      throw new AuthError(409, "EMAIL_TAKEN", message);
    }
    if (existing?.deletedAt) {
      const selfDeleted = existing.deletedReason === "Deleted by user";
      throw new AuthError(
        409,
        "EMAIL_UNAVAILABLE",
        selfDeleted
          ? "This account was deleted. Contact support if you want to restore it."
          : "Your account has been deleted by an admin. This email cannot be used."
      );
    }

    const passwordHash = await hashPassword(input.password);
    const data = {
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone || null,
      passwordHash,
    };

    // An unverified leftover account is overwritten, so someone can retry signup with the same email.
    if (existing) {
      await prisma.user.update({ where: { id: existing.id }, data });
    } else {
      try {
        await prisma.user.create({ data: { ...data, email: input.email, notifications: {} } });
      } catch (error) {
        // Two signups with the same email at once (double click, two tabs): the unique index lets one
        // through. The other is treated as a retry of the same unverified signup.
        if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
        const { count } = await prisma.user.updateMany({ where: { email: input.email, emailVerified: false }, data });
        if (count === 0) throw new AuthError(409, "EMAIL_TAKEN", "An account with this email already exists. Please log in.");
      }
    }

    // Submitting signup twice within the cooldown is fine: the code from the first attempt is still valid.
    await issueOtp(input.email, "SIGNUP").catch((error) => {
      if (!(error instanceof OtpCooldownError)) throw error;
    });
    return { email: input.email };
  },

  async login(input: LoginInput) {
    const identifier = input.identifier.toLowerCase();
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: identifier }, { username: equalsText(input.identifier) }],
      },
    });

    const valid = await verifyPassword(input.password, user?.passwordHash ?? (await getDummyHash()));
    if (!user || !valid) {
      throw new AuthError(401, "INVALID_CREDENTIALS", "Incorrect email/username or password");
    }

    const blocked = blockedAccountError(user);
    if (blocked) throw blocked;

    if (!user.emailVerified) {
      await issueOtp(user.email, "SIGNUP").catch(() => {}); // cooldown is fine: a code is already on its way
      throw new AuthError(403, "EMAIL_NOT_VERIFIED", "Please verify your email. We've sent you a code.");
    }

    if (user.twoFactorEnabled) {
      await issueOtp(user.email, "TWO_FACTOR").catch(() => {});
      return { twoFactorRequired: true as const, email: user.email };
    }

    await createSession(user, input.remember);
    return { twoFactorRequired: false as const, user };
  },

  /**
   * Sends a new code. Deleted and deactivated accounts get a clear error instead of a code.
   * (Sign-up already says whether an email is registered, so hiding it here would protect nothing.)
   */
  async sendOtp(email: string, purpose: OtpPurpose) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      if (purpose === "RESET_PASSWORD") {
        throw new AuthError(404, "NO_ACCOUNT", "We couldn't find an account with this email. Check the spelling or sign up.");
      }
      return;
    }
    const blocked = blockedAccountError(user);
    if (blocked) throw blocked;
    if (purpose === "SIGNUP" && user.emailVerified) return;
    await issueOtp(email, purpose);
  },

  /**
   * SIGNUP / TWO_FACTOR: signs the user in.
   * RESET_PASSWORD: returns a short-lived reset token for /api/auth/reset-password.
   */
  async verifyOtp(email: string, purpose: OtpPurpose, code: string, remember = false) {
    const invalid = new AuthError(400, "INVALID_CODE", "The code is invalid or has expired");
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw invalid;
    const blocked = blockedAccountError(user);
    if (blocked) throw blocked;
    if (!(await verifyOtp(email, purpose, code))) throw invalid;

    if (purpose === "RESET_PASSWORD") {
      const resetToken = await signToken({ sub: user.id, tv: user.tokenVersion, typ: "reset" }, RESET_TOKEN_TTL);
      return { resetToken };
    }

    let signedIn: User = user;
    if (purpose === "SIGNUP" && !user.emailVerified) {
      signedIn = await prisma.user.update({ where: { id: user.id }, data: { emailVerified: true } });
    }
    await createSession(signedIn, remember);
    return { user: signedIn };
  },

  /** Sets a new password from a reset token; bumps tokenVersion so every other session is logged out. */
  async resetPassword(resetToken: string, password: string) {
    const payload = await verifyToken(resetToken, "reset");
    const user = payload && (await prisma.user.findUnique({ where: { id: payload.sub } }));
    // tokenVersion check makes the reset token single-use.
    if (!payload || !user || user.tokenVersion !== payload.tv) {
      throw new AuthError(400, "INVALID_RESET_TOKEN", "This reset link has expired. Please start again.");
    }
    const blocked = blockedAccountError(user);
    if (blocked) throw blocked;

    const [updated] = await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: await hashPassword(password), tokenVersion: { increment: 1 }, emailVerified: true },
      }),
      // The logged-out devices stop getting push; this browser signs up again on its next visit.
      prisma.pushDevice.deleteMany({ where: { userId: user.id } }),
    ]);
    await createSession(updated);
    return { user: updated };
  },

  /** Ends every session of this user, on every device: sessions carry tokenVersion, so bumping it voids them. */
  async logoutEverywhere(userId: string) {
    // Signed-out devices should stop getting push notifications too.
    await prisma.$transaction([
      prisma.user.update({ where: { id: userId }, data: { tokenVersion: { increment: 1 } } }),
      prisma.pushDevice.deleteMany({ where: { userId } }),
    ]);
  },

  async changePassword(user: User, currentPassword: string, newPassword: string, keepPushFid?: string) {
    if (!(await verifyPassword(currentPassword, user.passwordHash))) {
      throw new AuthError(400, "INVALID_CREDENTIALS", "Current password is incorrect");
    }
    if (currentPassword === newPassword) {
      throw new AuthError(400, "SAME_PASSWORD", "Your new password must be different from the current one");
    }
    const [updated] = await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: await hashPassword(newPassword), tokenVersion: { increment: 1 } },
      }),
      // The logged-out devices stop getting push; this browser keeps its own.
      prisma.pushDevice.deleteMany({ where: { userId: user.id, ...(keepPushFid ? { fid: { not: keepPushFid } } : {}) } }),
    ]);
    await createSession(updated); // keep this device signed in, others are logged out
  },
};
