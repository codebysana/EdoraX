import { describe, expect, it } from "vitest";
import { cableAnswer, newCablePlay, playCable, plugsReached, type CableMove } from "@/lib/games/cable-run-play";
import type { CableRunPuzzle } from "@/shared/games/cable-run";

// 0 1 2
// 3 4 5     plugs at 0, 4 and 8; tile 5 is one-way, to the left
// 6 7 8
const PUZZLE: CableRunPuzzle = { size: 3, plugs: [0, 4, 8], oneWay: [{ tile: 5, direction: "left" }], level: "easy" };
const to = (tile: number): CableMove => ({ type: "to", tile });
const press = (tile: number): CableMove => ({ type: "press", tile });
const run = (...moves: CableMove[]) => moves.reduce(playCable, newCablePlay(PUZZLE));

describe("playing a Cable Run board", () => {
  it("follows a quick finger in straight lines and finishes with an answer", () => {
    const play = run(to(2), to(5), to(3), to(6), to(8));
    expect(play.path).toEqual([0, 1, 2, 5, 4, 3, 6, 7, 8]);
    expect(plugsReached(play)).toBe(3);
    expect(cableAnswer(play)).toEqual({ path: play.path });
  });

  it("stops where a rule stops it and says why", () => {
    const arrow = run(to(2), to(8));
    expect(arrow.path).toEqual([0, 1, 2, 5]);
    expect(arrow.note).toContain("direction of its arrow");
    expect(run(to(6), to(8))).toMatchObject({ path: [0, 3, 6, 7], note: "Plug 2 comes before plug 3." });
  });

  it("says how many tiles are empty when it reaches the last plug too early", () => {
    const early = run(to(1), to(4), to(7), to(8));
    expect(early.note).toBe("4 tiles are still empty.");
    expect(cableAnswer(early)).toBeNull();
  });

  it("rolls the cable up when the finger goes back, and a press cuts it", () => {
    expect(run(to(2), to(1)).path).toEqual([0, 1]);
    expect(run(to(2), to(5), press(1)).path).toEqual([0, 1]);
    expect(run(to(2), { type: "undo" }).path).toEqual([0, 1]);
    expect(run(to(2), { type: "restart" }).path).toEqual([0]);
    expect(run({ type: "undo" }).path).toEqual([0]);
  });

  it("ignores a tile that is not in line with the end", () => {
    expect(run(to(5)).path).toEqual([0]);
  });
});
