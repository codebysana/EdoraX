// Small text helpers for the daily puzzle pages.

/** 42 becomes "0:42", 3725 becomes "1:02:05". */
export function clockText(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = String(total % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
}

/** 1 becomes "1st", 12 becomes "12th". */
export function placeText(place: number): string {
  const tens = place % 100;
  if (tens >= 11 && tens <= 13) return `${place}th`;
  return `${place}${{ 1: "st", 2: "nd", 3: "rd" }[place % 10] ?? "th"}`;
}

export function countText(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

const DAY = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** "2026-12-27" becomes "Sun 27 Dec". Puzzle days are UTC days, whatever the reader's time zone. */
export function dayText(day: string): string {
  return DAY.format(new Date(`${day}T00:00:00Z`)).replace(",", "");
}

/** True for a real calendar day such as "2026-12-27". A day in a link can be anything. */
export function isDay(text: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text)) && new Date(text).toISOString().startsWith(text);
}

/** The day before or after a puzzle day. */
export function shiftDay(day: string, by: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + by);
  return date.toISOString().slice(0, 10);
}

/** "3 h 20 min" until a moment, or null once it has passed. */
export function untilText(iso: string, now: number): string | null {
  const minutes = Math.ceil((Date.parse(iso) - now) / 60_000);
  if (minutes <= 0) return null;
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}

/** What "Copy my result" puts on the clipboard. It never gives the answer away. */
export function resultText(input: { name: string; day: string; seconds: number; streak: number; url: string }): string {
  const streak = input.streak > 1 ? `, ${input.streak} days in a row` : "";
  return `${input.name}, ${dayText(input.day)}: solved in ${clockText(input.seconds)}${streak}\n${input.url}`;
}
