import { z } from "zod";
import { KYC_NOTE_MAX, KYC_REJECT_VALUES } from "@/lib/kyc";

export const reportsQuerySchema = z.object({
  status: z.enum(["OPEN", "REVIEWED", "ACTIONED", "DISMISSED"]).default("OPEN"),
});

/**
 * DISMISS: nothing wrong. REVIEWED: looked at, no action needed now.
 * SUSPEND: suspend the reported user (and close their other open reports).
 */
export const resolveReportSchema = z.object({
  action: z.enum(["DISMISS", "REVIEWED", "SUSPEND"]),
  note: z.string().trim().max(500).optional(),
});

/** APPROVE, or REJECT with a preset reason (+ optional note) that the user will see. */
export const verificationDecisionSchema = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("APPROVE") }),
  z.object({
    decision: z.literal("REJECT"),
    reason: z.enum(KYC_REJECT_VALUES, { error: "Pick a reason for the rejection" }),
    note: z.string().trim().max(KYC_NOTE_MAX, `Keep the note under ${KYC_NOTE_MAX} characters`).optional(),
  }).refine((input) => input.reason !== "OTHER" || !!input.note, {
    message: "Explain what the user should fix",
    path: ["note"],
  }),
]);

export const verificationsQuerySchema = z.object({
  status: z.enum(["PENDING", "VERIFIED", "REJECTED"]).default("PENDING"),
});

export type VerificationDecisionInput = z.infer<typeof verificationDecisionSchema>;

export const usersQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(["ALL", "VERIFIED", "PENDING", "REJECTED", "UNVERIFIED", "SUSPENDED"]).default("ALL"),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  sort: z.enum(["NEWEST", "OLDEST", "NAME_ASC", "NAME_DESC"]).default("NEWEST"),
  /** Joined in the last N days. */
  joined: z.enum(["ANY", "7", "30", "90"]).default("ANY"),
});

export type UsersQuery = z.infer<typeof usersQuerySchema>;

export const trashQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  sort: z.enum(["DELETED_NEWEST", "DELETED_OLDEST", "NAME_ASC", "NAME_DESC"]).default("DELETED_NEWEST"),
});

export type TrashQuery = z.infer<typeof trashQuerySchema>;

export const suspendSchema = z.object({ reason: z.string().trim().min(3, "Give a short reason").max(500) });

/** Optional reason, sent to the user in the deletion email. */
export const deleteUserSchema = z.object({ reason: z.string().trim().max(500, "Keep it under 500 characters").optional() });

export type ResolveReportInput = z.infer<typeof resolveReportSchema>;

const rangeDays = z.coerce.number().int().refine((days) => [7, 30, 90].includes(days), "Use 7, 30 or 90 days");

/** GET /api/admin/dashboard: `range` drives the card trends, `chart` the sign-up chart. */
export const dashboardQuerySchema = z.object({
  range: rangeDays.default(30),
  chart: rangeDays.default(7),
  /** The viewer's getTimezoneOffset(), so days in the chart are their local days. */
  tz: z.coerce.number().int().min(-840).max(840).default(0),
});

export const activityQuerySchema = z.object({ limit: z.coerce.number().int().min(1).max(100).default(50) });

export const adminPlansQuerySchema = z.object({
  status: z.enum(["LIVE", "MATCHED", "ENDED", "CANCELLED"]).optional(),
  q: z.string().trim().max(100).optional(),
});
