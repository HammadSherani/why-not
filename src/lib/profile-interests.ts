export const PROFILE_INTERESTS = [
  { name: "Music", icon: "Music2" },
  { name: "Travel", icon: "Plane" },
  { name: "Sports", icon: "Trophy" },
  { name: "Gym", icon: "Dumbbell" },
  { name: "Games", icon: "Gamepad2" },
  { name: "Movie", icon: "Clapperboard" },
  { name: "Food", icon: "UtensilsCrossed" },
  { name: "Technology", icon: "Cpu" },
  { name: "Art & Design", icon: "Palette" },
] as const;

export const INTEREST_MAX = 20;
export const INTEREST_NAME_MAX = 40;

export function interestNameError(value: string) {
  const name = value.trim();
  if (!name) return "Enter an interest";
  if (name.length > INTEREST_NAME_MAX) return `Interest must be at most ${INTEREST_NAME_MAX} characters`;
  if (!/^[\p{L}\p{N}][\p{L}\p{N} &'-]*$/u.test(name)) return "Use letters, numbers, spaces, &, ' or -";
  return undefined;
}
