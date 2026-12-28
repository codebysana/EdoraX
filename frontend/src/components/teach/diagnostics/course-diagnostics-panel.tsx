"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import type { CourseDiagnosticsView } from "@/shared/api/teach-diagnostics";
import type { CourseScoreReport } from "@/shared/api/course-scores";
import { aggregateModuleDiagnostics } from "@/lib/module-analytics";
import { TeachIcon } from "@/components/teach/teach-icons";
import { IssueSymbol } from "@/components/teach/issue-symbol";
import { CourseScoreReportView } from "@/components/reports/course-score-report";
import { formatStudyAmount } from "@/lib/format-study-duration";
import { cn } from "@/lib/utils";

export type DiagnosticsViewTab = "modules" | "exercises" | "ratings";

function formatBlockType(type: string): string {
  return type.toLowerCase().replaceAll("_", " ");
}

function HealthBadge({
  health,
  weakCount,
}: {
  health: "healthy" | "watch" | "struggling";
  weakCount: number;
}) {
  if (weakCount > 0) {
    return (
      <IssueSymbol
        kind="stuck"
        label={`${weakCount} weak ${weakCount === 1 ? "chapter" : "chapters"}`}
      />
    );
  }
  if (health === "struggling") {
    return <IssueSymbol kind="stuck" label="Struggling" />;
  }
  if (health === "watch") {
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded-md bg-amber-600 px-2 py-0.5 text-[11px] font-semibold text-white">
        Watch
      </span>
    );
  }
  return (
    <span className="inline-flex items-center whitespace-nowrap rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white">
      Healthy
    </span>
  );
}

export function CourseDiagnosticsPanel({
  diagnostics,
  scoreReport,
  initialTab = "modules",
  initialModuleId,
  chapterSort = "course",
}: {
  diagnostics: CourseDiagnosticsView;
  scoreReport: CourseScoreReport | null;
  initialTab?: DiagnosticsViewTab;
  initialModuleId?: string | null;
  chapterSort?: "course" | "worst";
}) {
  const [activeTab, setActiveTab] = useState<DiagnosticsViewTab>(initialTab);
  const { course, enrolledCount, chapters, hardestBlocks, suggestions } = diagnostics;

  const moduleRows = useMemo(() => aggregateModuleDiagnostics(chapters), [chapters]);

  // Expand requested `?module=` or the first module that has a weak-chapter outlier.
  const [expandedModules, setExpandedModules] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    if (initialModuleId && moduleRows.some((m) => m.moduleId === initialModuleId)) {
      initial.add(initialModuleId);
    } else {
      const firstWeak = moduleRows.find((m) => m.weakChapters.length > 0 || m.health === "struggling");
      if (firstWeak) initial.add(firstWeak.moduleId);
    }
    return initial;
  });

  function toggleModule(moduleId: string) {
    setExpandedModules((prev) => {
      const next = new Set(prev);
      if (next.has(moduleId)) next.delete(moduleId);
      else next.add(moduleId);
      return next;
    });
  }

  const ratingsTabBadge = useMemo(() => {
    if (!scoreReport) return undefined;
    if (scoreReport.summary.average !== null) {
      return `${scoreReport.summary.average.toFixed(1)}/10`;
    }
    const chapterRatingsCount = scoreReport.chapters.reduce((sum, ch) => sum + ch.count, 0);
    return chapterRatingsCount > 0 ? chapterRatingsCount : scoreReport.summary.count;
  }, [scoreReport]);

  const tabs: Array<{ id: DiagnosticsViewTab; label: string; count?: number | string }> = [
    { id: "modules", label: "Modules", count: moduleRows.length },
    { id: "exercises", label: "Hardest exercises", count: hardestBlocks.length },
    {
      id: "ratings",
      label: "Learner ratings",
      count: ratingsTabBadge,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Clean 3-tab underline bar */}
      <div className="border-b border-border">
        <div
          role="tablist"
          aria-label="Course diagnostics sections"
          className="flex min-w-0 gap-6 overflow-x-auto [scrollbar-width:none]"
        >
          {tabs.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "relative -mb-px inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  selected
                    ? "border-primary font-semibold text-primary"
                    : "border-transparent font-medium text-muted-foreground hover:text-foreground"
                )}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined ? (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[11px] leading-none tabular-nums",
                      selected
                        ? "bg-primary/12 font-semibold text-primary"
                        : "bg-muted font-medium text-muted-foreground"
                    )}
                  >
                    {tab.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {enrolledCount === 0 && activeTab !== "ratings" ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed bg-card/50 px-6 py-14 text-center">
          <span className="grid size-11 place-items-center rounded-xl border bg-background text-muted-foreground">
            <TeachIcon name="diagnostics" className="size-5" />
          </span>
          <h2 className="mt-3 text-base font-semibold text-foreground">No learner activity yet</h2>
          <p className="mt-1 max-w-sm text-sm leading-6 text-muted-foreground">
            Invite learners to this course to see module drop-offs, weak chapters, and hardest exercises.
          </p>
        </div>
      ) : null}

      {/* Tab 1: Modules (default module-first view with inline chapter drill-down) */}
      {activeTab === "modules" && enrolledCount > 0 ? (
        <div className="space-y-6">
          {/* Compact Priority Fixes card (only shown when real actionable items exist) */}
          {suggestions.length > 0 ? (
            <section
              aria-labelledby="priority-fixes-heading"
              className="overflow-hidden rounded-xl border border-border bg-card"
            >
              <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-3">
                <div className="flex items-center gap-2">
                  <h2 id="priority-fixes-heading" className="text-sm font-semibold text-foreground">
                    Priority fixes
                  </h2>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold tabular-nums text-foreground">
                    {suggestions.length}
                  </span>
                </div>
                <span className="text-xs text-muted-foreground">
                  Ranked by drop-offs, quiz misses, ratings, and open questions
                </span>
              </div>
              <ul className="divide-y divide-border">
                {suggestions.slice(0, 4).map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span className="mt-0.5 shrink-0">
                        <IssueSymbol
                          kind={item.priority === "high" ? "stuck" : "pending-review"}
                          compact
                        />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-semibold text-foreground">{item.title}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{item.reason}</p>
                      </div>
                    </div>
                    <Link
                      href={item.actionHref}
                      className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      <span>{item.actionLabel}</span>
                      <TeachIcon name="arrowRight" className="size-3.5" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* Module performance flat table */}
          <section
            aria-labelledby="module-performance-heading"
            className="overflow-hidden rounded-xl border border-border bg-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3.5">
              <div>
                <h2 id="module-performance-heading" className="text-[15px] font-semibold text-foreground">
                  Module performance
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Click any module row to drill into its chapters. Weak chapters are flagged even inside healthy modules.
                </p>
              </div>
            </div>

            {moduleRows.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted-foreground">
                No published modules found for this course.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[48rem] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/30 text-xs font-medium text-muted-foreground">
                      <th className="py-2.5 pl-5 pr-3 font-medium">Module</th>
                      <th className="px-3 py-2.5 font-medium">Chapters</th>
                      <th className="px-3 py-2.5 font-medium">Completion</th>
                      <th className="px-3 py-2.5 text-right font-medium">Avg score</th>
                      <th className="px-3 py-2.5 text-right font-medium">Rating</th>
                      <th className="px-3 py-2.5 text-right font-medium">Open help</th>
                      <th className="py-2.5 pl-3 pr-5 text-right font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {moduleRows.map((mod) => {
                      const isOpen = expandedModules.has(mod.moduleId);
                      const weakIds = new Set(mod.weakChapters.map((w) => w.chapterId));
                      const barColor =
                        mod.health === "struggling"
                          ? "bg-red-500"
                          : mod.health === "watch"
                            ? "bg-amber-500"
                            : "bg-emerald-500";

                      return (
                        <Fragment key={mod.moduleId}>
                          <tr className="transition-colors hover:bg-muted/30">
                            <td className="py-3.5 pl-5 pr-3">
                              <button
                                type="button"
                                onClick={() => toggleModule(mod.moduleId)}
                                aria-expanded={isOpen}
                                className="flex w-full items-center gap-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                <TeachIcon
                                  name="chevronRight"
                                  className={cn(
                                    "size-3.5 text-muted-foreground transition-transform duration-150",
                                    isOpen && "rotate-90"
                                  )}
                                />
                                <span className="font-semibold text-foreground">{mod.moduleTitle}</span>
                              </button>
                            </td>
                            <td className="px-3 py-3.5 text-xs text-muted-foreground tabular-nums">
                              {mod.chapterCount} {mod.chapterCount === 1 ? "chapter" : "chapters"}
                            </td>
                            <td className="px-3 py-3.5">
                              <div className="flex items-center gap-2.5">
                                <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted" aria-hidden>
                                  <div
                                    className={cn("h-full rounded-full", barColor)}
                                    style={{ width: `${Math.max(4, Math.min(100, mod.avgCompletionRate))}%` }}
                                  />
                                </div>
                                <span className="w-9 text-xs font-semibold tabular-nums text-foreground">
                                  {mod.avgCompletionRate}%
                                </span>
                              </div>
                            </td>
                            <td className="px-3 py-3.5 text-right text-xs font-medium tabular-nums text-foreground">
                              {mod.avgScorePercent !== null ? `${mod.avgScorePercent}%` : "-"}
                            </td>
                            <td className="px-3 py-3.5 text-right text-xs font-medium tabular-nums text-foreground">
                              {mod.avgLearnerRating !== null ? `${mod.avgLearnerRating.toFixed(1)}/10` : "-"}
                            </td>
                            <td className="px-3 py-3.5 text-right text-xs tabular-nums">
                              {mod.openHelpThreads > 0 ? (
                                <span className="font-semibold text-primary">{mod.openHelpThreads}</span>
                              ) : (
                                <span className="text-muted-foreground">0</span>
                              )}
                            </td>
                            <td className="py-3.5 pl-3 pr-5 text-right">
                              <HealthBadge health={mod.health} weakCount={mod.weakChapters.length} />
                            </td>
                          </tr>

                          {isOpen
                            ? mod.chapters.map((ch) => {
                                const isWeak = weakIds.has(ch.chapterId);
                                const chComp = Math.round(ch.completionRate);
                                return (
                                  <tr
                                    key={ch.chapterId}
                                    className="bg-muted/20 text-xs"
                                  >
                                    <td
                                      className={cn(
                                        "py-2.5 pl-11 pr-3",
                                        isWeak && "border-l-2 border-l-red-500 pl-[42px]"
                                      )}
                                      colSpan={2}
                                    >
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-medium text-foreground">{ch.chapterTitle}</span>
                                        <span className="text-[11px] text-muted-foreground tabular-nums">
                                          {formatStudyAmount(ch.avgStudySeconds)} avg
                                        </span>
                                      </div>
                                    </td>
                                    <td className="px-3 py-2.5 tabular-nums text-muted-foreground">
                                      {chComp}% ({ch.completedCount}/{ch.startedCount} started)
                                    </td>
                                    <td className="px-3 py-2.5 text-right tabular-nums text-foreground">
                                      {ch.avgScorePercent !== null ? `${Math.round(ch.avgScorePercent)}%` : "-"}
                                    </td>
                                    <td className="px-3 py-2.5 text-right tabular-nums text-foreground">
                                      {ch.avgLearnerRating !== null ? `${ch.avgLearnerRating.toFixed(1)}/10` : "-"}
                                    </td>
                                    <td className="px-3 py-2.5 text-right tabular-nums">
                                      {ch.openHelpThreads > 0 ? (
                                        <span className="font-semibold text-primary">{ch.openHelpThreads}</span>
                                      ) : (
                                        <span className="text-muted-foreground">0</span>
                                      )}
                                    </td>
                                    <td className="py-2.5 pl-3 pr-5 text-right">
                                      <div className="inline-flex items-center justify-end gap-3">
                                        {isWeak ? (
                                          <span className="inline-flex items-center gap-1 font-medium text-red-600 dark:text-red-400">
                                            <TeachIcon name="warning" className="size-3.5" />
                                            Needs work
                                          </span>
                                        ) : ch.struggleScore >= 40 ? (
                                          <span className="font-medium text-amber-700 dark:text-amber-400">
                                            Watch
                                          </span>
                                        ) : (
                                          <span className="text-muted-foreground">Healthy</span>
                                        )}
                                        <Link
                                          href={`/courses/${encodeURIComponent(course.slug)}/edit`}
                                          className="inline-flex items-center gap-0.5 font-medium text-primary hover:underline"
                                        >
                                          Edit <TeachIcon name="arrowRight" className="size-3" />
                                        </Link>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })
                            : null}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* Tab 2: Hardest exercises */}
      {activeTab === "exercises" && enrolledCount > 0 ? (
        <section
          aria-label="Hardest exercises"
          className="overflow-hidden rounded-xl border border-border bg-card"
        >
          <div className="border-b border-border px-5 py-3.5">
            <h2 className="text-[15px] font-semibold text-foreground">Hardest exercises</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Interactive blocks ranked by failure rate, retries, and unanswered reviews.
            </p>
          </div>
          {hardestBlocks.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">
              No exercise attempts recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[44rem] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30 text-xs font-medium text-muted-foreground">
                    <th className="py-2.5 pl-5 pr-3 font-medium">Exercise &amp; chapter</th>
                    <th className="px-3 py-2.5 text-right font-medium">Attempts</th>
                    <th className="px-3 py-2.5 font-medium">Fail rate</th>
                    <th className="px-3 py-2.5 text-right font-medium">Retry rate</th>
                    <th className="px-3 py-2.5 text-right font-medium">Pending</th>
                    <th className="py-2.5 pl-3 pr-5 text-right font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {hardestBlocks.map((block) => (
                    <tr key={block.blockId} className="transition-colors hover:bg-muted/30">
                      <td className="py-3 pl-5 pr-3">
                        <p className="font-medium text-foreground">
                          {block.chapterTitle}{" "}
                          <span className="ml-1 rounded bg-muted px-1.5 py-0.5 text-[11px] font-normal capitalize text-muted-foreground">
                            {formatBlockType(block.type)}
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{block.moduleTitle}</p>
                      </td>
                      <td className="px-3 py-3 text-right text-xs tabular-nums text-foreground">
                        {block.attempts}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted" aria-hidden>
                            <div
                              className={cn(
                                "h-full rounded-full",
                                block.failRate >= 50 ? "bg-red-500" : "bg-amber-500"
                              )}
                              style={{ width: `${Math.min(100, Math.round(block.failRate))}%` }}
                            />
                          </div>
                          <span className="text-xs font-semibold tabular-nums text-foreground">
                            {Math.round(block.failRate)}%
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right text-xs tabular-nums text-muted-foreground">
                        {Math.round(block.retryRate)}%
                      </td>
                      <td className="px-3 py-3 text-right text-xs tabular-nums">
                        {block.pendingReviews > 0 ? (
                          <IssueSymbol kind="pending-review" label={String(block.pendingReviews)} />
                        ) : (
                          <span className="text-muted-foreground">0</span>
                        )}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right">
                        {block.struggleScore >= 60 ? (
                          <IssueSymbol kind="stuck" label="High struggle" />
                        ) : block.struggleScore >= 40 ? (
                          <span className="rounded-md bg-amber-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                            Watch
                          </span>
                        ) : (
                          <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                            Healthy
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {/* Tab 3: Learner ratings (absorbed from /scores, rendered module-first!) */}
      {activeTab === "ratings" ? (
        scoreReport ? (
          <CourseScoreReportView
            report={scoreReport}
            chapterSort={chapterSort}
            sortHref={(next) =>
              `/courses/${encodeURIComponent(course.slug)}/diagnostics?tab=ratings${next === "worst" ? "&chapters=worst" : ""}`
            }
          />
        ) : (
          <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            Could not load learner scores right now. Reload in a moment.
          </p>
        )
      ) : null}
    </div>
  );
}
