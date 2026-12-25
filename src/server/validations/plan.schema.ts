import { z } from "zod";
import {
  PLAN_LIMITS,
  ageError,
  cityError,
  descriptionError,
  photosError,
  titleError,
  venueError,
} from "@/lib/plan-validation";
import { photoSchema } from "@/server/validations/user.schema";

/** A category key from the admin-managed list; the service checks it is an active category. */
const categoryKey = z.string({ error: "Please pick a category" }).trim().min(1, "Please pick a category").max(40);

export const PAYMENT_SPLITS = ["SPLIT_50_50", "I_PAY", "YOU_PAY", "PREFER_NOT_TO_SAY"] as const;

export const MAX_PLAN_PHOTOS = PLAN_LIMITS.PHOTOS_MAX;

/** Trimmed string checked by one of the shared create-plan rules (src/lib/plan-validation.ts). */
const ruled = (check: (value: string) => string | undefined) =>
  z
    // A missing field gets the rule's own "Please add ..." message.
    .string({ error: () => check("") })
    .trim()
    .superRefine((value, ctx) => {
      const message = check(value);
      if (message) ctx.addIssue({ code: "custom", message });
    });

export const createPlanSchema = z.object({
  category: categoryKey,
  title: ruled(titleError),
  description: ruled(descriptionError),
  /** ISO date-time; the client converts its local date + time. */
  startsAt: z.coerce
    .date({ error: "Please pick a date and time" })
    .refine((date) => date.getTime() > Date.now(), "The plan must be in the future")
    // Same limit as the create-plan form: up to a year ahead (+1 day of slack for time zones).
    .refine((date) => date.getTime() < Date.now() + 366 * 24 * 60 * 60 * 1000, "Plans can be at most a year ahead"),
  durationMinutes: z.number().int().min(15).max(24 * 60).optional(),
  venueName: ruled(venueError),
  venueAddress: z.string().trim().max(200).optional(),
  city: ruled(cityError),
  organizerAge: z.number({ error: "Please add your age" }).superRefine((value, ctx) => {
    const message = ageError(value);
    if (message) ctx.addIssue({ code: "custom", message });
  }),
  paymentSplit: z.enum(PAYMENT_SPLITS, { error: "Please pick a payment split" }),
  dressCode: z.string().trim().max(60).optional(),
  photos: z.array(photoSchema, { error: "Please add at least one photo" }).superRefine((photos, ctx) => {
    const message = photosError(photos.length);
    if (message) ctx.addIssue({ code: "custom", message });
  }),
});

/** "DINNER,COFFEE" -> ["DINNER", "COFFEE"] */
const categoryList = z
  .string()
  .optional()
  .transform((value) => (value ? value.split(",").filter(Boolean) : []))
  .pipe(z.array(z.string().max(40)).max(50));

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

/** Home page "Featured Plans": the viewer's local day, as ISO instants (start inclusive, end exclusive). */
export const todayPlansQuerySchema = z
  .object({
    from: z.coerce.date({ error: "Start of day is required" }),
    to: z.coerce.date({ error: "End of day is required" }),
  })
  .refine(({ from, to }) => to > from && to.getTime() - from.getTime() <= 26 * 60 * 60 * 1000, {
    error: "The range must be one day",
  });

export const myPlansQuerySchema = z.object({ tab: z.enum(["active", "previous"]).default("active") });

export const joinRequestSchema = z.object({ message: z.string().trim().max(300).optional() });

export type CreatePlanInput = z.infer<typeof createPlanSchema>;
export type DiscoverQuery = z.infer<typeof discoverQuerySchema>;
export type TodayPlansQuery = z.infer<typeof todayPlansQuerySchema>;
