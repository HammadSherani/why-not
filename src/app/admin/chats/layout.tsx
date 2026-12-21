import type { Metadata } from "next";

export const metadata: Metadata = { title: "Reported chats" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
