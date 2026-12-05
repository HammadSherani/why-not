import { z } from "zod";

const email = z.string().trim().toLowerCase().email("Invalid email address");
const password = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be at most 72 characters") // bcrypt only uses the first 72 bytes
  .regex(/[A-Za-z]/, "Password must contain a letter")
  .regex(/[0-9]/, "Password must contain a number");
const code = z.string().trim().regex(/^\d{6}$/, "Code must be 6 digits");

export const signupSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(50),
  lastName: z.string().trim().min(1, "Last name is required").max(50),
  email,
  phone: z.string().trim().max(20).optional(),
  password,
});

export const loginSchema = z.object({
  /** Email or username. */
  identifier: z.string().trim().min(1, "Email or username is required"),
  password: z.string().min(1, "Password is required"),
  remember: z.boolean().optional(),
});

export const otpPurposeSchema = z.enum(["SIGNUP", "RESET_PASSWORD", "TWO_FACTOR"]);

export const sendOtpSchema = z.object({ email, purpose: otpPurposeSchema });

export const verifyOtpSchema = z.object({ email, purpose: otpPurposeSchema, code, remember: z.boolean().optional() });

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({ resetToken: z.string().min(1), password });

export const changePasswordSchema = z.object({ currentPassword: z.string().min(1), newPassword: password });

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
