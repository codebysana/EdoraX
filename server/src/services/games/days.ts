import { PRACTICE_DAYS } from "../../shared/games/catalog.js";
import { dateToDayKey, dayKeyToDate, shiftDayKey } from "../../shared/lib/local-date.js";

// One puzzle day for the whole world: midnight to midnight UTC (5 AM in Pakistan). A local midnight
// would hand the puzzle to some countries hours before others, and a daily winner needs one deadline.

const MINUTE_MS = 60_000;

/** A puzzle started before midnight can still be finished for this long after it. */
export const FINISH_MINUTES = 30;
/** Settling waits a little longer, so an answer sent at the last moment is stored first. */
const SETTLE_MINUTES = FINISH_MINUTES + 1;

export function puzzleDay(now: Date): string {
  return dateToDayKey(now);
}

export function nextPuzzleAt(day: string): Date {
  return dayKeyToDate(shiftDayKey(day, 1));
}

export function acceptsAnswers(day: string, now: Date): boolean {
  return now.getTime() < nextPuzzleAt(day).getTime() + FINISH_MINUTES * MINUTE_MS;
}

/** Nobody can still win this day, so its winners are final and its puzzle is open to practise. */
export function isFinished(day: string, now: Date): boolean {
  return now.getTime() >= nextPuzzleAt(day).getTime() + SETTLE_MINUTES * MINUTE_MS;
}

export function lastFinishedDay(now: Date): string {
  const yesterday = shiftDayKey(puzzleDay(now), -1);
  return isFinished(yesterday, now) ? yesterday : shiftDayKey(yesterday, -1);
}

export function canPractise(day: string, now: Date): boolean {
  const newest = lastFinishedDay(now);
  return day <= newest && day > shiftDayKey(newest, -PRACTICE_DAYS);
}
