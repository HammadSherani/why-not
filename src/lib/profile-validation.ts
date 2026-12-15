/** Profile field rules shared by the forms (instant feedback) and the API schemas. */

export const NAME_MAX = 50;
export const BIO_MAX = 160;
export const LOCATION_MAX = 100;

// Letters from any language, plus spaces, apostrophes, dots and hyphens inside the name ("Mary-Jane", "O'Neil").
export const NAME_PATTERN = /^\p{L}[\p{L}\p{M}' .-]*$/u;

export function nameError(value: string, label: string): string | null {
  const name = value.trim();
  if (!name) return `${label} is required`;
  if (name.length > NAME_MAX) return `${label} must be at most ${NAME_MAX} characters`;
  if (!NAME_PATTERN.test(name)) return `${label} can only contain letters, spaces, ' and -`;
  return null;
}
