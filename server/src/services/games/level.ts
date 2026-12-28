import type { PuzzleLevel } from "../../shared/games/level.js";
import { dayKeyToDate } from "../../shared/lib/local-date.js";

// Every game is easy at the start of the week and hard at the weekend. Index 0 is Sunday.
const LEVEL_BY_WEEKDAY: readonly PuzzleLevel[] = ["hard", "easy", "easy", "medium", "medium", "medium", "hard"];

export function levelForDay(day: string): PuzzleLevel {
  return LEVEL_BY_WEEKDAY[dayKeyToDate(day).getUTCDay()]!;
}
