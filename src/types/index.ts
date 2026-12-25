import type { AdminActionGroup } from "@/lib/admin-actions";
import type { OnboardingStep } from "@/lib/kyc";

export type ApiSuccess<T> = {
  success: true;
  data: T;
};

export type ApiError = {
  success: false;
  error: string;
  /** Machine-readable reason, e.g. EMAIL_NOT_VERIFIED. */
  code?: string;
  issues?: Record<string, string[] | undefined>;
  /** On 429: seconds until the request may be retried. */
  retryAfterSeconds?: number;
};

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export interface Photo {
  url: string;
  publicId: string;
}

export type Gender = "MALE" | "FEMALE" | "OTHER" | "PREFER_NOT_TO_SAY";
export type VerificationStatus = "NONE" | "PENDING" | "VERIFIED" | "REJECTED";

export interface NotificationSettings {
  newMatches: boolean;
  chatMessages: boolean;
  push: boolean;
}

/** GET /api/me */
export interface Me {
  id: string;
  email: string;
  phone: string | null;
  firstName: string;
  lastName: string;
  username: string | null;
  gender: Gender | null;
  birthDate: string | null;
  bio: string | null;
  location: string | null;
  interests: string[];
  socialLinks: Partial<Record<"instagram" | "tiktok" | "spotify" | "discord" | "website", string | null>> | null;
  avatar: Photo | null;
  photos: Photo[];
  verificationStatus: VerificationStatus;
  profileCompleted: boolean;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  notifications: NotificationSettings;
  role: "USER" | "ADMIN";
  createdAt: string;
  /** Where the user is in sign-up; decides which pages they may open. */
  step: OnboardingStep;
  stats: { plansHosted: number; plansJoined: number; connections: number };
}

/** GET /api/me/verification */
export interface VerificationState {
  status: VerificationStatus;
  submittedAt: string | null;
  reviewedAt: string | null;
  rejectReason: string | null;
  rejectNote: string | null;
}

/** A category key from the admin-managed list (GET /api/categories), e.g. "DINNER". */
export type PlanCategory = string;
export type PaymentSplit = "SPLIT_50_50" | "I_PAY" | "YOU_PAY" | "PREFER_NOT_TO_SAY";
export type PlanStatus = "ACTIVE" | "MATCHED" | "CANCELLED" | "COMPLETED";
export type RequestStatus = "PENDING" | "ACCEPTED" | "REJECTED" | "CANCELLED";

/** A plan as anyone may see it (no venue). */
export interface PlanSummary {
  id: string;
  category: PlanCategory;
  title: string;
  description: string;
  startsAt: string;
  durationMinutes: number | null;
  city: string;
  organizerAge: number;
  paymentSplit: PaymentSplit;
  dressCode: string | null;
  photos: Photo[];
  status: PlanStatus;
  createdAt: string;
  organizer: { id: string; firstName: string; avatar: Photo | null; verificationStatus: VerificationStatus };
}

/** A card in the home page's "Featured Plans": today's open plans. */
export interface TodayPlan {
  id: string;
  title: string;
  startsAt: string;
  city: string;
  organizerAge: number;
  paymentSplit: PaymentSplit;
  photo: string | null;
  category: { key: string; name: string; icon: string };
  hostName: string;
}

/** Organizer / matched participant view. */
export interface PlanPrivate extends PlanSummary {
  venueName: string;
  venueAddress: string | null;
}

/** A plan the signed-in user asked to join, for the Requested page. */
export type RequestedState = "PENDING" | "ACCEPTED" | "DECLINED" | "WITHDRAWN" | "CLOSED";
export interface RequestedPlan {
  id: string;
  state: RequestedState;
  requestedAt: string;
  /** Set once accepted: the chat with the organizer. */
  matchId: string | null;
  plan: PlanSummary;
}

/** GET /api/plans/received: a request someone sent to one of your plans. */
export interface ReceivedRequest {
  id: string;
  state: RequestedState;
  requestedAt: string;
  message: string | null;
  /** Set once you accepted: the chat with them. */
  matchId: string | null;
  plan: { id: string; title: string; category: PlanCategory; startsAt: string; city: string; photos: Photo[]; status: PlanStatus };
  requester: JoinRequest["requester"];
}

export interface JoinRequest {
  id: string;
  message: string | null;
  createdAt: string;
  requester: {
    id: string;
    firstName: string;
    lastName: string;
    age: number | null;
    location: string | null;
    avatar: Photo | null;
    verificationStatus: VerificationStatus;
  };
}

/** GET /api/plans/[id] */
export type PlanDetail =
  | {
      role: "organizer";
      plan: PlanPrivate;
      stats: { views: number; likes: number; pending: number; accepted: number };
      requests: JoinRequest[];
    }
  | {
      role: "participant";
      /** No venue when the organizer has blocked you. */
      plan: PlanPrivate | PlanSummary;
      matchId: string;
      /** A block between you and the organizer, by direction. */
      block: "byMe" | "byThem" | null;
    }
  | { role: "viewer"; plan: PlanSummary; myRequestStatus: RequestStatus | null };

export interface ChatUser {
  id: string;
  firstName: string;
  lastName: string;
  avatar: Photo | null;
  verificationStatus: VerificationStatus;
  deleted: boolean;
}

/** GET /api/matches */
export interface Conversation {
  id: string;
  plan: {
    id: string;
    title: string;
    category: PlanCategory;
    startsAt: string;
    status: PlanStatus;
    city: string;
    photos: Photo[];
    /** Where to meet; null when the other person has blocked you. */
    venueName: string | null;
  };
  /** True when you made the plan (you accepted their request). */
  isOrganizer: boolean;
  otherUser: ChatUser;
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
  unreadCount: number;
  /** You blocked them: the chat stays, sending is off until you unblock. */
  blockedByMe: boolean;
  /** They blocked you: you can read the chat but not reply. */
  blockedMe: boolean;
  createdAt: string;
}

export interface SharedPlan {
  id: string;
  organizerId: string;
  title: string;
  startsAt: string;
  venueName: string;
  venueAddress: string | null;
  city: string;
  photos: Photo[];
  status: PlanStatus;
}

/** GET /api/matches/[id]/messages */
export interface ChatMessage {
  id: string;
  senderId: string;
  kind: "TEXT" | "PLAN";
  text: string | null;
  createdAt: string;
  sharedPlan: SharedPlan | null;
}

export type ReportReason =
  | "HARASSMENT"
  | "INAPPROPRIATE_CONTENT"
  | "FAKE_PROFILE"
  | "SPAM"
  | "SAFETY_CONCERN"
  | "OTHER";

/** GET /api/blocks */
export interface BlockedUser {
  id: string;
  firstName: string;
  lastName: string;
  avatar: Photo | null;
  blockedAt: string;
}

/** GET /api/users/[id]: another user's profile. */
export interface UserProfile {
  id: string;
  firstName: string;
  lastName: string;
  username: string | null;
  gender: Gender | null;
  age: number | null;
  bio: string | null;
  location: string | null;
  interests: string[];
  socialLinks: Me["socialLinks"];
  avatar: Photo | null;
  photos: Photo[];
  verificationStatus: VerificationStatus;
  createdAt: string;
  plans: PlanSummary[];
  /** The chat between you two, if you've matched. */
  matchId: string | null;
  /** Plans they have hosted (cancelled ones not counted). */
  stats: { plansHosted: number };
}

export type NotificationType =
  | "KYC_APPROVED"
  | "KYC_REJECTED"
  | "REQUEST_RECEIVED"
  | "REQUEST_ACCEPTED"
  | "REQUEST_DECLINED"
  | "ANNOUNCEMENT"
  | "ACCOUNT_WARNING"
  | "USER_BLOCKED";

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

/** GET /api/me/notifications */
export interface NotificationSummary {
  items: NotificationItem[];
  unread: number;
  unreadMessages: number;
}

/** GET /api/me/notifications/list */
export interface NotificationPage {
  items: NotificationItem[];
  hasMore: boolean;
}

// ─── Admin ────────────────────────────────────────────────────────────────────

export interface AdminStats {
  openReports: number;
  pendingVerifications: number;
  users: number;
  suspended: number;
  activePlans: number;
  matches: number;
}

export interface AdminUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  username: string | null;
  avatar: Photo | null;
  role: "USER" | "ADMIN";
  verificationStatus: VerificationStatus;
  suspendedAt: string | null;
  suspendedReason: string | null;
  deletedAt: string | null;
  createdAt: string;
}

export type ReportStatus = "OPEN" | "REVIEWED" | "WARNED" | "ACTIONED" | "DISMISSED";

/** A person on the reports and chats screens. `href` is null when they have no admin page (deleted, or the admin). */
export interface AdminPerson {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  href: string | null;
  role: "USER" | "ADMIN";
  verificationStatus: VerificationStatus;
  suspendedAt: string | null;
  deletedAt: string | null;
}

export type AdminReportStatus = ReportStatus | "ALL";

/** GET /api/admin/reports */
export interface AdminReportsPage {
  reports: {
    id: string;
    reason: ReportReason;
    details: string | null;
    status: ReportStatus;
    createdAt: string;
    reporter: AdminPerson;
    reportedUser: AdminPerson;
    reportsAgainstUser: number;
  }[];
  total: number;
  page: number;
  pageSize: number;
  counts: Record<AdminReportStatus, number>;
}

export interface AdminChatMessage {
  id: string;
  senderId: string;
  kind: "TEXT" | "PLAN";
  text: string | null;
  sharedPlan: { id: string; title: string } | null;
  createdAt: string;
}

interface ReportSummary {
  id: string;
  reason: ReportReason;
  status: ReportStatus;
  createdAt: string;
}

/** GET /api/admin/reports/[id] */
export interface AdminReportDetail extends ReportSummary {
  details: string | null;
  reviewedAt: string | null;
  resolutionNote: string | null;
  reporter: AdminPerson & { reportsFiled: number };
  reportedUser: AdminPerson;
  /** Other reports about the same person: how many, and the latest few. */
  otherReports: { total: number; items: ReportSummary[] };
  chat: { matchId: string; plan: { id: string; title: string } | null; messages: AdminChatMessage[]; hasOlder: boolean } | null;
}

export type AdminReportAction = "DISMISS" | "REVIEWED" | "WARN" | "SUSPEND";
export type AdminChatStatus = "ALL" | "OPEN";

/** GET /api/admin/chats: only chats attached to a report. */
export interface AdminChatsPage {
  chats: {
    id: string;
    plan: { id: string; title: string } | null;
    organizer: AdminPerson;
    participant: AdminPerson;
    messages: number;
    lastMessageAt: string | null;
    reports: number;
    openReports: number;
    lastReportAt: string;
  }[];
  total: number;
  page: number;
  pageSize: number;
  counts: Record<AdminChatStatus, number>;
}

/** GET /api/admin/chats/[id] */
export interface AdminChatDetail {
  id: string;
  createdAt: string;
  plan: { id: string; title: string } | null;
  organizer: AdminPerson;
  participant: AdminPerson;
  reports: (ReportSummary & { reportedUserId: string })[];
  messages: AdminChatMessage[];
  hasOlder: boolean;
}

export interface AdminKycSubmission {
  id: string;
  selfie: Photo;
  /** True: taken with the live face check. False: taken the plain way. Null: from before the check. */
  liveCheck: boolean | null;
  status: VerificationStatus;
  rejectReason: string | null;
  rejectNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface AdminVerification extends AdminUser {
  selfie: Photo | null;
  photos: Photo[];
  birthDate: string | null;
  updatedAt: string;
  submittedAt: string;
  reviewedAt: string | null;
  rejectReason: string | null;
  rejectNote: string | null;
  /** Earlier submissions, newest first. */
  history: AdminKycSubmission[];
}

export interface AdminUserRow extends AdminUser {
  location: string | null;
  emailVerified: boolean;
  plansCount: number;
  reportsCount: number;
}

export type AdminUserStatus = "ALL" | "VERIFIED" | "PENDING" | "REJECTED" | "UNVERIFIED" | "SUSPENDED";

/** GET /api/admin/users */
export interface AdminUsersPage {
  users: AdminUserRow[];
  total: number;
  page: number;
  pageSize: number;
  counts: Record<AdminUserStatus, number>;
}

export type AdminUserSort = "NEWEST" | "OLDEST" | "NAME_ASC" | "NAME_DESC";
export type AdminUserJoined = "ANY" | "7" | "30" | "90";

export interface AdminTrashRow extends AdminUser {
  location: string | null;
  deletedReason: string | null;
  plansCount: number;
  reportsCount: number;
}

/** "In the last N days" filter used by the admin lists. */
export type AdminWithin = "ANY" | "7" | "30" | "90";

/** Who deleted the account: an admin or the member. */
export type AdminTrashBy = "ALL" | "ADMIN" | "SELF";

export type AdminTrashSort = "DELETED_NEWEST" | "DELETED_OLDEST" | "NAME_ASC" | "NAME_DESC";

/** GET /api/admin/trash */
export interface AdminTrashPage {
  users: AdminTrashRow[];
  total: number;
  page: number;
  pageSize: number;
  counts: Record<AdminTrashBy, number>;
  /** Deleted in the last 7 days. */
  recent: number;
}

/** GET /api/admin/actions */
export interface AdminActionsPage {
  items: {
    id: string;
    action: string;
    target: string;
    targetId: string | null;
    href: string | null;
    note: string | null;
    admin: string;
    createdAt: string;
  }[];
  total: number;
  page: number;
  pageSize: number;
  counts: Record<"ALL" | AdminActionGroup, number>;
}

/** GET /api/admin/users/:id */
export interface AdminUserDetail extends AdminUser {
  phone: string | null;
  gender: "MALE" | "FEMALE" | "OTHER" | "PREFER_NOT_TO_SAY" | null;
  birthDate: string | null;
  bio: string | null;
  location: string | null;
  interests: string[];
  photos: Photo[];
  selfie: Photo | null;
  emailVerified: boolean;
  profileCompleted: boolean;
  updatedAt: string;
  counts: { plans: number; requests: number; matches: number; reportsReceived: number; reportsMade: number };
  /** Every KYC submission, newest first. */
  submissions: AdminKycSubmission[];
  recentPlans: {
    id: string;
    title: string;
    category: string;
    status: "ACTIVE" | "MATCHED" | "CANCELLED" | "COMPLETED";
    startsAt: string;
    createdAt: string;
  }[];
}

/** GET /api/admin/categories */
export interface AdminTaxonomyItem {
  id: string;
  key: string;
  name: string;
  icon: string;
  active: boolean;
  sortOrder: number;
  /** Plans (category) or profiles (interest) using it. */
  usage: number;
}

/* ---------- Admin dashboard ---------- */

export type AdminRange = 7 | 30 | 90;

export interface AdminStatCard {
  value: number;
  /** % change of new items vs the previous period; null when there's nothing to compare with. */
  change: number | null;
  /** New items in the selected period; null when not tracked. */
  added: number | null;
}

export type AdminActivityTone = "green" | "coral" | "blue" | "red" | "gray" | "purple";

export interface AdminActivityItem {
  id: string;
  type: "PLAN" | "USER" | "REQUEST" | "MATCH" | "REPORT";
  /** `href` is null when the account has no admin page (deleted, or the admin). */
  actor: { id: string; name: string; avatarUrl: string | null; href: string | null };
  action: string;
  detail: string;
  status: { label: string; tone: AdminActivityTone };
  at: string;
  href: string;
}

export type AdminActivityType = "ALL" | AdminActivityItem["type"];

/** GET /api/admin/activity */
export interface AdminActivityPage {
  items: AdminActivityItem[];
  total: number;
  page: number;
  pageSize: number;
  counts: Record<AdminActivityType, number>;
}

export interface AdminDashboard {
  cards: {
    totalUsers: AdminStatCard;
    livePlans: AdminStatCard;
    pendingRequests: AdminStatCard;
    verificationRequests: AdminStatCard;
  };
  registrations: { date: string; count: number }[];
  plans: { total: number; live: number; completed: number; cancelled: number };
  activity: AdminActivityItem[];
  alerts: { openReports: number; pendingVerifications: number };
}

export interface AdminPlanRow {
  id: string;
  title: string;
  category: PlanCategory;
  city: string;
  startsAt: string;
  createdAt: string;
  photos: Photo[];
  organizer: { id: string; name: string; avatarUrl: string | null; href: string | null };
  requests: number;
  state: { label: string; tone: AdminActivityTone };
}

export type AdminPlanStatus = "ALL" | "LIVE" | "MATCHED" | "ENDED" | "CANCELLED";
export type AdminPlanSort = "NEWEST" | "OLDEST" | "DATE_ASC" | "DATE_DESC";

/** GET /api/admin/plans */
export interface AdminPlansPage {
  plans: AdminPlanRow[];
  total: number;
  page: number;
  pageSize: number;
  counts: Record<AdminPlanStatus, number>;
}

export type AdminAnnouncementAudience = "ALL" | "VERIFIED" | "PENDING_KYC";

export interface AdminAnnouncement {
  id: string;
  title: string;
  body: string;
  link: string | null;
  sentAt: string;
  recipients: number;
  readCount: number;
}

export type AdminNotificationFilter = "ALL" | "ANNOUNCEMENT" | "KYC" | "PLANS";

export interface AdminNotificationRow {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
  recipient: {
    id: string;
    name: string;
    email: string;
    avatarUrl: string | null;
    href: string | null;
  };
}

export type AdminNotificationRead = "ANY" | "READ" | "UNREAD";

export interface AdminNotificationsPage {
  items: AdminNotificationRow[];
  total: number;
  page: number;
  pageSize: number;
  counts: Record<AdminNotificationFilter, number>;
  /** Of the notifications counted in `counts.ALL`. */
  readCount: number;
}

export interface AdminPlanPerson {
  id: string;
  name: string;
  email: string;
  username: string | null;
  avatarUrl: string | null;
  verificationStatus: VerificationStatus;
}

export interface AdminPlanDetail {
  id: string;
  title: string;
  description: string;
  category: PlanCategory;
  city: string;
  venueName: string;
  venueAddress: string | null;
  startsAt: string;
  durationMinutes: number | null;
  organizerAge: number;
  paymentSplit: PaymentSplit;
  dressCode: string | null;
  photos: Photo[];
  status: PlanStatus;
  viewCount: number;
  createdAt: string;
  updatedAt: string;
  state: { label: string; tone: AdminActivityTone };
  organizer: AdminPlanPerson;
  match: {
    id: string;
    createdAt: string;
    lastMessageAt: string | null;
    lastMessagePreview: string | null;
    messagesCount: number;
    participant: AdminPlanPerson;
  } | null;
  requests: {
    id: string;
    status: RequestStatus;
    message: string | null;
    createdAt: string;
    requester: AdminPlanPerson;
  }[];
  skipsCount: number;
}
