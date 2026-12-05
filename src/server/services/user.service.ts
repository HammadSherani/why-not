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

const notDeleted = { deletedAt: null } satisfies Prisma.UserWhereInput;

export const userService = {
  list() {
    return prisma.user.findMany({
      where: notDeleted,
      select: publicUserSelect,
      orderBy: { createdAt: "desc" },
    });
  },

  getById(id: string) {
    return prisma.user.findFirst({ where: { id, ...notDeleted }, select: publicUserSelect });
  },

  update(id: string, data: UpdateUserInput) {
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
