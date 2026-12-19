import { createElement } from "react";
import type { LucideProps } from "lucide-react";
import { iconFor } from "@/lib/icon-for";

/** Renders an icon by its stored name (admin-managed categories and interests). */
export default function DynamicIcon({ name, ...props }: { name: string | null | undefined } & LucideProps) {
  return createElement(iconFor(name), props);
}
