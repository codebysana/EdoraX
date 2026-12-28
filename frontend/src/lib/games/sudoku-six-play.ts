import { SUDOKU_CELLS, SUDOKU_PEERS, SUDOKU_SIZE, boxOf, sudokuClashes, type SudokuSixAnswer } from "@/shared/games/sudoku-six";

// One learner's play on a Sudoku Six board.

interface Grid {
  cells: readonly number[];
  /** Pencilled numbers per cell. */
  notes: readonly (readonly number[])[];
}

export interface SudokuPlay extends Grid {
  givens: readonly number[];
  selected: number;
  noteMode: boolean;
  /** Grids before each change, newest last. */
  past: readonly Grid[];
}

export type SudokuMove =
  | { type: "select"; cell: number }
  | { type: "number"; number: number }
  | { type: "erase" }
  | { type: "notes" }
  | { type: "undo" }
  | { type: "restart" };

export function newSudokuPlay(givens: readonly number[], answer: SudokuSixAnswer | null = null): SudokuPlay {
  return {
    givens,
    cells: answer?.cells ?? givens,
    notes: Array.from({ length: SUDOKU_CELLS }, () => []),
    selected: Math.max(0, givens.indexOf(0)),
    noteMode: false,
    past: [],
  };
}

const change = (play: SudokuPlay, next: Grid): SudokuPlay => ({ ...play, ...next, past: [...play.past, { cells: play.cells, notes: play.notes }] });

export function playSudoku(play: SudokuPlay, move: SudokuMove): SudokuPlay {
  const { cells, notes, selected } = play;
  const fixed = play.givens[selected] !== 0;
  const put = <T>(list: readonly T[], value: T) => list.map((old, cell) => (cell === selected ? value : old));
  switch (move.type) {
    case "select":
      return { ...play, selected: move.cell };
    case "notes":
      return { ...play, noteMode: !play.noteMode };
    case "undo": {
      const last = play.past[play.past.length - 1];
      return last ? { ...play, ...last, past: play.past.slice(0, -1) } : play;
    }
    case "restart":
      return { ...newSudokuPlay(play.givens), selected, noteMode: play.noteMode };
    case "erase":
      if (fixed || (cells[selected] === 0 && notes[selected]!.length === 0)) return play;
      return change(play, { cells: put(cells, 0), notes: put(notes, []) });
    case "number": {
      const n = move.number;
      if (fixed) return play;
      if (play.noteMode) {
        if (cells[selected] !== 0) return play;
        const had = notes[selected]!;
        return change(play, { cells, notes: put(notes, had.includes(n) ? had.filter((x) => x !== n) : [...had, n].sort()) });
      }
      if (cells[selected] === n) return play;
      // A number that is now placed cannot stand in its row, column or box, so those notes go too.
      const peers = SUDOKU_PEERS[selected]!;
      const cleaned = notes.map((list, cell) => (cell === selected ? [] : peers.includes(cell) ? list.filter((x) => x !== n) : list));
      return change(play, { cells: put(cells, n), notes: cleaned });
    }
  }
}

/**
 * The boxes that are full and right. Right means "as in the puzzle's one answer": a box can look
 * fine today and still break a row or a column later, and such a box is not listed.
 */
export function rightBoxes(cells: readonly number[], solution: readonly number[]): number[] {
  return Array.from({ length: SUDOKU_SIZE }, (_, box) => box).filter((box) => cells.every((n, cell) => boxOf(cell) !== box || n === solution[cell]));
}

/** The full grid, once nothing is empty and nothing clashes. */
export function sudokuAnswer(play: SudokuPlay): SudokuSixAnswer | null {
  return play.cells.every((n) => n !== 0) && sudokuClashes(play.cells).size === 0 ? { cells: [...play.cells] } : null;
}

/** The cell an arrow key leads to. The edges stop it. */
export function cellTowards(cell: number, key: string): number | null {
  if (key === "ArrowLeft") return cell % 6 > 0 ? cell - 1 : cell;
  if (key === "ArrowRight") return cell % 6 < 5 ? cell + 1 : cell;
  if (key === "ArrowUp") return cell >= 6 ? cell - 6 : cell;
  if (key === "ArrowDown") return cell < 30 ? cell + 6 : cell;
  return null;
}
