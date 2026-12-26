/** "2 checklist items and 1 learning log answer", or null when the counts are not known. */
export function describeReflectionGaps(
  gaps?: { checklistItems: number; learningLogAnswers: number }
): string | null {
  if (!gaps) return null;
  const parts: string[] = [];
  if (gaps.checklistItems > 0) {
    parts.push(`${gaps.checklistItems} checklist ${gaps.checklistItems === 1 ? "item" : "items"}`);
  }
  if (gaps.learningLogAnswers > 0) {
    parts.push(`${gaps.learningLogAnswers} learning log ${gaps.learningLogAnswers === 1 ? "answer" : "answers"}`);
  }
  return parts.length > 0 ? parts.join(" and ") : null;
}
