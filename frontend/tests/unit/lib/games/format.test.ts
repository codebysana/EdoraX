import { describe, expect, it } from "vitest";
import { clockText, dayText, isDay, placeText, resultText, shiftDay, untilText } from "@/lib/games/format";

describe("puzzle page text", () => {
  it("writes times, places and days", () => {
    expect([0, 42, 600, 3725].map(clockText)).toEqual(["0:00", "0:42", "10:00", "1:02:05"]);
    expect([1, 2, 3, 4, 11, 12, 13, 21, 112].map(placeText)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "112th"]);
    expect(dayText("2026-12-27")).toBe("Sun 27 Dec");
    expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("knows a real day from any other text in a link", () => {
    expect(["2026-12-27", "2028-02-29"].every(isDay)).toBe(true);
    expect(["", "abc", "2026-02-30", "2026-13-01", "2026-1-1", "2026-12-27T00:00"].some(isDay)).toBe(false);
  });

  it("counts down to the next puzzle and stops at zero", () => {
    const noon = Date.parse("2026-12-27T12:00:00Z");
    expect(untilText("2026-12-27T15:20:00Z", noon)).toBe("3 h 20 min");
    expect(untilText("2026-12-27T12:00:30Z", noon)).toBe("1 min");
    expect(untilText("2026-12-27T12:00:00Z", noon)).toBeNull();
  });

  it("copies a result without the answer", () => {
    const text = resultText({ name: "Two Dozen", day: "2026-12-27", seconds: 42, streak: 5, url: "https://www.edorax.com/puzzles/two-dozen" });
    expect(text).toBe("Two Dozen, Sun 27 Dec: solved in 0:42, 5 days in a row\nhttps://www.edorax.com/puzzles/two-dozen");
  });
});
