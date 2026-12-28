import { CABLE_DIRECTIONS, cableStepProblem, checkCableRun, directionTo, tileTowards, type CableRunAnswer, type CableRunPuzzle } from "@/shared/games/cable-run";

// One learner's play on a Cable Run board: the tiles the cable covers, from plug 1 to its loose end.

export interface CablePlay {
  puzzle: CableRunPuzzle;
  path: readonly number[];
  /** Why the last move was refused, or how far the cable is. */
  note: string;
}

export type CableMove =
  /** The finger, the mouse or a key is on this tile. */
  | { type: "to"; tile: number }
  /** A press: also cuts the cable back to a tile it already covers. */
  | { type: "press"; tile: number }
  | { type: "undo" }
  | { type: "restart" };

export function newCablePlay(puzzle: CableRunPuzzle, answer: CableRunAnswer | null = null): CablePlay {
  return { puzzle, path: answer?.path ?? [puzzle.plugs[0]!], note: "" };
}

export function playCable(play: CablePlay, move: CableMove): CablePlay {
  const { path } = play;
  switch (move.type) {
    case "restart":
      return newCablePlay(play.puzzle);
    case "undo":
      return path.length > 1 ? { ...play, path: path.slice(0, -1), note: "" } : play;
    case "press": {
      const at = path.indexOf(move.tile);
      if (at < 0) return walkTo(play, move.tile);
      return at === path.length - 1 ? play : { ...play, path: path.slice(0, at + 1), note: "" };
    }
    case "to":
      return walkTo(play, move.tile);
  }
}

/** Walks in a straight line, because a quick finger skips tiles. Stops where the rules stop it. */
function walkTo(play: CablePlay, target: number): CablePlay {
  const { puzzle } = play;
  let path = play.path;
  const direction = straightLine(puzzle.size, path[path.length - 1]!, target);
  if (!direction) return play;
  while (path[path.length - 1] !== target) {
    const next = tileTowards(puzzle.size, path[path.length - 1]!, direction)!;
    if (path[path.length - 2] === next) {
      // Going back over the last tile rolls the cable up again.
      path = path.slice(0, -1);
      continue;
    }
    const problem = cableStepProblem(puzzle, path, next);
    if (problem) return { ...play, path, note: problem };
    path = [...path, next];
  }
  const total = puzzle.size * puzzle.size;
  const atEnd = target === puzzle.plugs[puzzle.plugs.length - 1];
  const empty = total - path.length;
  return { ...play, path, note: atEnd && empty > 0 ? `${empty} ${empty === 1 ? "tile is" : "tiles are"} still empty.` : "" };
}

function straightLine(size: number, from: number, to: number) {
  if (from === to) return null;
  const near = directionTo(size, from, to);
  if (near) return near;
  const sameRow = Math.floor(from / size) === Math.floor(to / size);
  if (!sameRow && from % size !== to % size) return null;
  return CABLE_DIRECTIONS[sameRow ? (to > from ? 1 : 3) : to > from ? 2 : 0]!;
}

export function plugsReached(play: CablePlay): number {
  return play.puzzle.plugs.filter((tile) => play.path.includes(tile)).length;
}

export function cableAnswer(play: CablePlay): CableRunAnswer | null {
  return checkCableRun(play.puzzle, play.path).ok ? { path: [...play.path] } : null;
}
