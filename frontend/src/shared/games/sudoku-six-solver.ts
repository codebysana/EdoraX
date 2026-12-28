// GENERATED from server/src/shared — do not edit here. Run `pnpm sync-shared` in server/.
import { SUDOKU_CELLS, SUDOKU_NUMBERS, SUDOKU_PEERS } from "./sudoku-six";

// The Sudoku Six solver. The server uses it to prove a puzzle has one answer; the board uses it to
// tell the player when a full box is right. It works from the given numbers alone, so no answer is
// ever sent to the browser.

export const openNumbers = (cells: readonly number[], cell: number) => SUDOKU_NUMBERS.filter((n) => !SUDOKU_PEERS[cell]!.some((other) => cells[other] === n));

/**
 * The grid's answers, at most `limit` of them. Two are enough to know the answer is not the only
 * one. `order` decides which number is tried first.
 */
export function solveSudokuSix(givens: readonly number[], limit = 2, order: (numbers: number[]) => number[] = (numbers) => numbers): number[][] {
  const cells = [...givens];
  const found: number[][] = [];
  const search = (): void => {
    // The cell with the fewest choices first.
    let best: { cell: number; numbers: number[] } | null = null;
    for (let cell = 0; cell < SUDOKU_CELLS; cell += 1) {
      if (cells[cell] !== 0) continue;
      const numbers = openNumbers(cells, cell);
      if (!best || numbers.length < best.numbers.length) best = { cell, numbers };
    }
    if (!best) {
      found.push([...cells]);
      return;
    }
    for (const n of order(best.numbers)) {
      cells[best.cell] = n;
      search();
      cells[best.cell] = 0;
      if (found.length >= limit) return;
    }
  };
  search();
  return found;
}
