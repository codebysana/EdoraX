import type { GameId } from "../../shared/games/catalog.js";

// What a game has to bring. Everything else (the daily puzzle, the clock, streaks, winners) is shared
// by all games in daily.ts and standings.ts.

/** A whole number from 0 up to, but not including, `max`. */
export type RandomInt = (max: number) => number;

export interface MadePuzzle<P> {
  /** Sent to the browser as it is, so it must never hold the answer. */
  puzzle: P;
  /** Two puzzles with the same key are the same puzzle to a player. */
  key: string;
}

/** `answer` is the answer in its checked shape, safe to store. */
export type AnswerCheck = { ok: true; answer: unknown } | { ok: false; reason: string };

export interface PuzzleGame<P = unknown> {
  id: GameId;
  /** Faster than a person can enter the answer. Such a solve keeps the streak but is not ranked. */
  minSeconds: number;
  /** A new puzzle that is proven solvable, and not one of `avoid` (the recent days). */
  make(input: { day: string; avoid: ReadonlySet<string>; random: RandomInt }): MadePuzzle<P>;
  /** Judges the answer by the rules, never by comparing it with one stored answer. */
  check(puzzle: P, answer: unknown): AnswerCheck;
}
