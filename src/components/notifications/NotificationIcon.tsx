import { BadgeCheck, Ban, CalendarX2, Heart, Megaphone, ShieldAlert, TriangleAlert, UserPlus, type LucideIcon } from "lucide-react";
import type { NotificationType } from "@/types";

const STYLE: Record<NotificationType, { icon: LucideIcon; className: string }> = {
  KYC_APPROVED: { icon: BadgeCheck, className: "bg-[#e9f9ef] text-[#1f9d55]" },
  KYC_REJECTED: { icon: ShieldAlert, className: "bg-[#fff0ee] text-[#ff5870]" },
  REQUEST_RECEIVED: { icon: UserPlus, className: "bg-[#eef2ff] text-[#4f46e5]" },
  REQUEST_ACCEPTED: { icon: Heart, className: "bg-[#fff0ee] text-[#ff5870]" },
  REQUEST_DECLINED: { icon: CalendarX2, className: "bg-black/[0.06] text-black/60 dark:bg-white/10 dark:text-white/60" },
  ACCOUNT_WARNING: { icon: TriangleAlert, className: "bg-[#fff0ee] text-[#e5364f]" },
  ANNOUNCEMENT: { icon: Megaphone, className: "bg-[#fff4e5] text-[#d97706]" },
  USER_BLOCKED: { icon: Ban, className: "bg-black/[0.06] text-black/60 dark:bg-white/10 dark:text-white/60" },
};

/** Round icon for a notification, coloured by its type. */
export default function NotificationIcon({ type, size = 36 }: { type: NotificationType; size?: number }) {
  const { icon: Icon, className } = STYLE[type] ?? STYLE.ANNOUNCEMENT;
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full ${className}`} style={{ width: size, height: size }}>
      <Icon size={Math.round(size * 0.47)} />
    </span>
  );
}
