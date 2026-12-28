import type { GameId } from "../../shared/games/catalog.js";
import { cableRun } from "./cable-run.js";
import type { PuzzleGame } from "./game.js";
import { sudokuSix } from "./sudoku-six.js";
import { twoDozen } from "./two-dozen.js";

// The one place that knows every game. TypeScript fails the build when a game in the catalog has no entry.
const GAMES: { [Id in GameId]: PuzzleGame } = {
  "two-dozen": twoDozen as PuzzleGame,
  "sudoku-six": sudokuSix as PuzzleGame,
  "cable-run": cableRun as PuzzleGame,
};

export function gameById(id: GameId): PuzzleGame {
  return GAMES[id];
}
