import { z } from "zod";
import {
  BIO_MAX,
  birthDateError,
  locationError,
  nameError,
  normalizePhone,
  PHONE_INPUT_MAX,
  phoneError,
} from "@/lib/profile-validation";
import { interestNameError, INTEREST_MAX, INTEREST_NAME_MAX } from "@/lib/profile-interests";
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
/** Optional phone number: "" clears it (stored as null); anything else must be a real number and is stored as "+"/digits only. */
export const phoneSchema = z
  .string({ error: "Mobile number must be text" })
  .trim()
  .max(PHONE_INPUT_MAX, "Mobile number is too long")
  .superRefine((value, ctx) => {
    const message = phoneError(value);
    if (message) ctx.addIssue({ code: "custom", message });
  })
  .transform((value) => (value ? normalizePhone(value) : null));

export const usernameSchema = z
  .string()
  .trim()
  .superRefine((value, ctx) => {
    const message = usernameError(value);
    if (message) ctx.addIssue({ code: "custom", message });
  });

export const usernameQuerySchema = z.object({ username: usernameSchema });

// A full URL, or a path on this site (built-in images such as the demo profiles). The services still
// accept a photo only if it is the user's own Cloudinary upload or one already on their profile.
const SITE_PATH = /^\/(?!\/)[\w./-]+$/;

export const photoSchema = z.object({
  url: z
    .string()
    .max(500)
    .refine((value) => SITE_PATH.test(value) || z.url({ protocol: /^https?$/ }).safeParse(value).success, { error: "Invalid URL" }),
  publicId: z.string().min(1).max(300),
});

export const MAX_GALLERY_PHOTOS = 5;

const optionalLink = z.string().trim().max(200).optional();
const interestName = z.string().trim().max(INTEREST_NAME_MAX).superRefine((value, ctx) => {
  const message = interestNameError(value);
  if (message) ctx.addIssue({ code: "custom", message });
});

// Account creation (with password hashing) lives in the auth signup flow, not here.
export const updateUserSchema = z
  .object({
    firstName: personName("First name"),
    lastName: personName("Last name"),
    username: usernameSchema,
    phone: phoneSchema,
    gender: z.enum(["MALE", "FEMALE", "OTHER", "PREFER_NOT_TO_SAY"]),
    /** "YYYY-MM-DD"; stored as midnight UTC so the day never shifts with the time zone. */
    birthDate: z
      .string({ error: "Date of birth is required" })
      .superRefine((value, context) => {
        const message = birthDateError(value);
        if (message) context.addIssue({ code: "custom", message });
      })
      .transform((value) => new Date(`${value.slice(0, 10)}T00:00:00Z`)),
    bio: z.string().trim().max(BIO_MAX, `Bio must be at most ${BIO_MAX} characters`),
    location: z
      .string({ error: "Location must be text" })
      .trim()
      .superRefine((value, ctx) => {
        // "" clears it; profile completeness checks for a location separately.
        const message = locationError(value, false);
        if (message) ctx.addIssue({ code: "custom", message });
      }),
    interests: z
      .array(interestName)
      .min(1, "Pick at least one interest")
      .max(INTEREST_MAX, `Choose up to ${INTEREST_MAX} interests`)
      .transform((list) => list.filter((name, index) => list.findIndex((item) => item.toLowerCase() === name.toLowerCase()) === index)),
    socialLinks: z.object({
      instagram: optionalLink,
      tiktok: optionalLink,
      spotify: optionalLink,
      discord: optionalLink,
      website: optionalLink,
    }),
    /** Main profile photo. It can be replaced, not removed: every profile keeps one. */
    avatar: photoSchema.nullable().refine((photo) => photo !== null, "Please keep a main profile photo"),
    /** Gallery photos, in display order (avatar not included). */
    photos: z.array(photoSchema).max(MAX_GALLERY_PHOTOS, `Up to ${MAX_GALLERY_PHOTOS} gallery photos`),
    notifications: z
      .object({
        newMatches: z.boolean(),
        chatMessages: z.boolean(),
        push: z.boolean(),
      })
      .partial(),
    twoFactorEnabled: z.boolean(),
  })
  .partial();

export const submitVerificationSchema = z.object({
  selfie: photoSchema,
  /** Whether the selfie came from the live face check. A hint for the reviewer only. */
  liveCheck: z.boolean({ error: "liveCheck must be true or false" }).optional(),
});

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type PhotoInput = z.infer<typeof photoSchema>;
