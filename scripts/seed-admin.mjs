// Creates or updates THE admin account. Why Not? has exactly one admin, and this script is the
// only way to make one (signup can't, and the app has no "make admin" button).
//
//   npm run seed:admin
//
// Reads from .env:
//   ADMIN_EMAIL, ADMIN_PASSWORD           required
//   ADMIN_FIRST_NAME, ADMIN_LAST_NAME     optional (default "Admin" / "WhyNot"), used when creating
//
// Running it again updates the admin's password and signs out old admin sessions.
// If a different account is already the admin, it stops instead of creating a second one.
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";

const namePattern = /^\p{L}[\p{L}\p{M}]*( [\p{L}\p{M}]+)*$/u;
const name = (label) =>
  z.string().trim().min(1).max(50).regex(namePattern, `${label} may only contain letters and spaces`);

const parsed = z
  .object({
    email: z.string({ error: "ADMIN_EMAIL is missing in .env" }).trim().toLowerCase().email("ADMIN_EMAIL is not a valid email"),
    password: z
      .string({ error: "ADMIN_PASSWORD is missing in .env" })
      .min(8, "ADMIN_PASSWORD must be at least 8 characters")
      .max(72, "ADMIN_PASSWORD must be at most 72 characters")
      .regex(/[A-Za-z]/, "ADMIN_PASSWORD must contain a letter")
      .regex(/[0-9]/, "ADMIN_PASSWORD must contain a number"),
    firstName: name("ADMIN_FIRST_NAME").default("Admin"),
    lastName: name("ADMIN_LAST_NAME").default("WhyNot"),
  })
  .safeParse({
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    firstName: process.env.ADMIN_FIRST_NAME || undefined,
    lastName: process.env.ADMIN_LAST_NAME || undefined,
  });

if (!parsed.success) {
  console.error(parsed.error.issues.map((issue) => issue.message).join("\n"));
  process.exit(1);
}

const { email, password, firstName, lastName } = parsed.data;
const prisma = new PrismaClient();

try {
  const otherAdmin = await prisma.user.findFirst({
    where: { role: "ADMIN", email: { not: email } },
    select: { email: true },
  });
  if (otherAdmin) {
    console.error(
      `Another account (${otherAdmin.email}) is already the admin. Why Not? allows only one admin.\n` +
        "Set ADMIN_EMAIL to that address to update it, or remove its admin role in the database first."
    );
    process.exit(1);
  }

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true, deletedAt: true, role: true } });
  if (existing?.deletedAt) {
    console.error("ADMIN_EMAIL belongs to a deleted account and can't be reused.");
    process.exit(1);
  }
  if (existing && existing.role !== "ADMIN") {
    console.error(
      "ADMIN_EMAIL belongs to a normal user account. Use an email that isn't registered in the app."
    );
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  // The admin skips onboarding and KYC, and never appears in the users' KYC queue.
  const adminState = { role: "ADMIN", emailVerified: true, profileCompleted: true, verificationStatus: "VERIFIED" };

  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: { ...adminState, passwordHash, tokenVersion: { increment: 1 } },
    });
    console.log("Admin updated: new password saved and old admin sessions signed out.");
  } else {
    const usernameTaken = await prisma.user.findFirst({
      where: { username: { equals: "admin", mode: "insensitive" } },
      select: { id: true },
    });
    await prisma.user.create({
      data: {
        ...adminState,
        email,
        passwordHash,
        firstName,
        lastName,
        username: usernameTaken ? null : "admin",
        notifications: {},
      },
    });
    console.log("Admin created. Sign in on the normal login page; you'll land on /admin.");
  }
} finally {
  await prisma.$disconnect();
}
