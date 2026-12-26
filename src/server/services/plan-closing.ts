import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { notificationService } from "@/server/services/notification.service";

export interface WaitingRequest {
  requesterId: string;
  title: string;
}

/**
 * People waiting for an answer on these plans. Read this before closing them, then `notifyPlansClosed`.
 * Pass `db` to read inside a transaction.
 */
export async function waitingRequests(
  planIds: string[],
  db: Prisma.TransactionClient = prisma
): Promise<WaitingRequest[]> {
  if (planIds.length === 0) return [];
  const [requests, plans] = await Promise.all([
    db.planRequest.findMany({
      where: { planId: { in: planIds }, status: "PENDING" },
      select: { requesterId: true, planId: true },
    }),
    db.plan.findMany({ where: { id: { in: planIds } }, select: { id: true, title: true } }),
  ]);
  const titleOf = new Map(plans.map((plan) => [plan.id, plan.title]));
  return requests.map(({ requesterId, planId }) => ({ requesterId, title: titleOf.get(planId) ?? "A plan" }));
}

/** Tells each of them the plan is off, without saying why (it may be a moderation decision). */
export async function notifyPlansClosed(waiting: WaitingRequest[]) {
  await Promise.all(
    waiting.map(({ requesterId, title }) =>
      notificationService.createSafely({
        userId: requesterId,
        type: "REQUEST_DECLINED",
        title: "Plan cancelled",
        body: `"${title}" was cancelled, so your request is closed. There are more plans waiting.`,
        link: "/discover",
      })
    )
  );
}
