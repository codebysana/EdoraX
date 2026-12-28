"use client";

import { useEffect, useMemo, useReducer, useRef } from "react";
import { Check, Eraser, Pencil, RotateCcw, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { GameBoardProps } from "@/components/games/board-types";
import { useGameKeys } from "@/components/games/use-game-keys";
import { cellTowards, newSudokuPlay, playSudoku, rightBoxes, sudokuAnswer } from "@/lib/games/sudoku-six-play";
import { cn } from "@/lib/utils";
import { SUDOKU_NUMBERS, SUDOKU_PEERS, SUDOKU_SIZE, boxOf, columnOf, rowOf, sudokuClashes, type SudokuSixAnswer, type SudokuSixPuzzle } from "@/shared/games/sudoku-six";
import { solveSudokuSix } from "@/shared/games/sudoku-six-solver";

export function SudokuSixBoard({ puzzle, answer, locked, solved, onAnswer }: GameBoardProps) {
  const { givens } = puzzle as SudokuSixPuzzle;
  const [play, move] = useReducer(playSudoku, null, () => newSudokuPlay(givens, answer as SudokuSixAnswer | null));
  const grid = useRef<HTMLDivElement>(null);
  const { cells, notes, selected } = play;
  const clashes = sudokuClashes(cells);
  const peers = SUDOKU_PEERS[selected]!;
  const solution = useMemo(() => solveSudokuSix(givens, 1)[0]!, [givens]);
  const right = rightBoxes(cells, solution);
  const full = cells.every((n) => n !== 0);

  useEffect(() => {
    if (solved) return;
    const done = sudokuAnswer(play);
    if (done) onAnswer(done);
    // Sent when the grid changes; the room offers to send it again if the network drops it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cells]);

  function select(cell: number, focus = false) {
    move({ type: "select", cell });
    if (focus) grid.current?.querySelector<HTMLButtonElement>(`[data-cell="${cell}"]`)?.focus();
  }

  useGameKeys(!locked, (key) => {
    const next = cellTowards(selected, key);
    if (next !== null) select(next, true);
    else if (/^[1-6]$/.test(key)) move({ type: "number", number: Number(key) });
    else if (key === "Backspace" || key === "Delete" || key === "0") move({ type: "erase" });
    else if (key === "n" || key === "N") move({ type: "notes" });
    else if (key === "u" || key === "U") move({ type: "undo" });
    else return false;
    return true;
  });

  return (
    <div>
      <div ref={grid} role="group" aria-label="Sudoku grid, 6 rows and 6 columns" className="grid grid-cols-6 border-2 border-foreground bg-card">
        {cells.map((n, cell) => {
          const row = rowOf(cell);
          const column = columnOf(cell);
          const given = givens[cell] !== 0;
          const isSelected = cell === selected && !solved;
          const clash = clashes.has(cell);
          const inRightBox = right.includes(boxOf(cell));
          return (
            <button
              key={cell}
              type="button"
              data-cell={cell}
              disabled={locked}
              tabIndex={cell === selected ? 0 : -1}
              aria-pressed={isSelected}
              aria-label={`Row ${row + 1}, column ${column + 1}, ${n === 0 ? (notes[cell]!.length ? `empty, notes ${notes[cell]!.join(" ")}` : "empty") : n}${given ? ", fixed" : ""}${clash ? ", clashes" : ""}${inRightBox ? ", box is right" : ""}`}
              onClick={() => select(cell)}
              className={cn(
                "relative grid aspect-square touch-manipulation place-items-center border-border font-heading text-2xl outline-none select-none sm:text-3xl",
                "focus-visible:z-10 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-focus",
                column < SUDOKU_SIZE - 1 && (column === 2 ? "border-r-2 border-r-foreground" : "border-r"),
                row < SUDOKU_SIZE - 1 && (row % 2 === 1 ? "border-b-2 border-b-foreground" : "border-b"),
                given ? "text-foreground" : "text-primary",
                !solved && peers.includes(cell) && "bg-secondary/60",
                !solved && n !== 0 && n === cells[selected] && "bg-secondary",
                inRightBox && "bg-ok-soft text-ok",
                inRightBox && given && "text-foreground",
                isSelected && "bg-brand-yellow text-[#0a0f2c]",
                clash && "text-destructive underline decoration-3 underline-offset-4",
                clash && isSelected && "text-[#0a0f2c]",
              )}
            >
              {/* Not by colour alone: a right box also gets a tick in its top right corner. */}
              {inRightBox && row % 2 === 0 && column % 3 === 2 ? <Check aria-hidden strokeWidth={4} className="absolute top-1 right-1 size-3.5 text-ok" /> : null}
              {n !== 0 ? (
                n
              ) : (
                <span aria-hidden className="grid size-full grid-cols-3 grid-rows-2 place-items-center p-1 font-sans text-xs leading-none font-bold sm:text-sm">
                  {SUDOKU_NUMBERS.map((note) => (
                    <span key={note}>{notes[cell]!.includes(note) ? note : ""}</span>
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className={cn("mt-4 grid grid-cols-6 gap-2 sm:gap-3", solved && "hidden")} role="group" aria-label={play.noteMode ? "Pencil a number" : "Place a number"}>
        {SUDOKU_NUMBERS.map((n) => {
          const placed = cells.filter((value) => value === n).length;
          return (
            <button
              key={n}
              type="button"
              disabled={locked}
              onClick={() => move({ type: "number", number: n })}
              className={cn(
                "h-14 touch-manipulation rounded-lg font-heading text-2xl outline-none transition-colors select-none focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-focus",
                play.noteMode ? "border-2 border-dashed border-primary bg-card text-primary" : "bg-primary text-primary-foreground hover:bg-primary/90",
                placed >= SUDOKU_SIZE && "opacity-40",
              )}
            >
              {n}
            </button>
          );
        })}
      </div>

      <p role="status" className={cn("mt-3 min-h-6 text-base font-bold", solved && "sr-only")}>
        {clashes.size > 0 ? (full ? "The grid is full, but some numbers clash." : "Some numbers clash.") : right.length > 0 ? `${right.length} of ${SUDOKU_SIZE} boxes are right.` : ""}
      </p>

      <div className={cn("mt-1 grid grid-cols-2 gap-3 sm:grid-cols-4", solved && "hidden")}>
        <Button variant={play.noteMode ? "default" : "secondary"} size="sm" disabled={locked} aria-pressed={play.noteMode} onClick={() => move({ type: "notes" })}>
          <Pencil aria-hidden /> Notes
        </Button>
        <Button variant="secondary" size="sm" disabled={locked} onClick={() => move({ type: "erase" })}>
          <Eraser aria-hidden /> Erase
        </Button>
        <Button variant="secondary" size="sm" disabled={locked || play.past.length === 0} onClick={() => move({ type: "undo" })}>
          <Undo2 aria-hidden /> Undo
        </Button>
        <Button variant="secondary" size="sm" disabled={locked || play.past.length === 0} onClick={() => move({ type: "restart" })}>
          <RotateCcw aria-hidden /> Restart
        </Button>
      </div>
    </div>
  );
}
