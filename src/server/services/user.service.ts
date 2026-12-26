import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { destroyImages, isOwnImage, type UploadKind } from "@/server/cloudinary";
import { isObjectId } from "@/server/errors";
import { publicPlanSelect } from "@/server/services/plan.service";
import { blockedUserIds } from "@/server/services/safety.service";
import { taxonomyService } from "@/server/services/taxonomy.service";
import type { PhotoInput, UpdateUserInput } from "@/server/validations/user.schema";
import { ageFrom } from "@/server/age";
import { onboardingStep } from "@/server/auth/access";
import { isProfileReadyForKyc } from "@/lib/kyc";
import { notifyPlansClosed, waitingRequests } from "@/server/services/plan-closing";
import { equalsText } from "@/server/text-match";

/** Fields other signed-in users may see: never email, phone, passwordHash or settings. */
export const publicUserSelect = {
  id: true,
  firstName: true,
  lastName: true,
  username: true,
  gender: true,
  birthDate: true,
  bio: true,
  location: true,
  interests: true,
  socialLinks: true,
  avatar: true,
  photos: true,
  verificationStatus: true,
  profileCompleted: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

/** The signed-in user's own view: public fields plus private account settings. */
export const meSelect = {
  ...publicUserSelect,
  email: true,
  phone: true,
  emailVerified: true,
  twoFactorEnabled: true,
  notifications: true,
  selfie: true,
  role: true,
} satisfies Prisma.UserSelect;

export class UsernameTakenError extends Error {
  constructor() {
    super("This username is already taken");
  }
}

export class KycNotAllowedError extends Error { }

export class BirthDateLockedError extends Error {
  constructor() {
    super("Your date of birth can't be changed after verification.");
  }
}

export class InvalidPhotoError extends Error {
  constructor() {
    super("Photos must be uploaded through Why Not?");
  }
}

/** `deletedReason` of accounts their owner deleted; anything else was removed by an admin. */
export const SELF_DELETED_REASON = "Deleted by user";

/**
 * Users that are not soft-deleted. On MongoDB, `deletedAt: null` only matches an explicit null,
 * and Prisma leaves unset optional fields out of the document, so "missing" must be matched too.
 */
export const notDeleted = {
  OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }],
} satisfies Prisma.UserWhereInput;

function assertOwnImages(photos: PhotoInput[], userId: string, kind: UploadKind) {
  if (!photos.every((photo) => isOwnImage(photo, userId, kind))) throw new InvalidPhotoError();
}

export const userService = {
  /** True if nobody else has this username (case-insensitive); the user's own counts as free. */
  async isUsernameAvailable(userId: string, username: string) {
    const taken = await prisma.user.findFirst({
      where: { id: { not: userId }, username: equalsText(username) },
      select: { id: true },
    });
    return !taken;
  },

  /** The signed-in user's own profile (includes private settings) and profile-page stats. */
  async getMe(id: string) {
    const [user, plansHosted, plansJoined, connections] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id }, select: meSelect }),
      prisma.plan.count({ where: { organizerId: id, status: { not: "CANCELLED" } } }),
      prisma.match.count({ where: { participantId: id } }),
      prisma.match.count({ where: { OR: [{ organizerId: id }, { participantId: id }] } }),
    ]);
    return { ...user, step: onboardingStep(user), stats: { plansHosted, plansJoined, connections } };
  },

  /**
   * Another user's profile as `viewerId` may see it: null if missing, deleted, suspended or blocked either way.
   * Age instead of birth date; their upcoming plans; and the chat between the two, if any.
   */
  async getPublicProfile(id: string, viewerId: string) {
    if (!isObjectId(id)) return null;
    if (id !== viewerId && (await blockedUserIds(viewerId)).includes(id)) return null;

    const found = await prisma.user.findFirst({
      where: { AND: [{ id }, notDeleted] },
      select: { ...publicUserSelect, suspendedAt: true },
    });
    if (!found) return null;
    const { suspendedAt, ...user } = found;
    if (suspendedAt) return null;

    const activeCategories = await taxonomyService.activeCategoryKeys();
    const [plans, match, plansHosted] = await Promise.all([
      prisma.plan.findMany({
        where: {
          organizerId: id,
          status: "ACTIVE",
          startsAt: { gte: new Date() },
          category: { in: activeCategories },
        },
        select: publicPlanSelect,
        orderBy: { startsAt: "asc" },
        take: 6,
      }),
      prisma.match.findFirst({
        where: {
          OR: [
            { organizerId: viewerId, participantId: id },
            { organizerId: id, participantId: viewerId },
          ],
        },
        select: { id: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.plan.count({ where: { organizerId: id, status: { not: "CANCELLED" } } }),
    ]);

    const { birthDate, ...profile } = user;
    return { ...profile, age: ageFrom(birthDate), plans, matchId: match?.id ?? null, stats: { plansHosted } };
  },

  /** Partial profile/settings update for the signed-in user. Replaced photos are removed from Cloudinary. */
  async update(id: string, input: UpdateUserInput) {
    const { notifications, avatar, photos, ...rest } = input;

    // Uniqueness is enforced here (not by a DB index), see the note on User.username in the schema.
    if (rest.username && !(await userService.isUsernameAvailable(id, rest.username))) {
      throw new UsernameTakenError();
    }
    const before = await prisma.user.findUniqueOrThrow({
      where: { id },
      select: { avatar: true, photos: true, birthDate: true, verificationStatus: true },
    });
    // Photos already on the profile are kept as they are (they may predate the signed upload flow,
    // like the demo profiles); only photos added now must be the user's own uploads.
    const onProfile = new Set(
      [before.avatar, ...before.photos].filter(Boolean).map((photo) => `${photo!.publicId}|${photo!.url}`),
    );
    const newPhotos = [...(avatar ? [avatar] : []), ...(photos ?? [])].filter(
      (photo) => !onProfile.has(`${photo.publicId}|${photo.url}`),
    );
    assertOwnImages(newPhotos, id, "profile");
    // The admin checked the age together with the selfie, so it can't change afterwards.
    const isReviewed = before.verificationStatus === "VERIFIED" || before.verificationStatus === "PENDING";
    if (rest.birthDate && before.birthDate && isReviewed) {
      if (rest.birthDate.getTime() !== before.birthDate.getTime()) {
        throw new BirthDateLockedError();
      }
      delete rest.birthDate;
    }

    const data: Prisma.UserUpdateInput = { ...rest };
    if (avatar !== undefined) data.avatar = avatar ? { set: avatar } : { unset: true };
    if (photos !== undefined) data.photos = { set: photos };
    if (notifications && Object.keys(notifications).length > 0) data.notifications = { update: notifications };

    const updated = await prisma.user.update({ where: { id }, data, select: meSelect });

    // Delete images that are no longer referenced anywhere on the profile.
    const kept = new Set([updated.avatar, ...updated.photos].filter(Boolean).map((photo) => photo!.publicId));
    const removed = [before.avatar, ...before.photos]
      .filter((photo): photo is PhotoInput => !!photo && !kept.has(photo.publicId))
      .map((photo) => photo.publicId);
    await destroyImages(removed);

    return { ...updated, step: onboardingStep(updated) };
  },

  /**
   * Submits (or, after a rejection, resubmits) the KYC selfie: records a new submission, sets the
   * status to PENDING and finishes the setup wizard. Only with a complete basic profile, and not
   * while a submission is pending or already approved.
   */
  async submitVerification(id: string, selfie: PhotoInput, liveCheck = false) {
    assertOwnImages([selfie], id, "selfie");
    const before = await prisma.user.findUniqueOrThrow({
      where: { id },
      select: {
        selfie: true,
        verificationStatus: true,
        firstName: true,
        lastName: true,
        gender: true,
        username: true,
        location: true,
        avatar: true,
        interests: true,
        birthDate: true,
      },
    });
    if (before.verificationStatus === "PENDING") throw new KycNotAllowedError("Your verification is already under review.");
    if (before.verificationStatus === "VERIFIED") throw new KycNotAllowedError("Your identity is already verified.");
    if (!isProfileReadyForKyc(before)) {
      throw new KycNotAllowedError("Please finish your profile before verifying your identity.");
    }

    const [updated] = await prisma.$transaction([
      prisma.user.update({
        where: { id },
        data: { selfie: { set: selfie }, verificationStatus: "PENDING", profileCompleted: true },
        select: meSelect,
      }),
      prisma.kycSubmission.create({ data: { userId: id, selfie, liveCheck, status: "PENDING" } }),
    ]);

    // Earlier submissions keep their selfie as review history. A selfie from before KYC history
    // existed (no submission refers to it) is removed once replaced.
    if (before.selfie && before.selfie.publicId !== selfie.publicId) {
      const kept = await prisma.kycSubmission.count({
        where: { userId: id, selfie: { is: { publicId: before.selfie.publicId } } },
      });
      if (kept === 0) await destroyImages([before.selfie.publicId], "selfie");
    }
    return { ...updated, step: onboardingStep(updated) };
  },

  /** The user's own KYC status: current status and, after a rejection, the reason and note. */
  async verificationStatus(id: string) {
    const [user, latest] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id }, select: { verificationStatus: true } }),
      prisma.kycSubmission.findFirst({
        where: { userId: id },
        orderBy: { createdAt: "desc" },
        select: { rejectReason: true, rejectNote: true, reviewedAt: true, createdAt: true },
      }),
    ]);
    const rejected = user.verificationStatus === "REJECTED";
    return {
      status: user.verificationStatus,
      submittedAt: latest?.createdAt ?? null,
      reviewedAt: latest?.reviewedAt ?? null,
      rejectReason: rejected ? (latest?.rejectReason ?? null) : null,
      rejectNote: rejected ? (latest?.rejectNote ?? null) : null,
    };
  },

  /**
   * Soft-deletes the account (moves it to Trash): marks `deletedAt`, invalidates all sessions,
   * cancels open plans and withdraws pending requests. Profile data and photos stay intact so an
   * admin can restore the account or delete it permanently from Trash.
   */
  async deleteAccount(id: string, reason = SELF_DELETED_REASON) {
    const user = await prisma.user.findUniqueOrThrow({ where: { id }, select: { email: true, deletedAt: true } });
    if (user.deletedAt) return;

    const openPlans = await prisma.plan.findMany({ where: { organizerId: id, status: "ACTIVE" }, select: { id: true } });
    const planIds = openPlans.map((plan) => plan.id);
    const waiting = await waitingRequests(planIds);
    await prisma.$transaction([
      prisma.user.update({
        where: { id },
        data: {
          deletedAt: new Date(),
          deletedReason: reason,
          purgedAt: null,
          tokenVersion: { increment: 1 },
        },
      }),
      prisma.plan.updateMany({ where: { id: { in: planIds } }, data: { status: "CANCELLED" } }),
      prisma.planRequest.updateMany({ where: { planId: { in: planIds }, status: "PENDING" }, data: { status: "REJECTED" } }),
      prisma.planRequest.updateMany({ where: { requesterId: id, status: "PENDING" }, data: { status: "CANCELLED" } }),
      prisma.otpCode.deleteMany({ where: { email: user.email } }),
      prisma.pushDevice.deleteMany({ where: { userId: id } }),
    ]);
    await notifyPlansClosed(waiting);
  },
};
