/** Everything the admin action log records (shared by the server and the Audit Logs screen). */
export const ADMIN_ACTIONS = {
  KYC_APPROVED: { label: "Approved verification", group: "USERS", tone: "green" },
  KYC_REJECTED: { label: "Rejected verification", group: "USERS", tone: "red" },
  USER_SUSPENDED: { label: "Deactivated account", group: "USERS", tone: "red" },
  USER_REACTIVATED: { label: "Reactivated account", group: "USERS", tone: "green" },
  USER_DELETED: { label: "Moved account to Trash", group: "USERS", tone: "red" },
  USER_RESTORED: { label: "Restored account", group: "USERS", tone: "green" },
  USER_PURGED: { label: "Deleted account permanently", group: "USERS", tone: "red" },
  PLAN_CANCELLED: { label: "Cancelled plan", group: "PLANS", tone: "red" },
  REPORT_DISMISSED: { label: "Dismissed report", group: "SAFETY", tone: "gray" },
  REPORT_REVIEWED: { label: "Reviewed report", group: "SAFETY", tone: "gray" },
  REPORT_WARNED: { label: "Warned user", group: "SAFETY", tone: "coral" },
  REPORT_SUSPENDED: { label: "Closed report: account deactivated", group: "SAFETY", tone: "red" },
  CHAT_VIEWED: { label: "Opened reported chat", group: "SAFETY", tone: "gray" },
  CATEGORY_CREATED: { label: "Added category", group: "CONTENT", tone: "green" },
  CATEGORY_UPDATED: { label: "Edited category", group: "CONTENT", tone: "gray" },
  CATEGORY_DELETED: { label: "Deleted category", group: "CONTENT", tone: "red" },
  CATEGORIES_REORDERED: { label: "Reordered categories", group: "CONTENT", tone: "gray" },
  ANNOUNCEMENT_SENT: { label: "Sent announcement", group: "CONTENT", tone: "blue" },
} as const;

export type AdminActionKey = keyof typeof ADMIN_ACTIONS;
export type AdminActionGroup = (typeof ADMIN_ACTIONS)[AdminActionKey]["group"];
