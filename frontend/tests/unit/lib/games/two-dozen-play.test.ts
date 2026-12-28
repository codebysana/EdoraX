import { describe, expect, it } from "vitest";
import { matchTyped, newTwoDozenPlay, placesOf, playTwoDozen, tilesOf, twoDozenAnswer, type TwoDozenMove, type TwoDozenPlay } from "@/lib/games/two-dozen-play";
import { checkTwoDozen } from "@/shared/games/two-dozen";

const pick = (id: number): TwoDozenMove => ({ type: "pick", id });
const sign = (s: "+" | "-" | "*" | "/"): TwoDozenMove => ({ type: "sign", sign: s });
const run = (numbers: number[], moves: TwoDozenMove[]): TwoDozenPlay => moves.reduce(playTwoDozen, newTwoDozenPlay(numbers));
const values = (play: TwoDozenPlay) => placesOf(play).map((tile) => (tile ? `${tile.value.n}/${tile.value.d}` : null));

describe("playing a Two Dozen board", () => {
  it("merges two tiles into the second one's place and keeps the result picked", () => {
    const play = run([3, 1, 6, 1], [pick(0), sign("+"), pick(1)]);
    expect(values(play)).toEqual([null, "4/1", "6/1", "1/1"]);
    expect(play.picked).toBe(4);
    expect(play.note).toBe("3 + 1 = 4");
  });

  it("reaches 24 through fractions, and the server's check agrees", () => {
    // 8 / (3 - 8 / 3)
    const play = run([3, 3, 8, 8], [pick(2), sign("/"), pick(0), pick(1), sign("-"), pick(4), pick(3), sign("/"), pick(5)]);
    expect(twoDozenAnswer(play)).toEqual({ steps: play.steps });
    expect(checkTwoDozen(play.numbers, play.steps)).toEqual({ ok: true, text: "8 ÷ (3 − (8 ÷ 3))" });
  });

  it("says what a wrong total makes, and undo brings the last two tiles back", () => {
    const wrong = run([1, 2, 3, 5], [pick(0), sign("+"), pick(1), sign("+"), pick(2), sign("+"), pick(3)]);
    expect(twoDozenAnswer(wrong)).toBeNull();
    expect(wrong.note).toBe("That makes 11, not 24. Undo, or start again.");
    expect(tilesOf(playTwoDozen(wrong, { type: "undo" }))).toHaveLength(2);
    expect(values(playTwoDozen(wrong, { type: "restart" }))).toEqual(["1/1", "2/1", "3/1", "5/1"]);
  });

  it("does not divide by zero and leaves the tiles alone", () => {
    const play = run([4, 4, 2, 3], [pick(0), sign("-"), pick(1), pick(4), pick(2), sign("/"), pick(4)]);
    expect(play.note).toBe("You cannot divide by zero.");
    expect(tilesOf(play)).toHaveLength(3);
  });

  it("asks for a number before a sign, and undo takes back a sign first", () => {
    expect(run([1, 2, 3, 4], [sign("+")]).note).toBe("Pick a number first.");
    const half = playTwoDozen(run([1, 2, 3, 4], [pick(0), sign("+")]), { type: "undo" });
    expect(half).toMatchObject({ picked: 0, sign: null });
  });

  it("matches typed digits, waits when a longer number could follow, and skips the picked tile", () => {
    const tiles = tilesOf(newTwoDozenPlay([1, 12, 5, 5]));
    expect(matchTyped(tiles, "1", null)).toEqual({ id: 0, more: true });
    expect(matchTyped(tiles, "12", null)).toEqual({ id: 1, more: false });
    expect(matchTyped(tiles, "5", 2)).toEqual({ id: 3, more: false });
    expect(matchTyped(tiles, "7", null)).toEqual({ id: null, more: false });
  });
});
