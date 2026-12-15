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
  marketing: boolean;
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
  stats: { plansHosted: number; plansJoined: number; connections: number };
}

export type PlanCategory =
  | "DINNER"
  | "COFFEE"
  | "HIKING"
  | "WINE"
  | "SPORTS"
  | "MUSIC"
  | "PARK"
  | "TRAVEL"
  | "PICNIC"
  | "NIGHTLIFE";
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

/** Organizer / matched participant view. */
export interface PlanPrivate extends PlanSummary {
  venueName: string;
  venueAddress: string | null;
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
  | { role: "participant"; plan: PlanPrivate; matchId: string }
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
  plan: { id: string; title: string; category: PlanCategory; startsAt: string; status: PlanStatus };
  otherUser: ChatUser;
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
  unreadCount: number;
  blockedByMe: boolean;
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
}

export interface NotificationItem {
  type: "REQUEST" | "MATCH";
  /** Request id for REQUEST, match id for MATCH. */
  id: string;
  createdAt: string;
  plan: { id: string; title: string };
  user: { id: string; firstName: string; avatar: Photo | null };
}

/** GET /api/me/notifications */
export interface NotificationSummary {
  items: NotificationItem[];
  unseen: number;
  unreadMessages: number;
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

export type ReportStatus = "OPEN" | "REVIEWED" | "ACTIONED" | "DISMISSED";

export interface AdminReport {
  id: string;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  createdAt: string;
  reviewedAt: string | null;
  resolutionNote: string | null;
  matchId: string | null;
  reporter: AdminUser;
  reportedUser: AdminUser;
  plan: { id: string; title: string } | null;
  reportsAgainstUser: number;
  messages: { id: string; senderId: string; kind: "TEXT" | "PLAN"; text: string | null; createdAt: string }[];
}

export interface AdminVerification extends AdminUser {
  selfie: Photo | null;
  photos: Photo[];
  birthDate: string | null;
  updatedAt: string;
}

export interface AdminUserRow extends AdminUser {
  plansCount: number;
  reportsCount: number;
}
