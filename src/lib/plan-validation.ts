/**
 * Create-plan rules, shared by the form (inline errors) and the API schema,
 * so both always agree. Each check takes the trimmed value and returns an
 * error message, or undefined when the value is fine.
 */

export const PLAN_LIMITS = {
  TITLE_MIN: 3,
  TITLE_MAX: 100,
  DESCRIPTION_MIN: 10,
  DESCRIPTION_MAX: 500,
  VENUE_MAX: 120,
  CITY_MAX: 80,
  AGE_MIN: 18,
  AGE_MAX: 100,
  PHOTOS_MIN: 1,
  PHOTOS_MAX: 3,
} as const;

const HAS_LETTER = /\p{L}/u;
const HAS_LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;
/** "Madrid", "New York", "St. John's", "Rawalpindi-Islamabad", "São Paulo" */
const CITY_PATTERN = /^\p{L}[\p{L}\p{M} .'-]*$/u;

const L = PLAN_LIMITS;

export function titleError(value: string) {
  if (!value) return "Please add a title";
  if (value.length < L.TITLE_MIN) return `Title must be at least ${L.TITLE_MIN} characters`;
  if (value.length > L.TITLE_MAX) return `Title can be at most ${L.TITLE_MAX} characters`;
  if (!HAS_LETTER.test(value)) return "Title must contain some letters";
}

export function descriptionError(value: string) {
  if (!value) return "Please add a short description";
  if (value.length < L.DESCRIPTION_MIN) return `Description must be at least ${L.DESCRIPTION_MIN} characters`;
  if (value.length > L.DESCRIPTION_MAX) return `Description can be at most ${L.DESCRIPTION_MAX} characters`;
  if (!HAS_LETTER.test(value)) return "Description must contain some letters";
}

export function venueError(value: string) {
  if (!value) return "Please add the venue";
  if (value.length > L.VENUE_MAX) return `Venue can be at most ${L.VENUE_MAX} characters`;
  if (!HAS_LETTER_OR_DIGIT.test(value)) return "Please enter a real venue name";
}

export function cityError(value: string) {
  if (!value) return "Please add the city";
  if (value.length > L.CITY_MAX) return `City can be at most ${L.CITY_MAX} characters`;
  if (!CITY_PATTERN.test(value)) return "City can only contain letters, spaces, - and '";
}

export function ageError(value: number | null) {
  if (value === null || Number.isNaN(value)) return "Please add your age";
  if (!Number.isInteger(value)) return "Please enter a whole number";
  if (value < L.AGE_MIN) return `You must be ${L.AGE_MIN} or older`;
  if (value > L.AGE_MAX) return "Please enter a real age";
}

export function photosError(count: number) {
  if (count < L.PHOTOS_MIN) return "Please add at least one photo";
  if (count > L.PHOTOS_MAX) return `Up to ${L.PHOTOS_MAX} photos`;
}
