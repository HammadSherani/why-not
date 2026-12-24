import { createElement } from "react";
import type { LucideIcon } from "lucide-react";
import { iconFor } from "@/lib/icon-for";
import { PROFILE_INTERESTS } from "@/lib/profile-interests";
import { cn } from "@/lib/utils";

const iconByName = new Map<string, string>(PROFILE_INTERESTS.map(({ name, icon }) => [name.toLowerCase(), icon]));

/** The icon for an interest: its own for the built-in ones, a shared one (Sparkles) for custom "Other" interests. */
export function interestIcon(name: string): LucideIcon {
  return iconFor(iconByName.get(name.trim().toLowerCase()));
}

/** A read-only interest pill with its icon, for profiles. */
export default function InterestTag({ name, className }: { name: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-[#ff5870]/40 bg-[#ff5870]/10 px-3 py-1 text-xs font-medium text-[#ff5870]",
        className,
      )}
    >
      {createElement(interestIcon(name), { size: 12, "aria-hidden": true, className: "shrink-0" })}
      <span className="[overflow-wrap:anywhere]">{name}</span>
    </span>
  );
}
