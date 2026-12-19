"use client";

import HeaderActions, { useNotifications } from "@/components/layout/HeaderActions";

/** The app header's signed-in controls, on the landing page's dark hero. */
export default function LandingAccountActions() {
  const { notifications, markRead } = useNotifications();
  return <HeaderActions notifications={notifications} onMarkRead={markRead} onDark />;
}
