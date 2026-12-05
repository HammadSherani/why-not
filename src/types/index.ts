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
  createdAt: string;
  stats: { plansHosted: number; plansJoined: number; connections: number };
}
