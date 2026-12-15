import { z } from "zod";
import { nameError } from "@/lib/profile-validation";
import { usernameError } from "@/lib/username";

/** First/last name, with the same rules the forms check while typing (src/lib/profile-validation.ts). */
export const personName = (label: string) =>
  z
    .string()
    .trim()
    .superRefine((value, ctx) => {
      const message = nameError(value, label);
      if (message) ctx.addIssue({ code: "custom", message });
    });

/** Same rules the profile forms check while typing (src/lib/username.ts). */
export const usernameSchema = z
  .string()
  .trim()
  .superRefine((value, ctx) => {
    const message = usernameError(value);
    if (message) ctx.addIssue({ code: "custom", message });
  });

export const usernameQuerySchema = z.object({ username: usernameSchema });

export const photoSchema = z.object({
  url: z.string().url().max(500),
  publicId: z.string().min(1).max(300),
});

export const MAX_GALLERY_PHOTOS = 5;

const optionalLink = z.string().trim().max(200).optional();

// Account creation (with password hashing) lives in the auth signup flow, not here.
export const updateUserSchema = z
  .object({
    firstName: personName("First name"),
    lastName: personName("Last name"),
    username: usernameSchema,
    phone: z.string().trim().max(20),
    gender: z.enum(["MALE", "FEMALE", "OTHER", "PREFER_NOT_TO_SAY"]),
    birthDate: z.coerce.date(),
    bio: z.string().trim().max(500),
    location: z.string().trim().max(100),
    interests: z.array(z.string().trim().min(1).max(40)).max(20),
    socialLinks: z.object({
      instagram: optionalLink,
      tiktok: optionalLink,
      spotify: optionalLink,
      discord: optionalLink,
      website: optionalLink,
    }),
    /** Main profile photo; null removes it. */
    avatar: photoSchema.nullable(),
    /** Gallery photos, in display order (avatar not included). */
    photos: z.array(photoSchema).max(MAX_GALLERY_PHOTOS, `Up to ${MAX_GALLERY_PHOTOS} gallery photos`),
    notifications: z
      .object({
        newMatches: z.boolean(),
        chatMessages: z.boolean(),
        marketing: z.boolean(),
        push: z.boolean(),
      })
      .partial(),
    twoFactorEnabled: z.boolean(),
    profileCompleted: z.boolean(),
  })
  .partial();

export const submitVerificationSchema = z.object({ selfie: photoSchema });

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type PhotoInput = z.infer<typeof photoSchema>;
