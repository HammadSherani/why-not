import { z } from "zod";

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

export const verificationDecisionSchema = z.object({ decision: z.enum(["APPROVE", "REJECT"]) });

export const usersQuerySchema = z.object({ q: z.string().trim().max(100).optional() });

export const suspendSchema = z.object({ reason: z.string().trim().min(3, "Give a short reason").max(500) });

export type ResolveReportInput = z.infer<typeof resolveReportSchema>;
