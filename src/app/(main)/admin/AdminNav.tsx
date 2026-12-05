"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { label: "Overview", href: "/admin" },
  { label: "Reports", href: "/admin/reports" },
  { label: "Verifications", href: "/admin/verifications" },
  { label: "Users", href: "/admin/users" },
];

export default function AdminNav() {
  const pathname = usePathname();
  return (
    <nav className="mt-6 flex gap-2 overflow-x-auto border-b border-black/10 dark:border-white/10">
      {tabs.map(({ label, href }) => {
        const active = href === "/admin" ? pathname === href : pathname?.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`shrink-0 border-b-2 px-3 pb-2.5 text-sm ${
              active
                ? "border-[#ff5870] font-semibold text-[#ff5870]"
                : "border-transparent text-black/60 hover:text-black dark:text-white/60 dark:hover:text-white"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
