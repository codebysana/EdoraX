// GENERATED from server/src/shared — do not edit here. Run `pnpm sync-shared` in server/.
import type { PuzzleLevel } from "./level";

// The rules of Sudoku Six: a 6 by 6 grid, with every number from 1 to 6 once in each row, each
// column and each box of 2 rows by 3 columns. The board and the server both use this file.

export const SUDOKU_SIZE = 6;
export const SUDOKU_CELLS = SUDOKU_SIZE * SUDOKU_SIZE;
export const SUDOKU_NUMBERS: readonly number[] = [1, 2, 3, 4, 5, 6];
const BOX_ROWS = 2;
const BOX_COLUMNS = 3;

export interface SudokuSixPuzzle {
  /** 36 cells, row by row. 0 is an empty cell. */
  givens: number[];
  level: PuzzleLevel;
}

export interface SudokuSixAnswer {
  /** The full grid, row by row. */
  cells: number[];
}

export const rowOf = (cell: number) => Math.floor(cell / SUDOKU_SIZE);
export const columnOf = (cell: number) => cell % SUDOKU_SIZE;
export const boxOf = (cell: number) => Math.floor(rowOf(cell) / BOX_ROWS) * BOX_ROWS + Math.floor(columnOf(cell) / BOX_COLUMNS);

const ALL_CELLS = Array.from({ length: SUDOKU_CELLS }, (_, cell) => cell);

/** Every row, column and box, as lists of cells. */
export const SUDOKU_GROUPS: readonly (readonly number[])[] = [rowOf, columnOf, boxOf].flatMap((groupOf) =>
  Array.from({ length: SUDOKU_SIZE }, (_, group) => ALL_CELLS.filter((cell) => groupOf(cell) === group)),
);

/** For each cell, the cells that may not hold the same number. */
export const SUDOKU_PEERS: readonly (readonly number[])[] = ALL_CELLS.map((cell) => [
  ...new Set(SUDOKU_GROUPS.filter((group) => group.includes(cell)).flat().filter((other) => other !== cell)),
]);

/** Cells that repeat a number in their row, column or box. */
export function sudokuClashes(cells: readonly number[]): Set<number> {
  return new Set(ALL_CELLS.filter((cell) => cells[cell] !== 0 && SUDOKU_PEERS[cell]!.some((other) => cells[other] === cells[cell])));
}

export type SudokuCheck = { ok: true } | { ok: false; reason: string };

export function checkSudokuSix(givens: readonly number[], cells: readonly number[]): SudokuCheck {
  if (cells.length !== SUDOKU_CELLS || cells.some((n) => !SUDOKU_NUMBERS.includes(n))) return { ok: false, reason: "Fill every cell with a number from 1 to 6." };
  if (givens.some((n, cell) => n !== 0 && cells[cell] !== n)) return { ok: false, reason: "The numbers you started with cannot change." };
  if (sudokuClashes(cells).size > 0) return { ok: false, reason: "A number repeats in a row, a column or a box." };
  return { ok: true };
}
