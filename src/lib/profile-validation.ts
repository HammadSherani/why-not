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

export function nameError(value: string, label: string): string | null {
  const name = value.trim();
  if (!name) return `${label} is required`;
  if (name.length > NAME_MAX) return `${label} must be at most ${NAME_MAX} characters`;
  if (!NAME_PATTERN.test(name)) return `${label} can only contain letters`;
  return null;
}
