import { z } from "zod";
import { MATH_SIGNS, combine, fraction, isWhole, type Fraction } from "../../shared/games/fraction.js";
import type { PuzzleLevel } from "../../shared/games/level.js";
import { TWO_DOZEN_COUNT, TWO_DOZEN_TARGET, checkTwoDozen, type TwoDozenAnswer, type TwoDozenPuzzle } from "../../shared/games/two-dozen.js";
import type { PuzzleGame } from "./game.js";
import { levelForDay } from "./level.js";
import { shuffled } from "./random.js";

// Two Dozen: the solver that proves a hand works, and the maker that picks one for the day.

const HIGHEST_NUMBER = 9;

/**
 * How many ways of merging the numbers reach 24. Zero means the hand has no answer. The count is
 * also how hard the hand is: the fewer ways, the harder it is to find one.
 */
export function countWays(numbers: readonly number[]): number {
  return ways(numbers.map((n) => fraction(n)!));
}

function ways(values: readonly Fraction[]): number {
  if (values.length === 1) return isWhole(values[0]!, TWO_DOZEN_TARGET) ? 1 : 0;
  let found = 0;
  for (let i = 0; i < values.length; i += 1) {
    for (let j = 0; j < values.length; j += 1) {
      if (i === j) continue;
      const rest = values.filter((_, index) => index !== i && index !== j);
      for (const sign of MATH_SIGNS) {
        // a + b and b + a are one move, not two.
        if ((sign === "+" || sign === "*") && i > j) continue;
        const merged = combine(values[i]!, sign, values[j]!);
        if (merged) found += ways([...rest, merged]);
      }
    }
  }
  return found;
}

/** Every set of `count` numbers from 1 to `highest`, smallest first. */
export function everyHand(highest: number, count = TWO_DOZEN_COUNT, from = 1): number[][] {
  if (count === 0) return [[]];
  const hands: number[][] = [];
  for (let n = from; n <= highest; n += 1) {
    for (const rest of everyHand(highest, count - 1, n)) hands.push([n, ...rest]);
  }
  return hands;
}

let handsByLevel: Record<PuzzleLevel, number[][]> | null = null;

/** Every solvable hand, split into three equal groups by how many ways it has. Worked out once. */
export function solvableHands(): Record<PuzzleLevel, number[][]> {
  if (!handsByLevel) {
    const ranked = everyHand(HIGHEST_NUMBER)
      .map((hand) => ({ hand, count: countWays(hand) }))
      .filter((entry) => entry.count > 0)
      .sort((a, b) => b.count - a.count)
      .map((entry) => entry.hand);
    const third = Math.ceil(ranked.length / 3);
    handsByLevel = { easy: ranked.slice(0, third), medium: ranked.slice(third, 2 * third), hard: ranked.slice(2 * third) };
  }
  return handsByLevel;
}

const answerSchema: z.ZodType<TwoDozenAnswer> = z.object({
  steps: z
    .array(
      z.object({
        left: z.number().int().min(0).max(6),
        sign: z.enum(["+", "-", "*", "/"]),
        right: z.number().int().min(0).max(6),
      })
    )
    .length(TWO_DOZEN_COUNT - 1),
});

export const twoDozen: PuzzleGame<TwoDozenPuzzle> = {
  id: "two-dozen",
  minSeconds: 3,
  make({ day, avoid, random }) {
    const level = levelForDay(day);
    const hands = solvableHands()[level];
    const fresh = hands.filter((hand) => !avoid.has(hand.join("-")));
    const pool = fresh.length > 0 ? fresh : hands;
    const hand = pool[random(pool.length)]!;
    // Shuffled for show; the key is the sorted hand, so the same numbers in another order still count as a repeat.
    return { puzzle: { numbers: shuffled(hand, random), level }, key: hand.join("-") };
  },
  check(puzzle, answer) {
    const parsed = answerSchema.safeParse(answer);
    if (!parsed.success) return { ok: false, reason: "Use all four numbers." };
    const result = checkTwoDozen(puzzle.numbers, parsed.data.steps);
    return result.ok ? { ok: true, answer: parsed.data } : result;
  },
};
