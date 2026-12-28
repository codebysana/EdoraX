import { cableStepProblem, checkCableRun, tileTowards, type CableRunPuzzle } from "../../../../src/shared/games/cable-run.js";

/** Finds a cable from the puzzle alone, by trying every way. Null when it gives up. */
export function solveCableRun(puzzle: CableRunPuzzle, budget = 1_000_000): number[] | null {
  const total = puzzle.size * puzzle.size;
  const path = [puzzle.plugs[0]!];
  let left = budget;
  const walk = (): boolean => {
    if (path.length === total) return checkCableRun(puzzle, path).ok;
    if ((left -= 1) < 0) return false;
    const end = path[path.length - 1]!;
    for (const direction of ["up", "right", "down", "left"] as const) {
      const next = tileTowards(puzzle.size, end, direction);
      if (next === null || cableStepProblem(puzzle, path, next)) continue;
      path.push(next);
      if (walk()) return true;
      path.pop();
    }
    return false;
  };
  return walk() ? path : null;
}
