import { createElement, forwardRef } from "react";
import type { LucideIcon, LucideProps } from "lucide-react";
import { DynamicIcon as LucideDynamicIcon, type IconName as LucideName } from "lucide-react/dynamic";
import { DEFAULT_ICON, ICONS, isIconName, isLucideName } from "@/lib/icons";

const loaded = new Map<string, LucideIcon>();

/**
 * A component for a Lucide icon picked by name (not in the bundled list). Its SVG is loaded on
 * demand; until then an empty box of the same size holds the space. One component per name,
 * created once, so React keeps the same component between renders.
 */
function lucideIcon(name: string): LucideIcon {
  const existing = loaded.get(name);
  if (existing) return existing;
  const Icon = forwardRef<SVGSVGElement, LucideProps>(function LucideByName(props, ref) {
    const size = props.size ?? 24;
    return createElement(LucideDynamicIcon, {
      ...props,
      ref,
      name: name as LucideName,
      fallback: () => createElement("span", { "aria-hidden": true, style: { display: "inline-block", width: size, height: size } }),
    });
  });
  const component = Icon as unknown as LucideIcon;
  loaded.set(name, component);
  return component;
}

/** The icon component for a stored category/interest icon name. Unknown names fall back to Sparkles. */
export function iconFor(name: string | null | undefined): LucideIcon {
  if (name && isIconName(name)) return ICONS[name];
  if (name && isLucideName(name)) return lucideIcon(name);
  return ICONS[DEFAULT_ICON];
}
