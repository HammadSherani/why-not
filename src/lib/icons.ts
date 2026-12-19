import {
  Baby,
  Bike,
  BookOpen,
  Camera,
  Car,
  Clapperboard,
  Coffee,
  Cpu,
  Dog,
  Dumbbell,
  Flower2,
  Gamepad2,
  Guitar,
  Heart,
  Leaf,
  Martini,
  Mic2,
  Mountain,
  MoonStar,
  Music2,
  Palette,
  PartyPopper,
  Pizza,
  Plane,
  Sailboat,
  ShoppingBag,
  Sparkles,
  Sun,
  Tent,
  Theater,
  Trees,
  Trophy,
  Tv,
  Utensils,
  UtensilsCrossed,
  Waves,
  Wine,
  type LucideIcon,
} from "lucide-react";

/**
 * The "Popular" icons in the admin picker, bundled with the app. The database stores the name
 * (e.g. "Coffee"), so only add to this list — renaming or removing an entry breaks stored values.
 * Any other Lucide icon can also be picked; those are stored by their kebab-case Lucide name
 * (e.g. "chess-knight") and loaded on demand — see iconFor in src/lib/icon-for.tsx.
 */
export const ICONS = {
  Baby,
  Bike,
  BookOpen,
  Camera,
  Car,
  Clapperboard,
  Coffee,
  Cpu,
  Dog,
  Dumbbell,
  Flower2,
  Gamepad2,
  Guitar,
  Heart,
  Leaf,
  Martini,
  Mic2,
  Mountain,
  MoonStar,
  Music2,
  Palette,
  PartyPopper,
  Pizza,
  Plane,
  Sailboat,
  ShoppingBag,
  Sparkles,
  Sun,
  Tent,
  Theater,
  Trees,
  Trophy,
  Tv,
  Utensils,
  UtensilsCrossed,
  Waves,
  Wine,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;
export const ICON_NAMES = Object.keys(ICONS) as IconName[];
export const DEFAULT_ICON: IconName = "Sparkles";

export const isIconName = (name: string): name is IconName => Object.hasOwn(ICONS, name);

/** A Lucide icon name outside the bundled list, e.g. "chess-knight". */
export const isLucideName = (name: string) => name.length <= 60 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name);

/** What the API accepts as a category/interest icon. */
export const isValidIcon = (name: string) => isIconName(name) || isLucideName(name);
