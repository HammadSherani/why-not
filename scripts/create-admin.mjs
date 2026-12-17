// Trusted operator-only provisioning. Normal app signup still requires email OTP verification.
// Uses ADMIN_EMAIL and ADMIN_PASSWORD from .env. New accounts also need ADMIN_FIRST_NAME and
// ADMIN_LAST_NAME.
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";

const credentials = z
  .object({
    email: z.string().trim().toLowerCase().email(),
    password: z
      .string()
      .min(8, "ADMIN_PASSWORD must be at least 8 characters")
      .max(72, "ADMIN_PASSWORD must be at most 72 characters")
      .regex(/[A-Za-z]/, "ADMIN_PASSWORD must contain a letter")
      .regex(/[0-9]/, "ADMIN_PASSWORD must contain a number"),
  })
  .safeParse({
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });

if (!credentials.success) {
  console.error(credentials.error.issues.map((issue) => issue.message).join("\n"));
  process.exit(1);
}

const { email, password } = credentials.data;
const firstName = process.env.ADMIN_FIRST_NAME?.trim();
const lastName = process.env.ADMIN_LAST_NAME?.trim();
const namePattern = /^\p{L}[\p{L}\p{M}]*( [\p{L}\p{M}]+)*$/u;

function isValidName(value) {
  return value && value.length <= 50 && namePattern.test(value);
}

const prisma = new PrismaClient();
try {
  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true, deletedAt: true },
  });

  if (existing?.deletedAt) {
    console.error("This email belongs to a deleted account and cannot be reused.");
    process.exitCode = 1;
  } else {
    const passwordHash = await bcrypt.hash(password, 12);

    if (existing) {
      await prisma.user.update({
        where: { id: existing.id },
        data: {
          passwordHash,
          role: "ADMIN",
          emailVerified: true,
          tokenVersion: { increment: 1 },
        },
      });
      console.log("Admin account updated and verified; existing sessions were signed out.");
    } else if (!isValidName(firstName) || !isValidName(lastName)) {
      console.error(
        "For a new account, set valid ADMIN_FIRST_NAME and ADMIN_LAST_NAME values in .env."
      );
      process.exitCode = 1;
    } else {
      await prisma.user.create({
        data: {
          email,
          passwordHash,
          firstName,
          lastName,
          role: "ADMIN",
          emailVerified: true,
          notifications: {},
        },
      });
      console.log("Admin account created and verified.");
    }
  }
} finally {
  await prisma.$disconnect();
}
