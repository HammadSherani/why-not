/** Profile field rules shared by the forms (instant feedback) and the API schemas. */

export const NAME_MAX = 50;
export const BIO_MAX = 160;
export const LOCATION_MAX = 100;

// Letters from any language (Latin, Urdu, Arabic...) and single spaces between words. No digits or symbols.
export const NAME_PATTERN = /^\p{L}[\p{L}\p{M}]*( [\p{L}\p{M}]+)*$/u;

/**
 * Cleans a name as it is typed: drops anything that isn't a letter or space, a leading space,
 * and repeated spaces. So "#Ali--  Khan+" becomes "Ali Khan".
 */
export function sanitizeName(value: string) {
  return value
    .replace(/[^\p{L}\p{M} ]/gu, "")
    .replace(/ {2,}/g, " ")
    .replace(/^ /, "");
}

/** WhyNot? is for adults: people meet in person. */
export const MIN_AGE = 18;
const MAX_AGE = 100;

/** "YYYY-MM-DD", `years` ago today: the limits of the date picker. */
export function yearsAgo(years: number) {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear() - years, now.getUTCMonth(), now.getUTCDate())).toISOString().slice(0, 10);
}
export const latestBirthDate = () => yearsAgo(MIN_AGE);
export const earliestBirthDate = () => yearsAgo(MAX_AGE);

/** Checks a date of birth written as "YYYY-MM-DD" (a time after it is ignored). */
export function birthDateError(value: string | Date | null | undefined): string | null {
  const day = (value instanceof Date ? value.toISOString() : (value ?? "")).slice(0, 10);
  if (!day) return "Date of birth is required";
  const date = new Date(`${day}T00:00:00Z`);
  // The round trip rejects days that don't exist, such as 31 February.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day) {
    return "Please enter a valid date of birth";
  }
  if (day > latestBirthDate()) return `You must be at least ${MIN_AGE} years old to use WhyNot?`;
  if (day < earliestBirthDate()) return "Please enter a valid date of birth";
  return null;
}

export function nameError(value: string, label: string): string | null {
  const name = value.trim();
  if (!name) return `${label} is required`;
  if (name.length > NAME_MAX) return `${label} must be at most ${NAME_MAX} characters`;
  if (!NAME_PATTERN.test(name)) return `${label} can only contain letters`;
  return null;
}
