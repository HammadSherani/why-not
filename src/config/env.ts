import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),

  // Signs session and password-reset JWTs and HMACs OTP codes. Generate one with:
  //   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),

  // Email (Resend). Without a key, OTP codes are printed to the server console in development.
  RESEND_API_KEY: z.string().optional(),
  MAIL_FROM: z.string().default("Why Not? <onboarding@resend.dev>"),

  // Cloudinary (image uploads). Upload endpoints return 503 until these are set.
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:", parsed.error.flatten().fieldErrors);
  throw new Error("Invalid environment variables");
}

export const env = parsed.data;
