// GENERATED from server/src/shared — do not edit here. Run `pnpm sync-shared` in server/.
import type { PuzzleLevel } from "./level";

// The rules of Cable Run: draw one cable from the first plug to the last. It passes the plugs in
// order, covers every tile once, and leaves a one-way tile in the direction of its arrow.
// The board and the server both use this file.

export type CableDirection = "up" | "right" | "down" | "left";
export const CABLE_DIRECTIONS: readonly CableDirection[] = ["up", "right", "down", "left"];

export interface CableRunPuzzle {
  /** Tiles along one side. Tiles are counted row by row from 0. */
  size: number;
  /** The tiles with plugs, in the order the cable must reach them. */
  plugs: number[];
  oneWay: { tile: number; direction: CableDirection }[];
  level: PuzzleLevel;
}

export interface CableRunAnswer {
  /** Every tile in the order the cable covers it. */
  path: number[];
}

const MOVES: Readonly<Record<CableDirection, readonly [number, number]>> = { up: [-1, 0], right: [0, 1], down: [1, 0], left: [0, -1] };

/** The next tile in a direction, or null at the edge. */
export function tileTowards(size: number, tile: number, direction: CableDirection): number | null {
  const [rows, columns] = MOVES[direction];
  const row = Math.floor(tile / size) + rows;
  const column = (tile % size) + columns;
  return row < 0 || row >= size || column < 0 || column >= size ? null : row * size + column;
}

export function directionTo(size: number, from: number, to: number): CableDirection | null {
  return CABLE_DIRECTIONS.find((direction) => tileTowards(size, from, direction) === to) ?? null;
}

/** Why the cable cannot go from the end of `path` to `to`, or null when it can. */
export function cableStepProblem(puzzle: CableRunPuzzle, path: readonly number[], to: number): string | null {
  const from = path[path.length - 1]!;
  const direction = directionTo(puzzle.size, from, to);
  if (!direction) return "The cable moves one tile at a time, not diagonally.";
  if (path.includes(to)) return "The cable cannot cross itself.";
  if (from === puzzle.plugs[puzzle.plugs.length - 1]) return "The cable ends at the last plug.";
  const arrow = puzzle.oneWay.find((entry) => entry.tile === from);
  if (arrow && arrow.direction !== direction) return "Leave a one-way tile in the direction of its arrow.";
  const plug = puzzle.plugs.indexOf(to);
  const reached = puzzle.plugs.filter((tile) => path.includes(tile)).length;
  if (plug > reached) return `Plug ${reached + 1} comes before plug ${plug + 1}.`;
  return null;
}

export type CableCheck = { ok: true } | { ok: false; reason: string };

export function checkCableRun(puzzle: CableRunPuzzle, path: readonly number[]): CableCheck {
  if (path[0] !== puzzle.plugs[0]) return { ok: false, reason: "Start at plug 1." };
  for (let i = 1; i < path.length; i += 1) {
    const reason = cableStepProblem(puzzle, path.slice(0, i), path[i]!);
    if (reason) return { ok: false, reason };
  }
  if (path.length !== puzzle.size * puzzle.size) return { ok: false, reason: "The cable must cover every tile." };
  if (path[path.length - 1] !== puzzle.plugs[puzzle.plugs.length - 1]) return { ok: false, reason: "End at the last plug." };
  return { ok: true };
}
