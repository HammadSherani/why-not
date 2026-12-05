import { z } from "zod";
import { photoSchema } from "@/server/validations/user.schema";

export const PLAN_CATEGORIES = [
  "DINNER",
  "COFFEE",
  "HIKING",
  "WINE",
  "SPORTS",
  "MUSIC",
  "PARK",
  "TRAVEL",
  "PICNIC",
  "NIGHTLIFE",
] as const;

export const PAYMENT_SPLITS = ["SPLIT_50_50", "I_PAY", "YOU_PAY", "PREFER_NOT_TO_SAY"] as const;

export const MAX_PLAN_PHOTOS = 3;

export const createPlanSchema = z.object({
  category: z.enum(PLAN_CATEGORIES),
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(100),
  description: z.string().trim().min(1, "Description is required").max(500),
  /** ISO date-time; the client converts its local date + time. */
  startsAt: z.coerce.date().refine((date) => date.getTime() > Date.now(), "The plan must be in the future"),
  durationMinutes: z.number().int().min(15).max(24 * 60).optional(),
  venueName: z.string().trim().min(1, "Venue is required").max(120),
  venueAddress: z.string().trim().max(200).optional(),
  city: z.string().trim().min(1, "City is required").max(80),
  organizerAge: z.number().int().min(18, "You must be 18 or older").max(100),
  paymentSplit: z.enum(PAYMENT_SPLITS),
  dressCode: z.string().trim().max(60).optional(),
  photos: z.array(photoSchema).max(MAX_PLAN_PHOTOS, `Up to ${MAX_PLAN_PHOTOS} photos`).default([]),
});

/** "DINNER,COFFEE" -> ["DINNER", "COFFEE"] */
const categoryList = z
  .string()
  .optional()
  .transform((value) => (value ? value.split(",").filter(Boolean) : []))
  .pipe(z.array(z.enum(PLAN_CATEGORIES)));

/** Query string of GET /api/discover. Date and time-of-day are computed in the viewer's timezone by the client. */
export const discoverQuerySchema = z.object({
  categories: categoryList,
  payment: z.enum(PAYMENT_SPLITS).optional(),
  q: z.string().trim().max(100).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  /** Local hour window, e.g. 5-12 for morning. `tz` is the client's getTimezoneOffset(). */
  hourFrom: z.coerce.number().int().min(0).max(24).optional(),
  hourTo: z.coerce.number().int().min(0).max(24).optional(),
  tz: z.coerce.number().int().min(-840).max(840).default(0),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const myPlansQuerySchema = z.object({ tab: z.enum(["active", "previous"]).default("active") });

export const joinRequestSchema = z.object({ message: z.string().trim().max(300).optional() });

export type CreatePlanInput = z.infer<typeof createPlanSchema>;
export type DiscoverQuery = z.infer<typeof discoverQuerySchema>;
