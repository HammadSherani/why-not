import type { AdminActivityTone, ReportReason, ReportStatus } from "@/types";

/** User reports: labels shared by the report form, the admin screens and the server. */
export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  HARASSMENT: "Harassment or bullying",
  INAPPROPRIATE_CONTENT: "Inappropriate messages or photos",
  FAKE_PROFILE: "Fake profile",
  SPAM: "Spam or scam",
  SAFETY_CONCERN: "Safety concern",
  OTHER: "Other",
};

/** What the admin decided. */
export const REPORT_STATUS: Record<ReportStatus, { label: string; tone: AdminActivityTone }> = {
  OPEN: { label: "Open", tone: "red" },
  WARNED: { label: "Warned", tone: "purple" },
  ACTIONED: { label: "Suspended", tone: "coral" },
  REVIEWED: { label: "Reviewed", tone: "blue" },
  DISMISSED: { label: "Dismissed", tone: "gray" },
};

export const REPORT_DETAILS_MAX = 1000;
export const REPORT_NOTE_MIN = 3;
export const REPORT_NOTE_MAX = 500;
