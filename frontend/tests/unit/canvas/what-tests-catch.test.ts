import { describe, expect, it } from "vitest";
import { BAD_ROWS, computeTests, describeTestsChange, testOutcome, whatTestsCatch } from "@buildment/learning-ui/canvas/what-tests-catch/data";
import { defaultValues } from "@buildment/learning-ui/canvas/renderers/slider/model";

const start = defaultValues(whatTestsCatch);
const stats = (values: Record<string, number>) => computeTests(values).stats.map((s) => s.value);

describe("what-tests-catch model", () => {
  it("starts with the chapter 7.3 example: three tests flag 14 of 20 bad rows", () => {
    expect(start).toEqual({ unique: 1, relationships: 1, positive: 1, range: 0 });
    expect(BAD_ROWS).toBe(20);
    expect(stats(start)).toEqual(["2 of 3", "14", "6"]);
    expect(computeTests(start).summary).toBe("2 of 3 tests fail and point at 14 rows. No test points at the other 6 bad rows.");
  });

  it("the try-this values: a range test catches the far prices only", () => {
    expect(stats({ ...start, range: 1 })).toEqual(["3 of 4", "18", "2"]);
    const bars = computeTests({ ...start, range: 1 }).bars ?? [];
    expect(bars.map((b) => b.display)).toEqual(["10 flagged", "4 flagged", "4 flagged", "2 missed"]);
  });

  it("removing the price above 0 test changes no row", () => {
    expect(testOutcome({ unique: 1, relationships: 1, positive: 0, range: 0 }).flagged).toBe(14);
    expect(describeTestsChange(start, { ...start, positive: 0 })).toBe(
      "Removing the price above 0 test changes no row: the tests still point at 14 bad rows and miss 6.",
    );
  });

  it("handles no tests at all", () => {
    const none = { unique: 0, relationships: 0, positive: 0, range: 0 };
    expect(stats(none)).toEqual(["0 of 0", "0", "20"]);
    expect(computeTests(none).summary).toBe("No test exists, so the build passes with all 20 bad rows in the table.");
  });

  it("describes a change in words", () => {
    expect(describeTestsChange(start, start)).toBe("Nothing changed.");
    expect(describeTestsChange(start, { ...start, unique: 0 })).toBe(
      "Removing the unique test: the tests now point at 4 bad rows (before: 14) and miss 16.",
    );
    expect(describeTestsChange(start, { ...start, unique: 0, range: 1 })).toBe(
      "Changing several tests: the tests now point at 8 bad rows (before: 14) and miss 12.",
    );
  });
});
