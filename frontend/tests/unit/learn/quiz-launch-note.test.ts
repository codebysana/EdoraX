import { describe, expect, it } from "vitest";
import { quizLaunchNote } from "@/lib/quiz-launch-note";

describe("the quiz start page", () => {
  it("does not mention written answers when the quiz has none", () => {
    expect(quizLaunchNote({ deterministic: { weight: 100 }, ai: null })).toBe("Work through one question at a time in a focused window.");
    expect(quizLaunchNote(null)).not.toContain("written");
  });

  it("names the split when the quiz has both kinds of question", () => {
    expect(quizLaunchNote({ deterministic: { weight: 80 }, ai: { weight: 20 } })).toContain(
      "Automatic questions count for 80% and AI-graded written answers count for 20%.",
    );
  });
});
