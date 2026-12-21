import type { Metadata } from "next";

export const metadata: Metadata = { title: "My plans" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
