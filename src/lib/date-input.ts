/** Pure helpers behind the typeable date/time inputs (src/components/ui/DateTimeInputs.tsx). */

const pad = (value: number) => String(value).padStart(2, "0");

/** "2026-12-15" for a local date. */
export function toIsoDate(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Formats whatever was typed or pasted as DD/MM/YYYY ("5/1" -> "05/01", "15122026" -> "15/12/2026"). */
export function formatDateText(raw: string) {
  const parts = raw.split(/[^\d]+/);
  let day: string, month: string, year: string;
  if (parts.length === 1) {
    const digits = parts[0];
    [day, month, year] = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)];
  } else {
    [day, month = "", year = ""] = [parts[0], parts[1], parts.slice(2).join("")];
    // A separator after one digit means that part is done: "5/" is day 05.
    if (day.length === 1) day = `0${day}`;
    if (month.length === 1 && parts.length > 2) month = `0${month}`;
    // Digits typed past a full part flow into the next one: "15/122" -> "15/12/2".
    if (day.length > 2) [day, month] = [day.slice(0, 2), day.slice(2) + month];
    if (month.length > 2) [month, year] = [month.slice(0, 2), month.slice(2) + year];
    year = year.slice(0, 4);
  }
  let text = day;
  if (month || (parts.length > 1 && day.length === 2)) text += `/${month}`;
  if (year || (parts.length > 2 && month.length === 2)) text += `/${year}`;
  return text;
}

/** "15/12/2026" -> Date, or null if it isn't a real calendar date. */
export function parseDateText(text: string) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!match) return null;
  const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(year, month - 1, day);
  // Rejects 31/02 and friends: JS would roll them over into the next month.
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

export const isoToText = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "");

/** The error for a finished date, or null. */
export function dateProblem(text: string, min?: string, max?: string) {
  const date = parseDateText(text);
  if (!date) return "Enter a real date as DD/MM/YYYY";
  const iso = toIsoDate(date);
  if (min && iso < min) return "Date can't be in the past";
  if (max && iso > max) return `Pick a date before ${isoToText(max)}`;
  return null;
}

export type Period = "AM" | "PM";

/** Formats typed digits as HH:MM ("545" stays "54:5" until clarified, "0545" -> "05:45", "5:4" -> "05:4"). */
export function formatTimeText(raw: string) {
  const parts = raw.split(/[^\d]+/);
  let hours: string, minutes: string;
  if (parts.length === 1) {
    [hours, minutes] = [parts[0].slice(0, 2), parts[0].slice(2, 4)];
  } else {
    hours = parts[0].length === 1 ? `0${parts[0]}` : parts[0].slice(0, 2);
    minutes = parts.slice(1).join("").slice(0, 2);
  }
  return minutes || (parts.length > 1 && hours.length === 2) ? `${hours}:${minutes}` : hours;
}

/** "17:30" -> { text: "05:30", period: "PM" } */
export function from24h(value: string): { text: string; period: Period } | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  return { text: `${pad(hours % 12 || 12)}:${match[2]}`, period: hours >= 12 ? "PM" : "AM" };
}

/**
 * "05:30" + PM -> "17:30". Hours typed as 13-23 or 00 are read as 24-hour time and win over
 * the AM/PM toggle (which then flips to match). Null if not a valid time.
 */
export function to24h(text: string, period: Period): { value: string; period: Period } | null {
  const match = /^(\d{2}):(\d{2})$/.exec(text);
  if (!match) return null;
  const [hours, minutes] = [Number(match[1]), Number(match[2])];
  if (hours > 23 || minutes > 59) return null;
  if (hours === 0 || hours > 12) return { value: `${pad(hours)}:${pad(minutes)}`, period: hours >= 12 ? "PM" : "AM" };
  const h24 = period === "PM" ? (hours % 12) + 12 : hours % 12;
  return { value: `${pad(h24)}:${pad(minutes)}`, period };
}

