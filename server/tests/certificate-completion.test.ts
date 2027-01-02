import { expect, it } from "vitest";
import { hasFullCompletion } from "../src/services/certificates/completion.js";

const finished = new Date("2026-01-01");
it.each([
  [0, null, false],
  [90, finished, false],
  [99.9, finished, false],
  [100, null, false],
  [100, finished, true],
  [101, finished, false],
] as const)("checks progress %s and completion date %s", (percentComplete, completedAt, expected) => {
  expect(hasFullCompletion({ percentComplete, completedAt })).toBe(expected);
});
