// Removes duplicate plan views (same person counted twice on one plan) so that
// `npm run prisma:push` can create the unique index on plan_views (planId + userId).
// Without that index, two views at the same moment are both counted.
//
//   node --env-file=.env scripts/fix-plan-views.mjs           shows what would change
//   node --env-file=.env scripts/fix-plan-views.mjs --apply   removes the extra rows and fixes viewCount
//
// The oldest row of each pair is kept; the plan's viewCount goes down by the rows removed.
import { PrismaClient } from "@prisma/client";

const APPLY = process.argv.includes("--apply");
const prisma = new PrismaClient();

try {
  const result = await prisma.$runCommandRaw({
    aggregate: "plan_views",
    pipeline: [
      { $sort: { createdAt: 1 } },
      { $group: { _id: { planId: "$planId", userId: "$userId" }, ids: { $push: "$_id" }, n: { $sum: 1 } } },
      { $match: { n: { $gt: 1 } } },
    ],
    cursor: {},
  });
  const groups = result.cursor.firstBatch;
  const extra = groups.reduce((sum, group) => sum + group.n - 1, 0);
  console.log(`Duplicate groups: ${groups.length}, extra rows: ${extra}`);
  if (!groups.length) {
    console.log('Nothing to fix. Run "npm run prisma:push" to create the missing indexes.');
  } else if (!APPLY) {
    console.log("Dry run: nothing changed. Add --apply to remove them.");
  } else {
    const oid = (value) => (typeof value === "string" ? value : value.$oid);
    for (const group of groups) {
      const remove = group.ids.slice(1).map(oid);
      const { count } = await prisma.planView.deleteMany({ where: { id: { in: remove } } });
      const planId = oid(group._id.planId);
      await prisma.plan.updateMany({ where: { id: planId, viewCount: { gte: count } }, data: { viewCount: { decrement: count } } });
    }
    console.log(`Removed ${extra} duplicate row(s). Now run "npm run prisma:push".`);
  }
} finally {
  await prisma.$disconnect();
}
