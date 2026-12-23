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

/** Work waiting for the admin, shown as sidebar badges and in the bell. */
export interface AdminPending {
  kyc: number;
  reports: number;
}

export interface AdminNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Shows how much of this is waiting. */
  badge?: keyof AdminPending;
}

export const adminNavGroups: { label: string; items: AdminNavItem[] }[] = [
  {
    label: "Overview",
    items: [{ label: "Dashboard", href: "/admin", icon: House }],
  },
  {
    label: "Manage",
    items: [
      { label: "Users", href: "/admin/users", icon: UserRound, badge: "kyc" },
      { label: "Categories", href: "/admin/categories", icon: LayoutGrid },
      { label: "Plans", href: "/admin/plans", icon: CalendarDays },
      { label: "Notifications", href: "/admin/notifications", icon: Bell },
      { label: "Audit Logs", href: "/admin/audit-logs", icon: History },
    ],
  },
  {
    label: "Safety",
    items: [
      { label: "Reports & Safety", href: "/admin/reports", icon: Flag, badge: "reports" },
      { label: "Chats", href: "/admin/chats", icon: MessageSquare },
    ],
  },
];

/** Pages opened from the account menu rather than the sidebar. */
export const adminMenuItems: AdminNavItem[] = [{ label: "Trash", href: "/admin/trash", icon: Trash2 }];

export const adminNavItems = adminNavGroups.flatMap((group) => group.items);

export function activeNavItem(pathname: string) {
  return [...adminNavItems, ...adminMenuItems].find((item) =>
    item.href === "/admin" ? pathname === "/admin" : pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
}
