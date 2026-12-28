import { z } from "zod";
import { CABLE_DIRECTIONS, checkCableRun, directionTo, tileTowards, type CableRunAnswer, type CableRunPuzzle } from "../../shared/games/cable-run.js";
import type { PuzzleLevel } from "../../shared/games/level.js";
import type { PuzzleGame, RandomInt } from "./game.js";
import { levelForDay } from "./level.js";
import { shuffled } from "./random.js";

// Cable Run: draw a random cable over the whole board first, then put the plugs and one-way tiles on
// it. That cable is the proof that the puzzle can be solved; it is not stored and never sent.

/** A random path that covers every tile once. */
export function fullPath(size: number, random: RandomInt): number[] {
  // Start with rows back and forth, then keep re-tying the ends until nothing of it is left:
  // join one end to a neighbour on the path, and cut the loop this makes.
  let path = Array.from({ length: size * size }, (_, i) => {
    const row = Math.floor(i / size);
    return row % 2 === 0 ? i : row * size + (size - 1 - (i % size));
  });
  for (let i = 0; i < size * size * 20; i += 1) {
    if (random(2) === 0) path.reverse();
    const end = path[path.length - 1]!;
    const before = path[path.length - 2]!;
    const neighbours = CABLE_DIRECTIONS.map((direction) => tileTowards(size, end, direction)).filter((tile) => tile !== null && tile !== before);
    const cut = path.indexOf(neighbours[random(neighbours.length)]!);
    path = [...path.slice(0, cut + 1), ...path.slice(cut + 1).reverse()];
  }
  return path;
}

const SHAPE: Readonly<Record<PuzzleLevel, { size: number; plugs: number; oneWay: number }>> = {
  easy: { size: 6, plugs: 10, oneWay: 2 },
  medium: { size: 6, plugs: 8, oneWay: 3 },
  hard: { size: 7, plugs: 9, oneWay: 4 },
};

export function makeCableRun(level: PuzzleLevel, random: RandomInt): { puzzle: CableRunPuzzle; cable: number[] } {
  const { size, plugs, oneWay } = SHAPE[level];
  const path = fullPath(size, random);
  const last = path.length - 1;
  // One plug in each equal stretch of the cable, so no part of the board is left without a clue.
  const places = Array.from({ length: plugs }, (_, i) => {
    if (i === 0) return 0;
    if (i === plugs - 1) return last;
    const stretch = (last - 1) / (plugs - 2);
    const from = 1 + Math.floor((i - 1) * stretch);
    return from + random(1 + Math.floor(i * stretch) - from);
  });
  const free = path.map((_, index) => index).filter((index) => !places.includes(index));
  const arrows = shuffled(free, random)
    .slice(0, oneWay)
    .map((index) => ({ tile: path[index]!, direction: directionTo(size, path[index]!, path[index + 1]!)! }))
    .sort((a, b) => a.tile - b.tile);
  return { puzzle: { size, plugs: places.map((index) => path[index]!), oneWay: arrows, level }, cable: path };
}

const answerSchema: z.ZodType<CableRunAnswer> = z.object({ path: z.array(z.number().int().min(0).max(48)).min(1).max(49) });

export const cableRun: PuzzleGame<CableRunPuzzle> = {
  id: "cable-run",
  minSeconds: 3,
  make({ day, avoid, random }) {
    const level = levelForDay(day);
    for (;;) {
      const { puzzle } = makeCableRun(level, random);
      const key = `${puzzle.plugs.join("-")}|${puzzle.oneWay.map((entry) => `${entry.tile}${entry.direction}`).join("-")}`;
      if (!avoid.has(key)) return { puzzle, key };
    }
  },
  check(puzzle, answer) {
    const parsed = answerSchema.safeParse(answer);
    if (!parsed.success) return { ok: false, reason: "The cable must cover every tile." };
    const result = checkCableRun(puzzle, parsed.data.path);
    return result.ok ? { ok: true, answer: parsed.data } : result;
  },
};
