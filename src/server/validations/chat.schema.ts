import { z } from "zod";
import { REPORT_DETAILS_MAX } from "@/lib/reports";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const MAX_MESSAGE_LENGTH = 2000;

export const sendMessageSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("TEXT"),
    text: z.string().trim().min(1, "Message is empty").max(MAX_MESSAGE_LENGTH),
  }),
  z.object({ kind: z.literal("PLAN"), planId: objectId }),
]);

/**
 * GET /api/matches/[id]/messages
 * - `after`: polling; messages at or after this time (the client drops ones it already has).
 * - `before`: older history; the page of messages just before this time.
 * - neither: the latest page.
 */
export const messagesQuerySchema = z.object({
  after: z.coerce.date().optional(),
  before: z.coerce.date().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const REPORT_REASONS = [
  "HARASSMENT",
  "INAPPROPRIATE_CONTENT",
  "FAKE_PROFILE",
  "SPAM",
  "SAFETY_CONCERN",
  "OTHER",
] as const;

export const blockSchema = z.object({ userId: objectId });

export const reportSchema = z.object({
  userId: objectId,
  matchId: objectId.optional(),
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().max(REPORT_DETAILS_MAX).optional(),
});

export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type MessagesQuery = z.infer<typeof messagesQuerySchema>;
export type ReportInput = z.infer<typeof reportSchema>;
