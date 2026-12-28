import { describe, expect, it } from "vitest";
import { SUDOKU_PEERS, checkSudokuSix, sudokuClashes } from "../../../../src/shared/games/sudoku-six.js";
import { solveSudokuSix } from "../../../../src/shared/games/sudoku-six-solver.js";
import { makeSudokuSix, solvesWithoutGuessing, sudokuSix } from "../../../../src/services/games/sudoku-six.js";
import { shiftDayKey } from "../../../../src/shared/lib/local-date.js";
import { seeded } from "./seeded.js";

const FULL = [
  [1, 2, 3, 4, 5, 6],
  [4, 5, 6, 1, 2, 3],
  [2, 3, 1, 5, 6, 4],
  [5, 6, 4, 2, 3, 1],
  [3, 1, 2, 6, 4, 5],
  [6, 4, 5, 3, 1, 2],
].flat();

const changed = (cells: number[], at: number, n: number) => cells.map((old, cell) => (cell === at ? n : old));

/** A second solver written a different way: cell by cell in order, no shortcuts. Counts every answer. */
function countAnswers(cells: number[], from = 0): number {
  const cell = cells.indexOf(0, from);
  if (cell < 0) return 1;
  let count = 0;
  for (let n = 1; n <= 6; n += 1) {
    if (SUDOKU_PEERS[cell]!.some((other) => cells[other] === n)) continue;
    cells[cell] = n;
    count += countAnswers(cells, cell + 1);
    cells[cell] = 0;
  }
  return count;
}

describe("the rules", () => {
  it("give every cell 12 others it may not repeat", () => {
    expect(SUDOKU_PEERS.every((peers) => peers.length === 12)).toBe(true);
  });

  it("accept a right grid and explain a wrong one", () => {
    const givens = FULL.map((n, cell) => (cell % 3 === 0 ? n : 0));
    expect(checkSudokuSix(givens, FULL)).toEqual({ ok: true });
    expect(checkSudokuSix(givens, changed(FULL, 1, 0))).toMatchObject({ ok: false, reason: expect.stringContaining("every cell") });
    expect(checkSudokuSix(givens, changed(FULL, 1, 5))).toMatchObject({ ok: false, reason: expect.stringContaining("repeats") });
    // A right grid of another puzzle: swap every 1 and 2.
    const other = FULL.map((n) => (n === 1 ? 2 : n === 2 ? 1 : n));
    expect(checkSudokuSix(givens, other)).toMatchObject({ ok: false, reason: expect.stringContaining("cannot change") });
  });

  it("mark both cells of a clash and ignore empty ones", () => {
    const cells = changed(changed(new Array<number>(36).fill(0), 0, 4), 5, 4);
    expect([...sudokuClashes(cells)]).toEqual([0, 5]);
  });
});

describe("the maker", () => {
  it("knows a puzzle with more than one answer", () => {
    expect(solveSudokuSix(new Array<number>(36).fill(0))).toHaveLength(2);
    expect(solvesWithoutGuessing(new Array<number>(36).fill(0))).toBe(false);
  });

  it("makes puzzles with exactly one answer at every level, and easy ones never need a guess", () => {
    const random = seeded(6);
    for (const level of ["easy", "medium", "hard"] as const) {
      for (let i = 0; i < 40; i += 1) {
        const givens = makeSudokuSix(level, random);
        expect(countAnswers([...givens])).toBe(1);
        if (level !== "hard") expect(solvesWithoutGuessing(givens)).toBe(true);
        const count = givens.filter((n) => n !== 0).length;
        if (level === "easy") expect(count).toBe(18);
        if (level === "medium") expect(count).toBeLessThanOrEqual(16);
        if (level === "hard") expect(count).toBeLessThanOrEqual(13);
      }
    }
  });

  it("makes a year of puzzles that its own check accepts, and never sends the answer", () => {
    const random = seeded(12);
    const seen = new Set<string>();
    for (let i = 0; i < 365; i += 1) {
      const { puzzle, key } = sudokuSix.make({ day: shiftDayKey("2027-01-01", i), avoid: seen, random });
      expect(seen.has(key)).toBe(false);
      seen.add(key);
      expect(Object.keys(puzzle).sort()).toEqual(["givens", "level"]);
      const cells = solveSudokuSix(puzzle.givens, 1)[0]!;
      expect(sudokuSix.check(puzzle, { cells })).toEqual({ ok: true, answer: { cells } });
    }
  });

  it("refuses answers of the wrong shape", () => {
    const { puzzle } = sudokuSix.make({ day: "2027-01-01", avoid: new Set(), random: seeded(1) });
    for (const answer of [null, {}, { cells: [] }, { cells: new Array(36).fill(7) }, { cells: puzzle.givens }, { cells: new Array(37).fill(1) }]) {
      expect(sudokuSix.check(puzzle, answer).ok).toBe(false);
    }
  });
});
