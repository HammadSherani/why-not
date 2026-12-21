import type { Metadata } from "next";

export const metadata: Metadata = { title: { default: "My profile", template: "%s · WhyNot?" } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
