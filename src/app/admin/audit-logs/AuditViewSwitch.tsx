import Link from "next/link";
import { cn } from "@/lib/utils";

const views = [
  { key: "members", label: "Member activity", href: "/admin/audit-logs" },
  { key: "admin", label: "Admin actions", href: "/admin/audit-logs?view=admin" },
] as const;

export default function AuditViewSwitch({ current }: { current: (typeof views)[number]["key"] }) {
  return (
    <nav aria-label="Audit log" className="mb-5 mt-5 inline-flex gap-1 rounded-xl bg-black/[0.05] p-1 dark:bg-white/[0.06]">
      {views.map(({ key, label, href }) => (
        <Link
          key={key}
          href={href}
          aria-current={key === current ? "page" : undefined}
          className={cn(
            "rounded-lg px-4 py-2 text-[13px] font-medium transition-colors",
            key === current
              ? "bg-white text-black shadow-sm dark:bg-white/15 dark:text-white"
              : "text-black/60 hover:text-black dark:text-white/60 dark:hover:text-white"
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
