import { z } from "zod";

// Account creation (with password hashing) lives in the auth signup flow, not here.
export const updateUserSchema = z
  .object({
    firstName: z.string().trim().min(1, "First name is required").max(50),
    lastName: z.string().trim().min(1, "Last name is required").max(50),
    username: z
      .string()
      .trim()
      .min(3)
      .max(30)
      .regex(/^[a-zA-Z0-9_.]+$/, "Only letters, numbers, _ and ."),
    phone: z.string().trim().max(20),
    gender: z.enum(["MALE", "FEMALE", "OTHER"]),
    birthDate: z.coerce.date(),
    bio: z.string().trim().max(500),
    location: z.string().trim().max(100),
    interests: z.array(z.string().trim().min(1).max(40)).max(20),
  })
  .partial();

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
