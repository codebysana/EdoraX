// GENERATED from server/src/shared — do not edit here. Run `pnpm sync-shared` in server/.
import { combine, fractionText, isWhole, type Fraction, type MathSign } from "./fraction";
import type { PuzzleLevel } from "./level";

// The rules of Two Dozen, run by the board in the browser and again by the server on the answer.
// An answer is the list of merges, not a typed sum, so there is nothing to parse and any way of
// reaching 24 is accepted.

export const TWO_DOZEN_TARGET = 24;
export const TWO_DOZEN_COUNT = 4;

export interface TwoDozenPuzzle {
  numbers: number[];
  level: PuzzleLevel;
}

/** Merge two tiles. The first four tiles are 0 to 3; the result of merge number i is tile 4 + i. */
export interface TwoDozenStep {
  left: number;
  sign: MathSign;
  right: number;
}

/** What the board sends when four numbers have become one. */
export interface TwoDozenAnswer {
  steps: TwoDozenStep[];
}

export interface TwoDozenTile {
  id: number;
  value: Fraction;
  /** The sum so far, such as "(3 + 1) × 6". */
  text: string;
  /** Tiles made by a merge need brackets when merged again. */
  merged: boolean;
}

export const SIGN_TEXT: Readonly<Record<MathSign, string>> = { "+": "+", "-": "−", "*": "×", "/": "÷" };

export function startTiles(numbers: readonly number[]): TwoDozenTile[] {
  return numbers.map((n, id) => ({ id, value: { n, d: 1 }, text: String(n), merged: false }));
}

export type MergeResult = { ok: true; tiles: TwoDozenTile[] } | { ok: false; reason: string };

const inBrackets = (tile: TwoDozenTile) => (tile.merged ? `(${tile.text})` : tile.text);

export function mergeTiles(tiles: readonly TwoDozenTile[], step: TwoDozenStep, newId: number): MergeResult {
  const left = tiles.find((tile) => tile.id === step.left);
  const right = tiles.find((tile) => tile.id === step.right);
  if (!left || !right || left === right) return { ok: false, reason: "Each number can be used only once." };
  const value = combine(left.value, step.sign, right.value);
  if (!value) return { ok: false, reason: "You cannot divide by zero." };
  const made: TwoDozenTile = {
    id: newId,
    value,
    text: `${inBrackets(left)} ${SIGN_TEXT[step.sign]} ${inBrackets(right)}`,
    merged: true,
  };
  // The new tile takes the place of the second one, where the player's finger already is.
  return { ok: true, tiles: tiles.filter((tile) => tile !== left).map((tile) => (tile === right ? made : tile)) };
}

/** Plays every merge from the start. Stops at the first one that breaks a rule. */
export function replaySteps(numbers: readonly number[], steps: readonly TwoDozenStep[]): MergeResult {
  let tiles = startTiles(numbers);
  for (const [index, step] of steps.entries()) {
    const result = mergeTiles(tiles, step, numbers.length + index);
    if (!result.ok) return result;
    tiles = result.tiles;
  }
  return { ok: true, tiles };
}

export type TwoDozenCheck = { ok: true; text: string } | { ok: false; reason: string };

export function checkTwoDozen(numbers: readonly number[], steps: readonly TwoDozenStep[]): TwoDozenCheck {
  const result = replaySteps(numbers, steps);
  if (!result.ok) return result;
  const last = result.tiles[0];
  if (result.tiles.length !== 1 || !last) return { ok: false, reason: "Use all four numbers." };
  if (!isWhole(last.value, TWO_DOZEN_TARGET)) return { ok: false, reason: `That makes ${fractionText(last.value)}, not ${TWO_DOZEN_TARGET}.` };
  return { ok: true, text: last.text };
}
