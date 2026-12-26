import { describe, expect, it } from "vitest";
import { describeReflectionGaps } from "@/components/learn/reflection-gaps";

describe("describeReflectionGaps", () => {
  it("says nothing when the counts are unknown or zero", () => {
    expect(describeReflectionGaps(undefined)).toBeNull();
    expect(describeReflectionGaps({ checklistItems: 0, learningLogAnswers: 0 })).toBeNull();
  });

  it("names a single missing checklist item", () => {
    expect(describeReflectionGaps({ checklistItems: 1, learningLogAnswers: 0 })).toBe("1 checklist item");
  });

  it("names a single missing learning log answer", () => {
    expect(describeReflectionGaps({ checklistItems: 0, learningLogAnswers: 1 })).toBe("1 learning log answer");
  });

  it("joins both kinds with plurals", () => {
    expect(describeReflectionGaps({ checklistItems: 2, learningLogAnswers: 3 })).toBe(
      "2 checklist items and 3 learning log answers"
    );
  });
});
