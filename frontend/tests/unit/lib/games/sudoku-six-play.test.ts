import { describe, expect, it } from "vitest";
import { cellTowards, newSudokuPlay, playSudoku, rightBoxes, sudokuAnswer, type SudokuMove, type SudokuPlay } from "@/lib/games/sudoku-six-play";

const FULL = [1, 2, 3, 4, 5, 6, 4, 5, 6, 1, 2, 3, 2, 3, 1, 5, 6, 4, 5, 6, 4, 2, 3, 1, 3, 1, 2, 6, 4, 5, 6, 4, 5, 3, 1, 2];
/** Everything given but the first and the last cell. */
const GIVENS = FULL.map((n, cell) => (cell === 0 || cell === 35 ? 0 : n));
const run = (moves: SudokuMove[], from: SudokuPlay = newSudokuPlay(GIVENS)) => moves.reduce(playSudoku, from);

describe("playing a Sudoku Six board", () => {
  it("starts on the first empty cell and has an answer only when the grid is right", () => {
    expect(newSudokuPlay(GIVENS).selected).toBe(0);
    const one = run([{ type: "number", number: 1 }, { type: "select", cell: 35 }]);
    expect(sudokuAnswer(one)).toBeNull();
    expect(sudokuAnswer(run([{ type: "number", number: 5 }], one))).toBeNull();
    expect(sudokuAnswer(run([{ type: "number", number: 2 }], one))).toEqual({ cells: FULL });
  });

  it("calls a box right only when it is full and matches the answer", () => {
    const empty = new Array<number>(36).fill(0);
    const box = [0, 1, 2, 6, 7, 8];
    const filled = (numbers: number[]) => empty.map((_, cell) => numbers[box.indexOf(cell)] ?? 0);
    expect(rightBoxes(empty, FULL)).toEqual([]);
    expect(rightBoxes(filled([1, 2, 3, 4, 5, 0]), FULL)).toEqual([]);
    expect(rightBoxes(filled([1, 2, 3, 4, 5, 6]), FULL)).toEqual([0]);
    // Every number once and nothing clashes yet, but it cannot lead to the answer.
    expect(rightBoxes(filled([2, 1, 3, 4, 5, 6]), FULL)).toEqual([]);
    expect(rightBoxes(FULL, FULL)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("never changes a given number", () => {
    const play = run([{ type: "select", cell: 1 }, { type: "number", number: 6 }, { type: "erase" }]);
    expect(play.cells).toEqual(GIVENS);
    expect(play.past).toHaveLength(0);
  });

  it("pencils notes, and placing a number clears that note from its row, column and box", () => {
    const empty = newSudokuPlay(new Array<number>(36).fill(0));
    const noted = run([{ type: "notes" }, { type: "number", number: 4 }, { type: "number", number: 2 }, { type: "select", cell: 30 }, { type: "number", number: 4 }], empty);
    expect(noted.notes[0]).toEqual([2, 4]);
    const placed = run([{ type: "notes" }, { type: "select", cell: 5 }, { type: "number", number: 4 }], noted);
    expect(placed.notes[0]).toEqual([2]);
    expect(placed.notes[30]).toEqual([4]);
    expect(run([{ type: "undo" }], placed).notes[0]).toEqual([2, 4]);
  });

  it("moves with the arrow keys and stops at the edges", () => {
    expect([cellTowards(0, "ArrowLeft"), cellTowards(0, "ArrowRight"), cellTowards(5, "ArrowRight"), cellTowards(5, "ArrowDown"), cellTowards(35, "ArrowDown")]).toEqual([0, 1, 5, 11, 35]);
    expect(cellTowards(0, "a")).toBeNull();
  });
});
