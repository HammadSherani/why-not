import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { UpdateUserInput } from "@/server/validations/user.schema";

/** Fields safe to send to clients: never passwordHash or tokenVersion. */
export const publicUserSelect = {
  id: true,
  email: true,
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
  phone: true,
  emailVerified: true,
  twoFactorEnabled: true,
  notifications: true,
  selfie: true,
} satisfies Prisma.UserSelect;

export class UsernameTakenError extends Error {
  constructor() {
    super("This username is already taken");
  }
}

/**
 * Users that are not soft-deleted. On MongoDB, `deletedAt: null` only matches an explicit null,
 * and Prisma leaves unset optional fields out of the document, so "missing" must be matched too.
 */
export const notDeleted = {
  OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }],
} satisfies Prisma.UserWhereInput;

export const userService = {
  list() {
    return prisma.user.findMany({
      where: notDeleted,
      select: publicUserSelect,
      orderBy: { createdAt: "desc" },
    });
  },

  /** The signed-in user's own profile (includes private settings). */
  getMe(id: string) {
    return prisma.user.findUniqueOrThrow({ where: { id }, select: meSelect });
  },

  getById(id: string) {
    return prisma.user.findFirst({ where: { AND: [{ id }, notDeleted] }, select: publicUserSelect });
  },

  async update(id: string, data: UpdateUserInput) {
    // Uniqueness is enforced here (not by a DB index), see the note on User.username in the schema.
    if (data.username) {
      const taken = await prisma.user.findFirst({
        where: { id: { not: id }, username: { equals: data.username, mode: "insensitive" } },
        select: { id: true },
      });
      if (taken) throw new UsernameTakenError();
    }
    return prisma.user.update({ where: { id }, data, select: publicUserSelect });
  },

  /** Soft delete: keeps the record (reports, chat history) but hides the account. */
  remove(id: string) {
    return prisma.user.update({
      where: { id },
      data: { deletedAt: new Date() },
      select: { id: true },
    });
  },
};
