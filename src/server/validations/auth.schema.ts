import { z } from "zod";
import { OTP } from "@/constants";
import { EMAIL_MAX } from "@/lib/profile-validation";
import { personName, phoneSchema } from "@/server/validations/user.schema";

const email = z
  .string({ error: "Email is required" })
  .trim()
  .toLowerCase()
  .max(EMAIL_MAX, `Email must be at most ${EMAIL_MAX} characters`)
  .email("Invalid email address");
const password = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be at most 72 characters") // bcrypt only uses the first 72 bytes
  .regex(/[A-Za-z]/, "Password must contain a letter")
  .regex(/[0-9]/, "Password must contain a number");
const code = z
  .string()
  .trim()
  .regex(new RegExp(`^\\d{${OTP.LENGTH}}$`), `Code must be ${OTP.LENGTH} digits`);

export const signupSchema = z
  .object({
    firstName: personName("First name"),
    lastName: personName("Last name"),
    email,
    phone: phoneSchema.optional(),
    password,
    confirmPassword: z
      .string({ error: "Please confirm your password" })
      .min(1, "Please confirm your password"),
  })
  // Checked on the server too, so a direct API call can't skip the confirmation.
  .refine((input) => input.password === input.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  /** Email or username. */
  identifier: z.string().trim().min(1, "Email or username is required").max(254, "That email or username is too long"),
  password: z.string().min(1, "Password is required").max(200, "That password is too long"),
  remember: z.boolean().optional(),
});

export const otpPurposeSchema = z.enum(["SIGNUP", "RESET_PASSWORD", "TWO_FACTOR"]);

export const sendOtpSchema = z.object({ email, purpose: otpPurposeSchema });

export const verifyOtpSchema = z.object({ email, purpose: otpPurposeSchema, code, remember: z.boolean().optional() });

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({ resetToken: z.string().min(1), password });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: password,
  /** This browser's push ID, so it keeps its notifications while the other devices lose theirs. */
  keepPushFid: z.string().trim().max(512).regex(/^[\w:-]+$/).optional(),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
