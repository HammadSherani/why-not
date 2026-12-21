import { z } from "zod";
import { KYC_NOTE_MAX, KYC_REJECT_VALUES } from "@/lib/kyc";
import { REPORT_NOTE_MAX, REPORT_NOTE_MIN } from "@/lib/reports";
import { REPORT_REASONS } from "@/server/validations/chat.schema";

/** "In the last N days" filter shared by the admin lists. */
const withinDays = z.enum(["ANY", "7", "30", "90"]).default("ANY");

const pageNumber = z.coerce.number().int().min(1).max(1000).default(1);
const searchText = z.string().trim().max(100).optional();

export const reportsQuerySchema = z.object({
  status: z.enum(["OPEN", "WARNED", "ACTIONED", "REVIEWED", "DISMISSED", "ALL"]).default("OPEN"),
  /** Name, email or username of either person. */
  q: searchText,
  reason: z.enum(["ALL", ...REPORT_REASONS]).default("ALL"),
  within: withinDays,
  page: pageNumber,
});

export type ReportsQuery = z.infer<typeof reportsQuerySchema>;

/**
 * DISMISS: nothing wrong. REVIEWED: looked at, no action needed now.
 * WARN: send the reported user a warning. SUSPEND: suspend them (and close their other open reports).
 * The note is shown to the reported user for WARN and SUSPEND, and is internal otherwise.
 */
export const resolveReportSchema = z
  .object({
    action: z.enum(["DISMISS", "REVIEWED", "WARN", "SUSPEND"]),
    note: z.string().trim().max(REPORT_NOTE_MAX, `Keep it under ${REPORT_NOTE_MAX} characters`).optional(),
  })
  .refine(({ action, note }) => (action !== "WARN" && action !== "SUSPEND") || (note?.length ?? 0) >= REPORT_NOTE_MIN, {
    message: "Tell the user why (at least 3 characters)",
    path: ["note"],
  });

/** Chats attached to a report. OPEN: with a report still waiting. */
export const adminChatsQuerySchema = z.object({
  status: z.enum(["ALL", "OPEN"]).default("ALL"),
  q: searchText,
  page: pageNumber,
});

export type AdminChatsQuery = z.infer<typeof adminChatsQuerySchema>;

export const chatMessagesQuerySchema = z.object({ before: z.coerce.date().optional() });

export type ChatMessagesQuery = z.infer<typeof chatMessagesQuerySchema>;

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
  /** Who deleted the account. */
  by: z.enum(["ALL", "ADMIN", "SELF"]).default("ALL"),
  /** Deleted in the last N days. */
  within: withinDays,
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

export const activityQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  type: z.enum(["ALL", "PLAN", "USER", "REQUEST", "MATCH", "REPORT"]).default("ALL"),
  within: withinDays,
  page: z.coerce.number().int().min(1).max(500).default(1),
});

export type ActivityQuery = z.infer<typeof activityQuerySchema>;

export const adminActionsQuerySchema = z.object({
  q: searchText,
  group: z.enum(["ALL", "USERS", "PLANS", "SAFETY", "CONTENT"]).default("ALL"),
  within: withinDays,
  page: pageNumber,
});

export type AdminActionsQuery = z.infer<typeof adminActionsQuerySchema>;

/** The reason is shown to the organizer. */
export const cancelPlanSchema = z.object({
  reason: z.string().trim().min(3, "Give a short reason (at least 3 characters)").max(300, "Keep it under 300 characters"),
});

export const adminPlansQuerySchema = z.object({
  status: z.enum(["ALL", "LIVE", "MATCHED", "ENDED", "CANCELLED"]).default("ALL"),
  q: z.string().trim().max(100).optional(),
  /** Category key, or ALL. */
  category: z.string().trim().max(60).default("ALL"),
  sort: z.enum(["NEWEST", "OLDEST", "DATE_ASC", "DATE_DESC"]).default("NEWEST"),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});

export type AdminPlansQuery = z.infer<typeof adminPlansQuerySchema>;

export const adminAnnouncementSchema = z.object({
  audience: z.enum(["ALL", "VERIFIED", "PENDING_KYC"]).default("ALL"),
  title: z.string().trim().min(2, "Add a title (at least 2 characters)").max(80, "Keep title under 80 characters"),
  body: z.string().trim().min(5, "Add a message (at least 5 characters)").max(300, "Keep message under 300 characters"),
  link: z
    .string()
    .trim()
    .max(200, "Keep link under 200 characters")
    .optional()
    .refine((value) => !value || value.startsWith("/"), "Link must start with /"),
});

export type AdminAnnouncementInput = z.infer<typeof adminAnnouncementSchema>;

export const adminNotificationsQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  filter: z.enum(["ALL", "ANNOUNCEMENT", "KYC", "PLANS"]).default("ALL"),
  read: z.enum(["ANY", "READ", "UNREAD"]).default("ANY"),
  within: withinDays,
  page: z.coerce.number().int().min(1).max(1000).default(1),
});

export type AdminNotificationsQuery = z.infer<typeof adminNotificationsQuerySchema>;
