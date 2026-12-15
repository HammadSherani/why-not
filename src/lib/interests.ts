import {
  Clapperboard,
  Cpu,
  Dumbbell,
  Gamepad2,
  Music2,
  Palette,
  Plane,
  Trophy,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";

/** One list for profile setup and Edit Profile, so an interest picked in one shows up in the other. */
export const INTEREST_OPTIONS: { label: string; icon: LucideIcon }[] = [
  { label: "Music", icon: Music2 },
  { label: "Travel", icon: Plane },
  { label: "Sports", icon: Trophy },
  { label: "Gym", icon: Dumbbell },
  { label: "Games", icon: Gamepad2 },
  { label: "Movie", icon: Clapperboard },
  { label: "Food", icon: UtensilsCrossed },
  { label: "Technology", icon: Cpu },
  { label: "Art & Design", icon: Palette },
];
