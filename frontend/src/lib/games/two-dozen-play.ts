import { fractionText, isWhole, type MathSign } from "@/shared/games/fraction";
import {
  SIGN_TEXT,
  TWO_DOZEN_COUNT,
  TWO_DOZEN_TARGET,
  mergeTiles,
  replaySteps,
  startTiles,
  type TwoDozenAnswer,
  type TwoDozenStep,
  type TwoDozenTile,
} from "@/shared/games/two-dozen";

// One learner's play on a Two Dozen board. Only the merges are kept; the tiles and their places are
// worked out from them, so undo is "drop the last merge" and the screen can never disagree with
// what is sent to the server.

export interface TwoDozenPlay {
  numbers: readonly number[];
  steps: readonly TwoDozenStep[];
  /** The tile waiting for a sign or a partner. */
  picked: number | null;
  sign: MathSign | null;
  /** What just happened, in words: shown under the board and read out by screen readers. */
  note: string;
}

export type TwoDozenMove = { type: "pick"; id: number } | { type: "sign"; sign: MathSign } | { type: "clear" } | { type: "undo" } | { type: "restart" };

export function newTwoDozenPlay(numbers: readonly number[], answer: TwoDozenAnswer | null = null): TwoDozenPlay {
  return { numbers, steps: answer?.steps ?? [], picked: null, sign: null, note: "" };
}

export function tilesOf(play: TwoDozenPlay): TwoDozenTile[] {
  const result = replaySteps(play.numbers, play.steps);
  return result.ok ? result.tiles : startTiles(play.numbers);
}

/** What stands in each of the four places. A merged tile keeps the second tile's place. */
export function placesOf(play: TwoDozenPlay): (TwoDozenTile | null)[] {
  const ids: (number | null)[] = play.numbers.map((_, id) => id);
  play.steps.forEach((step, index) => {
    ids[ids.indexOf(step.right)] = TWO_DOZEN_COUNT + index;
    ids[ids.indexOf(step.left)] = null;
  });
  const tiles = tilesOf(play);
  return ids.map((id) => tiles.find((tile) => tile.id === id) ?? null);
}

/** The answer to send, once the four numbers have become exactly 24. */
export function twoDozenAnswer(play: TwoDozenPlay): TwoDozenAnswer | null {
  const tiles = tilesOf(play);
  return tiles.length === 1 && isWhole(tiles[0]!.value, TWO_DOZEN_TARGET) ? { steps: [...play.steps] } : null;
}

export function playTwoDozen(play: TwoDozenPlay, move: TwoDozenMove): TwoDozenPlay {
  switch (move.type) {
    case "clear":
      return { ...play, picked: null, sign: null, note: "" };
    case "restart":
      return newTwoDozenPlay(play.numbers);
    case "undo":
      // The first undo takes back a half-made pick, the next one a merge.
      if (play.sign) return { ...play, sign: null, note: "" };
      return { ...play, steps: play.steps.slice(0, -1), picked: null, note: "" };
    case "sign":
      if (play.picked === null) return { ...play, note: "Pick a number first." };
      if (tilesOf(play).length === 1) return play;
      return { ...play, sign: move.sign, note: "" };
    case "pick":
      return pick(play, move.id);
  }
}

function pick(play: TwoDozenPlay, id: number): TwoDozenPlay {
  const tiles = tilesOf(play);
  if (tiles.length === 1 || !tiles.some((tile) => tile.id === id)) return play;
  if (play.picked === id) return { ...play, picked: null, sign: null, note: "" };
  if (play.picked === null || play.sign === null) return { ...play, picked: id, note: "" };

  const step: TwoDozenStep = { left: play.picked, sign: play.sign, right: id };
  const newId = TWO_DOZEN_COUNT + play.steps.length;
  const result = mergeTiles(tiles, step, newId);
  if (!result.ok) return { ...play, sign: null, note: result.reason };

  const value = (tileId: number) => fractionText([...tiles, ...result.tiles].find((tile) => tile.id === tileId)!.value);
  const made = value(newId);
  const last = result.tiles.length === 1;
  const note = !last
    ? `${value(step.left)} ${SIGN_TEXT[step.sign]} ${value(step.right)} = ${made}`
    : made === String(TWO_DOZEN_TARGET)
      ? `${made}. That is it.`
      : `That makes ${made}, not ${TWO_DOZEN_TARGET}. Undo, or start again.`;
  // The new tile stays picked, because most people carry on with the number they just made.
  return { ...play, steps: [...play.steps, step], picked: last ? null : newId, sign: null, note };
}

/**
 * Which tile the typed digits mean. `more` says a longer number on the board starts the same way
 * (1 and 12), so the keyboard waits a moment before it picks the short one.
 */
export function matchTyped(tiles: readonly TwoDozenTile[], typed: string, picked: number | null): { id: number | null; more: boolean } {
  const open = tiles.filter((tile) => tile.id !== picked && tile.value.d === 1);
  const text = (tile: TwoDozenTile) => fractionText(tile.value);
  return {
    id: open.find((tile) => text(tile) === typed)?.id ?? null,
    more: open.some((tile) => text(tile) !== typed && text(tile).startsWith(typed)),
  };
}
