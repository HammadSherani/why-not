import { categories } from "@/lib/categories";
import type { PaymentSplit, PlanCategory, PlanSummary } from "@/types";

/** UI labels ("Dinner") <-> API values ("DINNER"). Category labels come from src/lib/categories.ts. */
export const categoryValue = (label: string) => label.toUpperCase() as PlanCategory;
export const categoryLabel = (value: PlanCategory) =>
  categories.find((category) => category.label.toUpperCase() === value)?.label ?? value;
export const categoryIcon = (value: PlanCategory) =>
  categories.find((category) => category.label.toUpperCase() === value)?.icon;

export const paymentOptions: { value: PaymentSplit; label: string }[] = [
  { value: "SPLIT_50_50", label: "Split 50/50" },
  { value: "I_PAY", label: "I'll Pay" },
  { value: "YOU_PAY", label: "You Pay" },
  { value: "PREFER_NOT_TO_SAY", label: "Prefer not to say" },
];
export const paymentLabel = (value: PaymentSplit) =>
  paymentOptions.find((option) => option.value === value)?.label ?? value;

const FALLBACK_IMAGE = "/assets/sign-up.jpeg";

/** Cover image: first plan photo, else the organizer's photo, else a stock image. */
export function planImage(plan: Pick<PlanSummary, "photos" | "organizer">) {
  return plan.photos[0]?.url ?? plan.organizer.avatar?.url ?? FALLBACK_IMAGE;
}

/** "Friday, 20:30" in the viewer's timezone. */
export function formatPlanWhen(startsAt: string) {
  const date = new Date(startsAt);
  const day = date.toLocaleDateString("en-US", { weekday: "long" });
  const time = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return `${day}, ${time}`;
}

/** "Sat, 24 May 2026, 3:00 PM" */
export function formatPlanDateTime(startsAt: string) {
  return new Date(startsAt).toLocaleString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatDuration(minutes: number | null) {
  if (!minutes) return null;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} hour${hours > 1 ? "s" : ""}`;
}

export function ageFrom(birthDate: string | null) {
  if (!birthDate) return null;
  const born = new Date(birthDate);
  const now = new Date();
  let age = now.getFullYear() - born.getFullYear();
  if (now < new Date(now.getFullYear(), born.getMonth(), born.getDate())) age--;
  return age;
}
