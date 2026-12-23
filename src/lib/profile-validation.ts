/** Profile field rules shared by the forms (instant feedback) and the API schemas. */

export const NAME_MAX = 50;
export const BIO_MAX = 160;
export const LOCATION_MIN = 2;
export const LOCATION_MAX = 60;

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

/** Phone numbers: international format allowed ("+90 532 123 45 67", "0300-1234567"). */
export const PHONE_MIN_DIGITS = 7;
export const PHONE_MAX_DIGITS = 15; // the E.164 maximum
/** Room for the digits plus a "+" and spaces, dashes or brackets while typing. */
export const PHONE_INPUT_MAX = 22;
export const EMAIL_MAX = 254;

/**
 * Cleans a phone number as it is typed: keeps digits, spaces, dashes and brackets, and a "+" only
 * at the start. So "+92 (300) 123-4567" stays as typed, and "abc+12" becomes "12".
 */
export function sanitizePhone(value: string) {
  const plus = value.trimStart().startsWith("+") ? "+" : "";
  return (plus + value.replace(/[^\d\s()-]/g, "")).replace(/\s{2,}/g, " ").slice(0, PHONE_INPUT_MAX);
}

/** The stored form: "+" (if given) and digits only, e.g. "+905321234567" or "03001234567". */
export function normalizePhone(value: string) {
  const trimmed = value.trim();
  return (trimmed.startsWith("+") ? "+" : "") + trimmed.replace(/\D/g, "");
}

/** Checks a phone number. Empty is fine unless `required`. */
export function phoneError(value: string, required = false): string | null {
  const phone = value.trim();
  if (!phone) return required ? "Mobile number is required" : null;
  if (phone.length > PHONE_INPUT_MAX) return "Mobile number is too long";
  if (!/^\+?[\d\s()-]+$/.test(phone)) return "Use digits only, with an optional + at the start";
  const digits = phone.replace(/\D/g, "").length;
  if (digits < PHONE_MIN_DIGITS) return `Mobile number must have at least ${PHONE_MIN_DIGITS} digits`;
  if (digits > PHONE_MAX_DIGITS) return `Mobile number can have at most ${PHONE_MAX_DIGITS} digits`;
  return null;
}

// A place name: starts with a letter; then letters (any language), spaces and , . - ' between them.
// So "Gulshan-e-Iqbal, Karachi" and "St. John's" pass, "123 street" and "@@@" don't.
const LOCATION_PATTERN = /^\p{L}[\p{L}\p{M} ,.'-]*$/u;
/** The same letter four or more times in a row ("Hyderabaddddd") is a typo or junk, not a place. */
const REPEATED_LETTERS = /(\p{L})\1{3,}/iu;

/** Cleans a location as it is typed: drops digits and symbols, a leading space and repeated spaces. */
export function sanitizeLocation(value: string) {
  return value
    .replace(/[^\p{L}\p{M} ,.'-]/gu, "")
    .replace(/ {2,}/g, " ")
    .replace(/^[ ,.'-]+/, "")
    .slice(0, LOCATION_MAX);
}

/** Checks a city / area. Empty is fine unless `required`. */
export function locationError(value: string, required = true): string | null {
  const location = value.trim();
  if (!location) return required ? "Location is required" : null;
  if (location.length < LOCATION_MIN) return `Location must be at least ${LOCATION_MIN} characters`;
  if (location.length > LOCATION_MAX) return `Location must be at most ${LOCATION_MAX} characters`;
  if (!LOCATION_PATTERN.test(location)) return "Use letters only, e.g. Hyderabad or Gulshan-e-Iqbal, Karachi";
  if (REPEATED_LETTERS.test(location)) return "That doesn't look like a real place. Please check the spelling";
  return null;
}

/** Light email check for instant feedback; the server does the full check. */
export function emailError(value: string): string | null {
  const email = value.trim();
  if (!email) return "Email is required";
  if (email.length > EMAIL_MAX) return `Email must be at most ${EMAIL_MAX} characters`;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return "Please enter a valid email address";
  return null;
}

export function nameError(value: string, label: string): string | null {
  const name = value.trim();
  if (!name) return `${label} is required`;
  if (name.length > NAME_MAX) return `${label} must be at most ${NAME_MAX} characters`;
  if (!NAME_PATTERN.test(name)) return `${label} can only contain letters`;
  return null;
}
