import { describe, expect, it } from "vitest";
import { combine, fraction, fractionText, isWhole } from "../../../../src/shared/games/fraction.js";
import { checkTwoDozen, replaySteps, type TwoDozenStep } from "../../../../src/shared/games/two-dozen.js";
import { shiftDayKey } from "../../../../src/shared/lib/local-date.js";
import { levelForDay } from "../../../../src/services/games/level.js";
import { countWays, everyHand, solvableHands, twoDozen } from "../../../../src/services/games/two-dozen.js";
import { seeded } from "./seeded.js";

const step = (left: number, sign: TwoDozenStep["sign"], right: number): TwoDozenStep => ({ left, sign, right });

/** A second solver written a different way: it splits the numbers into two groups, never merging in pairs. */
function reachable(numbers: number[]): Set<string> {
  if (numbers.length === 1) return new Set([`${numbers[0]}/1`]);
  const out = new Set<string>();
  for (let mask = 1; mask < (1 << numbers.length) - 1; mask += 1) {
    const left = reachable(numbers.filter((_, i) => mask & (1 << i)));
    const right = reachable(numbers.filter((_, i) => !(mask & (1 << i))));
    for (const a of left) {
      for (const b of right) {
        const [an, ad] = a.split("/").map(Number) as [number, number];
        const [bn, bd] = b.split("/").map(Number) as [number, number];
        const results: Array<[number, number]> = [
          [an * bd + bn * ad, ad * bd],
          [an * bd - bn * ad, ad * bd],
          [an * bn, ad * bd],
          [an * bd, ad * bn],
        ];
        for (const [n, d] of results) {
          const value = fraction(n, d);
          if (value) out.add(`${value.n}/${value.d}`);
        }
      }
    }
  }
  return out;
}

describe("fractions", () => {
  it("stay exact where decimals drift", () => {
    expect(8 / (3 - 8 / 3)).not.toBe(24);
    const inner = combine(fraction(3)!, "-", combine(fraction(8)!, "/", fraction(3)!)!)!;
    expect(isWhole(combine(fraction(8)!, "/", inner)!, 24)).toBe(true);
  });

  it("refuse to divide by zero and keep one form for equal values", () => {
    expect(combine(fraction(5)!, "/", fraction(0)!)).toBeNull();
    expect(fraction(2, -4)).toEqual({ n: -1, d: 2 });
    expect(Object.is(fraction(0, -3)!.n, 0)).toBe(true);
    expect(fractionText(fraction(16, 6)!)).toBe("8/3");
  });
});

describe("the solver", () => {
  it("finds the hands that only work through a fraction", () => {
    for (const hand of [[3, 3, 8, 8], [1, 5, 5, 5], [1, 3, 4, 6], [3, 3, 7, 7], [4, 4, 7, 7]]) {
      expect(countWays(hand), hand.join(" ")).toBeGreaterThan(0);
    }
  });

  it("knows hands with no answer", () => {
    for (const hand of [[1, 1, 1, 1], [1, 1, 1, 2], [9, 9, 9, 9]]) expect(countWays(hand), hand.join(" ")).toBe(0);
  });

  it("agrees with a second solver on every hand from 1 to 9", () => {
    const hands = everyHand(9);
    expect(hands).toHaveLength(495);
    const disagree = hands.filter((hand) => countWays(hand) > 0 !== reachable(hand).has("24/1"));
    expect(disagree).toEqual([]);
    expect(hands.filter((hand) => countWays(hand) > 0)).toHaveLength(404);
  });

  it("matches the known count for the card version, 1 to 13", () => {
    const hands = everyHand(13);
    expect(hands).toHaveLength(1820);
    expect(hands.filter((hand) => countWays(hand) > 0)).toHaveLength(1362);
  });
});

describe("the daily puzzle maker", () => {
  it("makes a solvable puzzle for every day of a year, with no repeat among the avoided ones", () => {
    const random = seeded(7);
    const recent: string[] = [];
    for (let i = 0; i < 365; i += 1) {
      const day = shiftDayKey("2027-01-01", i);
      const made = twoDozen.make({ day, avoid: new Set(recent.slice(-90)), random });
      expect(countWays(made.puzzle.numbers), day).toBeGreaterThan(0);
      expect(made.puzzle.level).toBe(levelForDay(day));
      expect(recent.slice(-90)).not.toContain(made.key);
      recent.push(made.key);
    }
  });

  it("is easy on Monday and hard at the weekend", () => {
    expect(levelForDay("2026-12-28")).toBe("easy");
    expect(levelForDay("2027-01-02")).toBe("hard");
    expect(levelForDay("2027-01-03")).toBe("hard");
    const { easy, hard } = solvableHands();
    expect(Math.min(...easy.map(countWays))).toBeGreaterThan(Math.max(...hard.map(countWays)));
  });

  it("still makes a puzzle when every hand was used recently", () => {
    const all = new Set(Object.values(solvableHands()).flat().map((hand) => hand.join("-")));
    expect(twoDozen.make({ day: "2026-12-28", avoid: all, random: seeded(1) }).puzzle.numbers).toHaveLength(4);
  });
});

describe("checking an answer", () => {
  it("accepts different ways to the same 24", () => {
    // 4 6 1 1: (4 × 6) × (1 × 1), (4 × 6) + (1 − 1), 6 × 4 ÷ 1 ÷ 1
    const numbers = [4, 6, 1, 1];
    const answers = [
      [step(0, "*", 1), step(2, "*", 3), step(4, "*", 5)],
      [step(2, "-", 3), step(0, "*", 1), step(5, "+", 4)],
      [step(1, "*", 0), step(4, "/", 2), step(5, "/", 3)],
    ];
    for (const steps of answers) expect(twoDozen.check({ numbers, level: "easy" }, { steps })).toEqual({ ok: true, answer: { steps } });
  });

  it("accepts an answer that passes through a fraction, and writes it out with brackets", () => {
    const steps = [step(2, "/", 0), step(1, "-", 4), step(3, "/", 5)];
    expect(checkTwoDozen([3, 3, 8, 8], steps)).toEqual({ ok: true, text: "8 ÷ (3 − (8 ÷ 3))" });
  });

  it("says what a wrong answer makes", () => {
    const steps = [step(0, "+", 1), step(4, "+", 2), step(5, "+", 3)];
    expect(checkTwoDozen([4, 6, 1, 1], steps)).toEqual({ ok: false, reason: "That makes 12, not 24." });
  });

  it("refuses a number used twice, a missing number and a division by zero", () => {
    const puzzle = { numbers: [4, 6, 1, 1], level: "easy" as const };
    expect(twoDozen.check(puzzle, { steps: [step(0, "*", 1), step(0, "*", 1), step(5, "*", 2)] })).toMatchObject({ ok: false });
    expect(twoDozen.check(puzzle, { steps: [step(0, "*", 0), step(4, "*", 1), step(5, "*", 2)] })).toMatchObject({ ok: false });
    expect(twoDozen.check(puzzle, { steps: [step(0, "*", 1)] })).toEqual({ ok: false, reason: "Use all four numbers." });
    expect(replaySteps([4, 6, 1, 1], [step(2, "-", 3), step(0, "/", 4)])).toEqual({ ok: false, reason: "You cannot divide by zero." });
  });

  it("refuses anything that is not a list of merges", () => {
    const puzzle = { numbers: [4, 6, 1, 1], level: "easy" as const };
    for (const answer of [null, 24, "24", {}, { steps: "4*6" }, { steps: [1, 2, 3] }, { steps: [step(0, "*", 1), step(2, "*", 3), step(4, "*", 99)] }]) {
      expect(twoDozen.check(puzzle, answer).ok).toBe(false);
    }
  });
});
