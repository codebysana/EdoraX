import { describe, expect, it } from "vitest";
import { summarizeProgress } from "../../../src/services/organizations/educator-progress.js";

const row = (percentComplete: number) => ({
  percentComplete, status: "ACTIVE", lifecycle: "ACTIVE", completedAt: null,
});

describe("educator enrollment progress", () => {
  it("handles an empty organization", () => {
    const result = summarizeProgress([]);
    expect([result.rate, result.inProgress, result.counts.completed]).toEqual([0, 0, 0]);
  });

  it("keeps 100% progress separate until completion is recorded", () => {
    const result = summarizeProgress([row(100), { ...row(100), status: "COMPLETED" }]);
    expect([result.counts.pending, result.inProgress, result.counts.completed, result.rate]).toEqual([1, 1, 1, 50]);
  });

  it("accepts each completion signal even when progress is stale", () => {
    const result = summarizeProgress([
      { ...row(0), status: "COMPLETED" },
      { ...row(25), lifecycle: "COMPLETED" },
      { ...row(90), completedAt: new Date(0) },
    ]);
    expect([result.rate, result.counts.completed, result.inProgress]).toEqual([100, 3, 0]);
  });

  it("counts each enrollment in exactly one bucket", () => {
    const result = summarizeProgress([0, 1, 25, 26, 50, 51, 75, 76, 99, 100].map(row));
    expect(result.counts).toEqual({ notStarted: 1, q1: 2, q2: 2, q3: 2, q4: 2, pending: 1, completed: 0 });
    expect(result.inProgress).toEqual(9);
  });
});
