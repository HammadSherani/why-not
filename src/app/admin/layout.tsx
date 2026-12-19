import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import { notFound } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/server/auth/session";
import { notDeleted } from "@/server/services/user.service";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap" });

export const metadata: Metadata = { title: "Admin · WhyNot?" };

// Checked on the server for every admin page: non-admins get a plain 404 and never see the UI.
// The API routes check the role again on their own.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") notFound();

  // Sidebar badge + bell. Pages that change it call router.refresh() so this re-runs.
  const pendingKyc = await prisma.user.count({ where: { AND: [notDeleted, { role: "USER", verificationStatus: "PENDING" }] } });

  return (
    <div className={poppins.className}>
      <AdminShell
        user={{ name: `${user.firstName} ${user.lastName}`.trim(), email: user.email, avatarUrl: user.avatar?.url ?? null }}
        pendingKyc={pendingKyc}
      >
        {children}
      </AdminShell>
    </div>
  );
}
