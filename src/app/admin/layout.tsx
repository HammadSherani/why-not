import { notFound } from "next/navigation";
import { getCurrentUser } from "@/server/auth/session";
import AdminNav from "./AdminNav";

// Checked on the server for every admin page: non-admins get a plain 404 and never see the UI.
// The API routes check the role again on their own.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") notFound();

  return (
    <div className="w-full px-6 pb-12 sm:px-10 lg:px-16 xl:px-24">
      <h1 className="text-3xl font-semibold">Admin</h1>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">Review reports, verify selfies and manage accounts.</p>
      <AdminNav />
      <div className="mt-6">{children}</div>
    </div>
  );
}
