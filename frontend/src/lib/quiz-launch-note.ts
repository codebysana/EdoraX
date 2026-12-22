type Category = { weight: number } | null;

/**
 * The line on the quiz start page. The score split is named only when the quiz has both kinds of
 * question: with one kind, that kind counts for the whole score and there is nothing to split.
 */
export function quizLaunchNote(assessment: { deterministic: Category; ai: Category } | null): string {
  const intro = "Work through one question at a time in a focused window.";
  if (!assessment?.deterministic || !assessment.ai) return intro;
  return `${intro} Automatic questions count for ${assessment.deterministic.weight}% and AI-graded written answers count for ${assessment.ai.weight}%.`;
}
