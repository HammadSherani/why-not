/** Username rules, shared by the API schema and the live check on the profile forms. */
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 30;

/** The first broken rule as a user-facing message, or null if the username is well-formed. */
export function usernameError(value: string): string | null {
  const username = value.trim();
  if (!username) return "Username is required";
  if (username.length < USERNAME_MIN) return `Username must be at least ${USERNAME_MIN} characters`;
  if (username.length > USERNAME_MAX) return `Username must be at most ${USERNAME_MAX} characters`;
  if (!/^[A-Za-z0-9_.]+$/.test(username)) return "Only letters, numbers, _ and . are allowed (no spaces)";
  if (username.startsWith(".") || username.endsWith(".")) return "Username can't start or end with a dot";
  if (username.includes("..")) return "Username can't have two dots in a row";
  if (/^[0-9_.]+$/.test(username)) return "Username must contain at least one letter";
  return null;
}
