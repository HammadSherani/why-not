import Image from "next/image";
import type { AdminUser } from "@/types";

/** Avatar, name, email and status chips for admin lists. */
export default function AdminUserCell({ user, label }: { user: AdminUser; label?: string }) {
  const name = `${user.firstName} ${user.lastName}`.trim();
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#ff9472] to-[#ff5870] text-sm font-semibold text-white">
        {user.avatar ? <Image src={user.avatar.url} alt={name} fill sizes="40px" className="object-cover" /> : user.firstName.charAt(0)}
      </span>
      <div className="min-w-0">
        {label && <p className="text-[11px] uppercase tracking-wide text-black/40 dark:text-white/40">{label}</p>}
        <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
          <span className="truncate">{name}</span>
          {user.role === "ADMIN" && <Chip tone="purple">Admin</Chip>}
          {user.verificationStatus === "VERIFIED" && <Chip tone="green">Verified</Chip>}
          {user.suspendedAt && <Chip tone="red">Suspended</Chip>}
          {user.deletedAt && <Chip tone="gray">Deleted</Chip>}
        </p>
        <p className="truncate text-xs text-black/50 dark:text-white/50">
          {user.email}
          {user.username && ` · @${user.username}`}
        </p>
      </div>
    </div>
  );
}

const tones = {
  green: "bg-[#4ade80]/15 text-[#1f9d5c] dark:text-[#4ade80]",
  red: "bg-[#ff5870]/15 text-[#ff5870]",
  purple: "bg-[#6a5cff]/15 text-[#6a5cff] dark:text-[#a5a3ff]",
  gray: "bg-black/10 text-black/60 dark:bg-white/10 dark:text-white/60",
};

export function Chip({ tone, children }: { tone: keyof typeof tones; children: React.ReactNode }) {
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${tones[tone]}`}>{children}</span>;
}
