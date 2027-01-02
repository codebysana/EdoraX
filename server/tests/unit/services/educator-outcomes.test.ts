import { describe, expect, it } from "vitest";
import { summarizeOutcomes } from "../../../src/services/organizations/educator-outcomes.js";

const row = (totalScore: number, maxScore = 100) => ({
  totalScore, maxScore, percentComplete: 80, completedAt: null,
  lifecycle: "ACTIVE", status: "ACTIVE",
});

describe("educator outcomes", () => {
  it("keeps class distributions independent from the organization", () => {
    const a = [{ ...row(95), status: "COMPLETED" }, row(65)];
    const b = [row(45)];
    expect(summarizeOutcomes(a).completionRatePercent).toEqual(50);
    expect(summarizeOutcomes(b).completionRatePercent).toEqual(0);
    expect(summarizeOutcomes([...a, ...b]).completionRatePercent).toEqual(33);
    expect(summarizeOutcomes(a).scoreDistribution.map(x => x.count)).toEqual([1, 0, 1, 0]);
    expect(summarizeOutcomes(b).scoreDistribution.map(x => x.count)).toEqual([0, 0, 0, 1]);
  });

  it("distinguishes no grades from scored zero and handles bracket boundaries", () => {
    const result = summarizeOutcomes([row(0, 0), row(0), row(60), row(80), row(90)]);
    expect(result.scoreDistribution.map(x => x.count)).toEqual([1, 1, 1, 1]);
    expect([result.gradedEnrollments, result.avgScorePercent]).toEqual([4, 58]);
  });

  it("leaves rates undefined for an empty cohort", () => {
    const result = summarizeOutcomes([]);
    expect([result.completionRatePercent, result.avgScorePercent]).toEqual([null, null]);
    expect(result.progressDistribution.reduce((sum, x) => sum + x.count, 0)).toEqual(0);
  });

  it("keeps average progress distinct from recorded completions", () => {
    const result = summarizeOutcomes([{ ...row(0, 0), percentComplete: 100 }]);
    expect([result.completedEnrollments, result.completionRatePercent, result.avgScorePercent]).toEqual([0, 0, null]);
    expect(result.progressDistribution.find(x => x.label === "100% without completion")?.count).toEqual(1);
  });
});
