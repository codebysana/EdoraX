import { describe, expect, it } from "vitest";
import { checkCableRun, directionTo, tileTowards, type CableRunPuzzle } from "../../../../src/shared/games/cable-run.js";
import { cableRun, fullPath, makeCableRun } from "../../../../src/services/games/cable-run.js";
import { shiftDayKey } from "../../../../src/shared/lib/local-date.js";
import { seeded } from "./seeded.js";
import { solveCableRun } from "./solve-cable-run.js";

// 0 1 2
// 3 4 5     plugs at 0, 4 and 8; tile 5 is one-way, to the left
// 6 7 8
const SMALL: CableRunPuzzle = { size: 3, plugs: [0, 4, 8], oneWay: [{ tile: 5, direction: "left" }], level: "easy" };
const RIGHT = [0, 1, 2, 5, 4, 3, 6, 7, 8];

describe("the rules", () => {
  it("accept a cable that covers every tile in order", () => {
    expect(checkCableRun(SMALL, RIGHT)).toEqual({ ok: true });
  });

  it("explain each kind of mistake", () => {
    const reason = (path: number[], puzzle = SMALL) => {
      const result = checkCableRun(puzzle, path);
      return result.ok ? null : result.reason;
    };
    expect(reason([1, 0])).toBe("Start at plug 1.");
    expect(reason([])).toBe("Start at plug 1.");
    expect(reason([0, 4])).toContain("not diagonally");
    // Tiles 2 and 3 are next to each other in the list but not on the board.
    expect(reason([0, 1, 2, 3])).toContain("not diagonally");
    expect(reason([0, 1, 0])).toContain("cross itself");
    expect(reason([0, 1, 2, 5, 8])).toContain("direction of its arrow");
    expect(reason([0, 3, 6, 7, 8])).toBe("Plug 2 comes before plug 3.");
    expect(reason([0, 1, 4, 7, 8, 5])).toContain("ends at the last plug");
    expect(reason([0, 1, 4, 7, 8])).toContain("every tile");
    expect(reason(RIGHT, { ...SMALL, plugs: [0, 4] })).toContain("ends at the last plug");
  });

  it("accept a different cable than the one the puzzle was made from", () => {
    const open: CableRunPuzzle = { size: 3, plugs: [0, 8], oneWay: [], level: "easy" };
    expect(checkCableRun(open, RIGHT).ok).toBe(true);
    expect(checkCableRun(open, [0, 3, 6, 7, 4, 1, 2, 5, 8]).ok).toBe(true);
  });
});

describe("the maker", () => {
  it("draws cables that cover the whole board, and different ones", () => {
    const random = seeded(3);
    const paths = Array.from({ length: 50 }, () => fullPath(6, random));
    for (const path of paths) {
      expect(new Set(path).size).toBe(36);
      path.slice(1).forEach((tile, i) => expect(directionTo(6, path[i]!, tile)).not.toBeNull());
    }
    expect(new Set(paths.map((path) => path.join())).size).toBe(50);
  });

  it("makes puzzles its own cable solves, with every mark on its own tile, and never sends the cable", () => {
    const random = seeded(9);
    for (const level of ["easy", "medium", "hard"] as const) {
      for (let i = 0; i < 100; i += 1) {
        const { puzzle, cable } = makeCableRun(level, random);
        expect(cableRun.check(puzzle, { path: cable }).ok).toBe(true);
        const marked = [...puzzle.plugs, ...puzzle.oneWay.map((entry) => entry.tile)];
        expect(new Set(marked).size).toBe(marked.length);
        expect(puzzle.oneWay.every((entry) => tileTowards(puzzle.size, entry.tile, entry.direction) !== null)).toBe(true);
        expect(Object.keys(puzzle).sort()).toEqual(["level", "oneWay", "plugs", "size"]);
      }
    }
  });

  it("can be solved from the board alone, without knowing the cable", () => {
    const random = seeded(24);
    for (let i = 0; i < 10; i += 1) {
      const { puzzle } = makeCableRun("easy", random);
      const path = solveCableRun(puzzle);
      expect(path, `puzzle ${i}`).not.toBeNull();
      expect(cableRun.check(puzzle, { path })).toEqual({ ok: true, answer: { path } });
    }
  });

  it("does not repeat a recent puzzle and refuses answers of the wrong shape", () => {
    const seen = new Set<string>();
    const random = seeded(5);
    for (let i = 0; i < 120; i += 1) {
      const { key } = cableRun.make({ day: shiftDayKey("2027-01-01", i), avoid: seen, random });
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
    for (const answer of [null, {}, { path: [] }, { path: ["0"] }, { path: [0, 99] }]) expect(cableRun.check(SMALL, answer).ok).toBe(false);
  });
});
