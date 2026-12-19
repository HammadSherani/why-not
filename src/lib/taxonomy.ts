/** Rules for admin-managed categories, shared by the admin form and the API. */

export const TAXONOMY_NAME_MIN = 2;
export const TAXONOMY_NAME_MAX = 30;

export function taxonomyNameError(value: string) {
  const name = value.trim();
  if (!name) return "Please add a name";
  if (name.length < TAXONOMY_NAME_MIN) return `Use at least ${TAXONOMY_NAME_MIN} characters`;
  if (name.length > TAXONOMY_NAME_MAX) return `Use at most ${TAXONOMY_NAME_MAX} characters`;
  if (!/^[\p{L}\p{N}][\p{L}\p{N} &'-]*$/u.test(name)) return "Use letters, numbers, spaces, &, ' or -";
  return undefined;
}

/** A category as the app receives it from /api/categories. */
export interface TaxonomyOption {
  id: string;
  key: string;
  name: string;
  icon: string;
  active: boolean;
}
