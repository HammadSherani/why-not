// Grants or removes the admin role. There is deliberately no way to do this from the app.
//   npm run make-admin -- someone@example.com
//   npm run make-admin -- someone@example.com --remove
import { PrismaClient } from "@prisma/client";

const args = process.argv.slice(2);
const email = args.find((arg) => !arg.startsWith("--"))?.toLowerCase();
const remove = args.includes("--remove");

if (!email) {
  console.error("Usage: npm run make-admin -- <email> [--remove]");
  process.exit(1);
}

const prisma = new PrismaClient();
try {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, deletedAt: true } });
  if (!user || user.deletedAt) {
    console.error(`No account with the email ${email}. Sign up in the app first.`);
    process.exitCode = 1;
  } else {
    await prisma.user.update({ where: { id: user.id }, data: { role: remove ? "USER" : "ADMIN" } });
    console.log(remove ? `${email} is no longer an admin.` : `${email} is now an admin. Open /admin in the app.`);
  }
} finally {
  await prisma.$disconnect();
}
