import { describe, expect, it } from "vitest";
import { GAMES, GAME_IDS } from "../../../../src/shared/games/catalog.js";
import { acceptsAnswers, canPractise, isFinished, lastFinishedDay, nextPuzzleAt, puzzleDay } from "../../../../src/services/games/days.js";
import { gameById } from "../../../../src/services/games/registry.js";
import { withRanks } from "../../../../src/services/games/standings.js";

const at = (iso: string) => new Date(iso);

describe("puzzle days", () => {
  it("change at midnight UTC, 5 AM in Pakistan, for everybody", () => {
    expect(puzzleDay(at("2027-03-01T04:59:59+05:00"))).toBe("2027-02-28");
    expect(puzzleDay(at("2027-03-01T05:00:00+05:00"))).toBe("2027-03-01");
    expect(nextPuzzleAt("2027-02-28").toISOString()).toBe("2027-03-01T00:00:00.000Z");
  });

  it("take late answers for 30 minutes, then finish", () => {
    expect(acceptsAnswers("2027-02-28", at("2027-03-01T00:29:59Z"))).toBe(true);
    expect(acceptsAnswers("2027-02-28", at("2027-03-01T00:30:00Z"))).toBe(false);
    expect(isFinished("2027-02-28", at("2027-03-01T00:30:30Z"))).toBe(false);
    expect(isFinished("2027-02-28", at("2027-03-01T00:31:00Z"))).toBe(true);
  });

  it("open a puzzle to practise only once nobody can still win it", () => {
    const early = at("2027-03-01T00:10:00Z");
    expect(lastFinishedDay(early)).toBe("2027-02-27");
    expect(canPractise("2027-02-28", early)).toBe(false);
    const later = at("2027-03-01T00:31:00Z");
    expect(canPractise("2027-02-28", later)).toBe(true);
    expect(canPractise("2027-03-01", later)).toBe(false);
    expect(canPractise("2027-03-02", later)).toBe(false);
    expect(canPractise("2027-01-30", later)).toBe(true);
    expect(canPractise("2027-01-29", later)).toBe(false);
  });
});

describe("ranks", () => {
  it("are shared by equal values, and the next one skips", () => {
    expect(withRanks([5, 5, 9, 12, 12].map((n) => ({ n })), (row) => row.n).map((row) => row.rank)).toEqual([1, 1, 3, 4, 4]);
    expect(withRanks([] as { n: number }[], (row) => row.n)).toEqual([]);
  });
});

describe("the catalog", () => {
  it("has a working game behind every entry", () => {
    for (const id of GAME_IDS) {
      expect(GAMES[id].id).toBe(id);
      const game = gameById(id);
      expect(game.id).toBe(id);
      const { puzzle, key } = game.make({ day: "2027-03-01", avoid: new Set(), random: (max) => Math.floor(Math.random() * max) });
      expect(key.length).toBeGreaterThan(0);
      expect(key.length).toBeLessThanOrEqual(200);
      // Stored as JSON and read back before it is used.
      const stored: unknown = JSON.parse(JSON.stringify(puzzle));
      expect(stored).toEqual(puzzle);
      expect(game.check(stored, null).ok).toBe(false);
    }
  });
});
