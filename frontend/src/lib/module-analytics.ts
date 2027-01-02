import type { ChapterDiagnosticsRow } from "@/shared/api/teach-diagnostics";
import type { CourseScoreReportChapter } from "@/shared/api/course-scores";

export type ModuleHealthStatus = "healthy" | "watch" | "struggling";

export interface WeakChapterOutlier {
  chapterId: string;
  chapterTitle: string;
  reason: string;
  struggleScore: number;
  completionRate: number;
  avgScorePercent: number | null;
}

export interface ModuleDiagnosticsRow {
  moduleId: string;
  moduleTitle: string;
  order: number;
  chapterCount: number;
  startedCount: number;
  dropOffCount: number;
  avgCompletionRate: number;
  avgScorePercent: number | null;
  totalStudySeconds: number;
  openHelpThreads: number;
  pendingReviews: number;
  avgLearnerRating: number | null;
  maxStruggleScore: number;
  health: ModuleHealthStatus;
  /** Chapters flagged as weak even when the module average appears healthy. */
  weakChapters: WeakChapterOutlier[];
  chapters: ChapterDiagnosticsRow[];
}

export interface WeakScoreChapterOutlier {
  chapterId: string;
  chapterTitle: string;
  label: string;
  average: number;
  count: number;
}

export interface ModuleScoreRow {
  moduleKey: string;
  moduleTitle: string;
  order: number;
  chapterCount: number;
  count: number;
  average: number | null;
  distribution: number[];
  tags: Array<{ key: string; label: string; count: number }>;
  weakChapters: WeakScoreChapterOutlier[];
  chapters: CourseScoreReportChapter[];
}

function outlierReason(ch: ChapterDiagnosticsRow): string | null {
  const parts: string[] = [];
  if (ch.struggleScore >= 60) parts.push(`high struggle (${ch.struggleScore})`);
  if (ch.startedCount >= 2 && ch.completionRate < 50) parts.push(`${Math.round(ch.completionRate)}% completion`);
  if (
    ch.failedCount >= 2 &&
    ch.attemptsCount >= 3 &&
    ch.avgScorePercent !== null &&
    ch.avgScorePercent < 55
  ) {
    parts.push(`${Math.round(ch.avgScorePercent)}% avg score`);
  }
  if (ch.avgLearnerRating !== null && ch.avgLearnerRating < 7) parts.push(`rated ${ch.avgLearnerRating.toFixed(1)}/10`);
  if (parts.length === 0) return null;
  return parts.join(", ");
}

/**
 * Aggregates chapter-level diagnostics into module-first rows while surfacing
 * weak-chapter outliers so an isolated problem chapter is never hidden by a healthy module average.
 */
export function aggregateModuleDiagnostics(
  chapters: readonly ChapterDiagnosticsRow[]
): ModuleDiagnosticsRow[] {
  if (chapters.length === 0) return [];

  const groups = new Map<string, ChapterDiagnosticsRow[]>();
  for (const ch of chapters) {
    const key = ch.moduleId || `unassigned:${ch.moduleTitle || "General"}`;
    const list = groups.get(key);
    if (list) list.push(ch);
    else groups.set(key, [ch]);
  }

  const rows: ModuleDiagnosticsRow[] = [];
  let idx = 0;

  for (const [moduleId, list] of groups.entries()) {
    const ordered = [...list].sort((a, b) => a.order - b.order);
    const first = ordered[0]!;
    const startedChapters = ordered.filter((c) => c.startedCount > 0);

    // Weighted completion rate across started chapters (falls back to simple average when none started).
    let weightedCompletionSum = 0;
    let totalStarted = 0;
    for (const c of startedChapters) {
      weightedCompletionSum += c.completionRate * c.startedCount;
      totalStarted += c.startedCount;
    }
    const avgCompletionRate =
      totalStarted > 0
        ? Math.round(weightedCompletionSum / totalStarted)
        : Math.round(ordered.reduce((s, c) => s + c.completionRate, 0) / ordered.length);

    // Weighted score percent across chapters that have graded scores.
    const scoredChapters = ordered.filter((c) => c.avgScorePercent !== null);
    let avgScorePercent: number | null = null;
    if (scoredChapters.length > 0) {
      const weightSum = scoredChapters.reduce((s, c) => s + Math.max(1, c.attemptsCount || c.startedCount), 0);
      const scoreSum = scoredChapters.reduce(
        (s, c) => s + (c.avgScorePercent ?? 0) * Math.max(1, c.attemptsCount || c.startedCount),
        0
      );
      avgScorePercent = Math.round(scoreSum / weightSum);
    }

    // Average learner rating across rated chapters in this module.
    const ratedChapters = ordered.filter((c) => c.avgLearnerRating !== null);
    const avgLearnerRating =
      ratedChapters.length > 0
        ? Number(
            (
              ratedChapters.reduce((s, c) => s + (c.avgLearnerRating ?? 0), 0) / ratedChapters.length
            ).toFixed(1)
          )
        : null;

    const totalStudySeconds = ordered.reduce((s, c) => s + c.avgStudySeconds * Math.max(1, c.startedCount), 0);
    const dropOffCount = ordered.reduce((s, c) => s + c.dropOffCount, 0);
    const openHelpThreads = ordered.reduce((s, c) => s + c.openHelpThreads, 0);
    const pendingReviews = ordered.reduce((s, c) => s + c.pendingReviews, 0);
    const maxStruggleScore = ordered.reduce((max, c) => Math.max(max, c.struggleScore), 0);
    const startedCount = ordered.reduce((max, c) => Math.max(max, c.startedCount), 0);

    const weakChapters: WeakChapterOutlier[] = [];
    for (const c of ordered) {
      const reason = outlierReason(c);
      if (reason) {
        weakChapters.push({
          chapterId: c.chapterId,
          chapterTitle: c.chapterTitle,
          reason,
          struggleScore: c.struggleScore,
          completionRate: Math.round(c.completionRate),
          avgScorePercent: c.avgScorePercent !== null ? Math.round(c.avgScorePercent) : null,
        });
      }
    }

    const health: ModuleHealthStatus =
      maxStruggleScore >= 60 || (startedCount > 0 && avgCompletionRate < 50)
        ? "struggling"
        : maxStruggleScore >= 40 || weakChapters.length > 0 || openHelpThreads >= 2
          ? "watch"
          : "healthy";

    rows.push({
      moduleId,
      moduleTitle: first.moduleTitle || "General",
      order: idx++,
      chapterCount: ordered.length,
      startedCount,
      dropOffCount,
      avgCompletionRate,
      avgScorePercent,
      totalStudySeconds,
      openHelpThreads,
      pendingReviews,
      avgLearnerRating,
      maxStruggleScore,
      health,
      weakChapters,
      chapters: ordered,
    });
  }

  return rows;
}

function moduleScoreGroupKey(ch: CourseScoreReportChapter, fallbackTitle: string): string {
  const pos = /^(\d+)\./.exec(ch.label.trim())?.[1];
  return pos ? `pos:${pos}` : `title:${fallbackTitle}`;
}

/**
 * Groups chapter score rows into module-first summaries while explicitly flagging
 * any chapter whose average falls below `attentionBelow`.
 */
export function aggregateModuleScores(
  chapters: readonly CourseScoreReportChapter[],
  attentionBelow: number,
  sort: "course" | "worst" = "course"
): ModuleScoreRow[] {
  if (chapters.length === 0) return [];

  const groups = new Map<string, { moduleTitle: string; chapters: CourseScoreReportChapter[] }>();
  for (const ch of chapters) {
    const title = ch.moduleTitle?.trim() || "General";
    const key = moduleScoreGroupKey(ch, title);
    const group = groups.get(key);
    if (group) group.chapters.push(ch);
    else groups.set(key, { moduleTitle: title, chapters: [ch] });
  }

  const rows: ModuleScoreRow[] = [];
  let idx = 0;

  for (const [groupKey, { moduleTitle, chapters: list }] of groups.entries()) {
    const distribution = Array.from({ length: 10 }, () => 0);
    const tagMap = new Map<string, { key: string; label: string; count: number }>();
    let totalCount = 0;
    let weightedSum = 0;

    const weakChapters: WeakScoreChapterOutlier[] = [];

    for (const ch of list) {
      if (ch.average !== null && ch.count > 0) {
        totalCount += ch.count;
        weightedSum += ch.average * ch.count;
        if (ch.average < attentionBelow) {
          weakChapters.push({
            chapterId: ch.chapterId,
            chapterTitle: ch.title,
            label: ch.label,
            average: Number(ch.average.toFixed(1)),
            count: ch.count,
          });
        }
      }
      for (let i = 0; i < 10; i++) {
        distribution[i] = (distribution[i] ?? 0) + (ch.distribution[i] ?? 0);
      }
      for (const tag of ch.tags) {
        const existing = tagMap.get(tag.key);
        if (existing) existing.count += tag.count;
        else tagMap.set(tag.key, { ...tag });
      }
    }

    const average = totalCount > 0 ? Number((weightedSum / totalCount).toFixed(1)) : null;
    const tags = [...tagMap.values()].sort((a, b) => b.count - a.count);

    rows.push({
      moduleKey: groupKey,
      moduleTitle,
      order: idx++,
      chapterCount: list.length,
      count: totalCount,
      average,
      distribution,
      tags,
      weakChapters,
      chapters: [...list],
    });
  }

  if (sort === "worst") {
    rows.sort((a, b) => {
      if (a.average === null && b.average === null) return a.order - b.order;
      if (a.average === null) return 1;
      if (b.average === null) return -1;
      return a.average - b.average;
    });
  }

  return rows;
}
