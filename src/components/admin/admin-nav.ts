import {
  Bell,
  CalendarDays,
  Flag,
  History,
  House,
  LayoutGrid,
  MessageSquare,
  Trash2,
  UserRound,
  type LucideIcon,
} from "lucide-react";

export type SoonSection = "reports" | "chats";

export interface AdminNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Planned section: the page shows "Coming soon". */
  soon?: SoonSection;
  /** Shows the number of KYC submissions waiting. */
  pendingBadge?: boolean;
}

export const adminNavGroups: { label: string; items: AdminNavItem[] }[] = [
  {
    label: "Overview",
    items: [{ label: "Dashboard", href: "/admin", icon: House }],
  },
  {
    label: "Manage",
    items: [
      { label: "Users", href: "/admin/users", icon: UserRound, pendingBadge: true },
      { label: "Categories", href: "/admin/categories", icon: LayoutGrid },
      { label: "Plans", href: "/admin/plans", icon: CalendarDays },
      { label: "Notifications", href: "/admin/notifications", icon: Bell },
      { label: "Audit Logs", href: "/admin/audit-logs", icon: History },
      { label: "Trash", href: "/admin/trash", icon: Trash2 },
    ],
  },
  {
    label: "Coming soon",
    items: [
      { label: "Reports & Safety", href: "/admin/reports", icon: Flag, soon: "reports" },
      { label: "Chats", href: "/admin/chats", icon: MessageSquare, soon: "chats" },
    ],
  },
];

export const adminNavItems = adminNavGroups.flatMap((group) => group.items);

/** What each planned section will do, shown on its "Coming soon" page. */
export const soonSections: Record<SoonSection, { title: string; icon: LucideIcon; description: string; points: string[] }> = {
  reports: {
    title: "Reports & Safety",
    icon: Flag,
    description: "Review what users report and keep the community safe.",
    points: ["Open, reviewed and dismissed reports", "Recent chat context for each report", "Suspend accounts straight from a report"],
  },
  chats: {
    title: "Chats",
    icon: MessageSquare,
    description: "Chat moderation for matched users.",
    points: ["Look up a conversation from a report", "Spot spam and abuse patterns", "Read-only, with every access logged"],
  },
};

export function activeNavItem(pathname: string) {
  return adminNavItems.find((item) =>
    item.href === "/admin" ? pathname === "/admin" : pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
}
