import { z } from "zod";

/** Treats `KEY=""` in .env as not set, so defaults and fallbacks apply. */
const blank = <T extends z.ZodTypeAny>(schema: T) => z.preprocess((value) => (value === "" ? undefined : value), schema);

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),

  // Signs session and password-reset JWTs and HMACs OTP codes. Generate one with:
  //   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),

  // Email: SMTP (e.g. Gmail) is used when SMTP_USER/SMTP_PASS are set, otherwise Resend.
  // With neither, OTP codes are printed to the server console in development.
  SMTP_HOST: blank(z.string().default("smtp.gmail.com")),
  SMTP_PORT: blank(z.coerce.number().int().default(465)),
  SMTP_USER: blank(z.string().optional()),
  SMTP_PASS: blank(z.string().optional()),
  RESEND_API_KEY: blank(z.string().optional()),
  MAIL_FROM: blank(z.string().optional()),
  /** Where contact-form messages go. Falls back to the admin account's email. */
  SUPPORT_EMAIL: blank(z.string().email().optional()),

  // Cloudinary (image uploads). Upload endpoints return 503 until these are set.
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),

  // Firebase Admin (push notifications). Copy these from the service-account JSON
  // (project_id, client_email, private_key). Push is skipped until all three are set.
  FIREBASE_PROJECT_ID: blank(z.string().optional()),
  FIREBASE_CLIENT_EMAIL: blank(z.string().optional()),
  FIREBASE_PRIVATE_KEY: blank(z.string().optional()),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:", parsed.error.flatten().fieldErrors);
  throw new Error("Invalid environment variables");
}

export const env = parsed.data;
