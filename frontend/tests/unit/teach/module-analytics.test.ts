import { describe, expect, it } from "vitest";
import { aggregateModuleDiagnostics, aggregateModuleScores } from "@/lib/module-analytics";
import type { ChapterDiagnosticsRow } from "@/shared/api/teach-diagnostics";
import type { CourseScoreReportChapter } from "@/shared/api/course-scores";

function makeDiagChapter(overrides: Partial<ChapterDiagnosticsRow>): ChapterDiagnosticsRow {
  return {
    chapterId: "ch-1",
    chapterTitle: "Chapter 1",
    moduleId: "mod-1",
    moduleTitle: "Module 1",
    order: 1,
    startedCount: 8,
    completedCount: 7,
    dropOffCount: 1,
    completionRate: 88,
    avgStudySeconds: 1200,
    avgScorePercent: 85,
    attemptsCount: 8,
    failedCount: 1,
    retryCount: 0,
    openHelpThreads: 0,
    totalHelpThreads: 0,
    lessonReports: 0,
    pendingReviews: 0,
    avgLearnerRating: 8.8,
    struggleScore: 18,
    ...overrides,
  };
}

describe("aggregateModuleDiagnostics", () => {
  it("groups chapters into module rows in course order with weighted completion and score", () => {
    const chapters: ChapterDiagnosticsRow[] = [
      makeDiagChapter({ chapterId: "c1", order: 1, moduleId: "m1", moduleTitle: "Architecture", startedCount: 10, completionRate: 90, avgScorePercent: 90, attemptsCount: 10 }),
      makeDiagChapter({ chapterId: "c2", order: 2, moduleId: "m1", moduleTitle: "Architecture", startedCount: 10, completionRate: 80, avgScorePercent: 80, attemptsCount: 10 }),
      makeDiagChapter({ chapterId: "c3", order: 3, moduleId: "m2", moduleTitle: "Payouts", startedCount: 6, completionRate: 50, avgScorePercent: 60, attemptsCount: 6, openHelpThreads: 2 }),
    ];

    const modules = aggregateModuleDiagnostics(chapters);
    expect(modules).toHaveLength(2);
    expect(modules[0]!.moduleTitle).toBe("Architecture");
    expect(modules[0]!.chapterCount).toBe(2);
    expect(modules[0]!.avgCompletionRate).toBe(85);
    expect(modules[0]!.avgScorePercent).toBe(85);
    expect(modules[0]!.health).toBe("healthy");

    expect(modules[1]!.moduleTitle).toBe("Payouts");
    expect(modules[1]!.openHelpThreads).toBe(2);
    expect(modules[1]!.health).toBe("watch");
  });

  it("flags a weak chapter outlier even when the rest of the module is healthy", () => {
    const chapters: ChapterDiagnosticsRow[] = [
      makeDiagChapter({ chapterId: "c1", chapterTitle: "Intro", order: 1, completionRate: 95, avgScorePercent: 92, struggleScore: 10 }),
      makeDiagChapter({ chapterId: "c2", chapterTitle: "Core flow", order: 2, completionRate: 90, avgScorePercent: 88, struggleScore: 15 }),
      makeDiagChapter({
        chapterId: "c3",
        chapterTitle: "Escrow ledger",
        order: 3,
        completionRate: 42,
        avgScorePercent: 48,
        avgLearnerRating: 6.0,
        struggleScore: 74,
      }),
    ];

    const modules = aggregateModuleDiagnostics(chapters);
    expect(modules).toHaveLength(1);
    expect(modules[0]!.avgCompletionRate).toBeGreaterThan(70);
    expect(modules[0]!.weakChapters).toHaveLength(1);
    expect(modules[0]!.weakChapters[0]!.chapterTitle).toBe("Escrow ledger");
    expect(modules[0]!.weakChapters[0]!.reason).toContain("high struggle");
    expect(modules[0]!.health).toBe("struggling");
  });

  it("does not flag a healthy high-completion chapter with ungraded zero-failure exercises as weak", () => {
    const chapters: ChapterDiagnosticsRow[] = [
      makeDiagChapter({
        chapterId: "c1",
        chapterTitle: "Production checklist",
        order: 1,
        startedCount: 4,
        completedCount: 4,
        completionRate: 100,
        avgScorePercent: 25,
        attemptsCount: 2,
        failedCount: 0,
        avgLearnerRating: 9.5,
        struggleScore: 12,
      }),
    ];

    const modules = aggregateModuleDiagnostics(chapters);
    expect(modules).toHaveLength(1);
    expect(modules[0]!.weakChapters).toHaveLength(0);
    expect(modules[0]!.health).toBe("healthy");
  });

  it("returns empty array for empty input", () => {
    expect(aggregateModuleDiagnostics([])).toEqual([]);
  });
});

describe("aggregateModuleScores", () => {
  it("groups chapter scores by module, merges tags, and flags chapters below threshold", () => {
    const chapters: CourseScoreReportChapter[] = [
      {
        chapterId: "c1",
        moduleTitle: "Architecture",
        title: "Tenant model",
        label: "01.01",
        count: 4,
        average: 9.0,
        distribution: [0, 0, 0, 0, 0, 0, 0, 0, 4, 0],
        tags: [{ key: "clear", label: "Clear", count: 3 }],
      },
      {
        chapterId: "c2",
        moduleTitle: "Orders & Payouts",
        title: "Order state machine",
        label: "03.01",
        count: 3,
        average: 8.5,
        distribution: [0, 0, 0, 0, 0, 0, 0, 1, 2, 0],
        tags: [],
      },
      {
        chapterId: "c3",
        moduleTitle: "Orders & Payouts",
        title: "Escrow ledger",
        label: "03.02",
        count: 3,
        average: 6.0,
        distribution: [0, 0, 0, 0, 0, 3, 0, 0, 0, 0],
        tags: [{ key: "confusing", label: "Confusing", count: 2 }],
      },
    ];

    const modules = aggregateModuleScores(chapters, 7, "worst");
    expect(modules).toHaveLength(2);
    expect(modules[0]!.moduleTitle).toBe("Orders & Payouts");
    expect(modules[0]!.average).toBe(7.3);
    expect(modules[0]!.weakChapters).toHaveLength(1);
    expect(modules[0]!.weakChapters[0]!.chapterTitle).toBe("Escrow ledger");
    expect(modules[0]!.tags[0]!.key).toBe("confusing");
  });

  it("keeps two modules with the same title separate by their label position", () => {
    const chapters: CourseScoreReportChapter[] = [
      {
        chapterId: "c1",
        moduleTitle: "Practice",
        title: "Warm-up",
        label: "01.01",
        count: 4,
        average: 9.0,
        distribution: [0, 0, 0, 0, 0, 0, 0, 0, 4, 0],
        tags: [{ key: "clear", label: "Clear", count: 3 }],
      },
      {
        chapterId: "c2",
        moduleTitle: "Practice",
        title: "Final drill",
        label: "04.01",
        count: 2,
        average: 5.5,
        distribution: [0, 0, 0, 0, 1, 1, 0, 0, 0, 0],
        tags: [{ key: "too_hard", label: "Too hard", count: 2 }],
      },
    ];

    const modules = aggregateModuleScores(chapters, 7, "course");
    expect(modules).toHaveLength(2);
    expect(modules[0]!.moduleKey).toBe("pos:01");
    expect(modules[0]!.average).toBe(9.0);
    expect(modules[0]!.weakChapters).toHaveLength(0);
    expect(modules[1]!.moduleKey).toBe("pos:04");
    expect(modules[1]!.average).toBe(5.5);
    expect(modules[1]!.weakChapters).toHaveLength(1);
    expect(modules[1]!.tags[0]!.key).toBe("too_hard");
  });
});
