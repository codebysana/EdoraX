import { z } from "zod";
import type { PuzzleLevel } from "../../shared/games/level.js";
import {
  SUDOKU_CELLS,
  SUDOKU_GROUPS,
  SUDOKU_NUMBERS,
  checkSudokuSix,
  type SudokuSixAnswer,
  type SudokuSixPuzzle,
} from "../../shared/games/sudoku-six.js";
import { openNumbers, solveSudokuSix } from "../../shared/games/sudoku-six-solver.js";
import type { PuzzleGame, RandomInt } from "./game.js";
import { levelForDay } from "./level.js";
import { shuffled } from "./random.js";

// Sudoku Six: fill a grid, then take numbers away while the puzzle still has exactly one answer.

/**
 * True when plain logic is enough: every step is a cell with one possible number, or a number with
 * one possible cell in a row, column or box. Such a puzzle never needs a guess and has one answer.
 */
export function solvesWithoutGuessing(givens: readonly number[]): boolean {
  const cells = [...givens];
  for (;;) {
    const step = nextSureStep(cells);
    if (!step) return cells.every((n) => n !== 0);
    cells[step.cell] = step.number;
  }
}

function nextSureStep(cells: readonly number[]): { cell: number; number: number } | null {
  const open = cells.map((n, cell) => (n === 0 ? openNumbers(cells, cell) : []));
  const only = open.findIndex((numbers) => numbers.length === 1);
  if (only >= 0) return { cell: only, number: open[only]![0]! };
  for (const group of SUDOKU_GROUPS) {
    for (const number of SUDOKU_NUMBERS) {
      const places = group.filter((cell) => open[cell]!.includes(number));
      if (places.length === 1) return { cell: places[0]!, number };
    }
  }
  return null;
}

/** Numbers left on the board. Hard goes as low as the grid allows, and may need more than single steps. */
const GIVENS: Readonly<Record<PuzzleLevel, number>> = { easy: 18, medium: 13, hard: 10 };

export function makeSudokuSix(level: PuzzleLevel, random: RandomInt): number[] {
  const givens = solveSudokuSix(new Array<number>(SUDOKU_CELLS).fill(0), 1, (numbers) => shuffled(numbers, random))[0]!;
  const fair = level === "hard" ? (cells: number[]) => solveSudokuSix(cells).length === 1 : solvesWithoutGuessing;
  let left = SUDOKU_CELLS;
  for (const cell of shuffled(givens.map((_, index) => index), random)) {
    if (left <= GIVENS[level]) break;
    const number = givens[cell]!;
    givens[cell] = 0;
    if (fair(givens)) left -= 1;
    else givens[cell] = number;
  }
  return givens;
}

const answerSchema: z.ZodType<SudokuSixAnswer> = z.object({ cells: z.array(z.number().int().min(1).max(6)).length(SUDOKU_CELLS) });

export const sudokuSix: PuzzleGame<SudokuSixPuzzle> = {
  id: "sudoku-six",
  minSeconds: 8,
  make({ day, avoid, random }) {
    const level = levelForDay(day);
    // Repeats are next to impossible here; the loop only makes the promise exact.
    for (;;) {
      const givens = makeSudokuSix(level, random);
      const key = givens.join("");
      if (!avoid.has(key)) return { puzzle: { givens, level }, key };
    }
  },
  check(puzzle, answer) {
    const parsed = answerSchema.safeParse(answer);
    if (!parsed.success) return { ok: false, reason: "Fill every cell with a number from 1 to 6." };
    const result = checkSudokuSix(puzzle.givens, parsed.data.cells);
    return result.ok ? { ok: true, answer: parsed.data } : result;
  },
};
