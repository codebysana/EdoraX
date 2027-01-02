"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import type { CourseReadiness, CourseScoreReport } from "@/shared/api/course-scores";
import { ScoreSpread } from "@/components/reports/score-spread";
import { TeachIcon } from "@/components/teach/teach-icons";
import { aggregateModuleScores } from "@/lib/module-analytics";
import { cn } from "@/lib/utils";

// What learners privately scored for one course: classic accumulated score summary,
// module-first breakdown with expandable chapter scores, and learner comments.

const READINESS: Record<CourseReadiness, { label: string; dotClass: string }> = {
  NOT_RATED: { label: "Not rated yet", dotClass: "bg-muted-foreground/45" },
  EARLY: { label: "Early signal", dotClass: "bg-amber-500" },
  READY: { label: "Ready to market", dotClass: "bg-emerald-500" },
  NEEDS_WORK: { label: "Needs work", dotClass: "bg-red-500" },
};

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

function formatReasonTag(label: string): string {
  const cleaned = label.replaceAll("_", " ").trim();
  if (!cleaned) return label;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function summarizeBins(bins: number[]): { range: string | null; tooltip: string | undefined } {
  let minScore: number | null = null;
  let maxScore: number | null = null;
  const parts: string[] = [];
  for (let i = 0; i < bins.length; i++) {
    const count = bins[i] ?? 0;
    if (count <= 0) continue;
    const score = i + 1;
    if (minScore === null) minScore = score;
    maxScore = score;
    parts.push(`${score}/10 (${count})`);
  }
  if (minScore === null || maxScore === null) {
    return { range: null, tooltip: undefined };
  }
  const range = minScore === maxScore ? `${minScore}/10` : `${minScore} to ${maxScore}`;
  return { range, tooltip: `Scores given: ${parts.join(", ")}` };
}

function ReasonList({ tags }: { tags: Array<{ key: string; label: string; count: number }> }) {
  if (tags.length === 0) {
    return <span className="text-xs text-muted-foreground/70">-</span>;
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      {tags.slice(0, 3).map((tag) => (
        <span key={tag.key} className="inline-flex items-baseline gap-1 whitespace-nowrap">
          <span className="text-foreground/85">{formatReasonTag(tag.label)}</span>
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{tag.count}</span>
        </span>
      ))}
    </div>
  );
}

function ScoreMeter({
  average,
  attentionBelow,
  isWeak = false,
}: {
  average: number | null;
  attentionBelow: number;
  isWeak?: boolean;
}) {
  if (average === null) {
    return <span className="text-xs text-muted-foreground">-</span>;
  }
  const low = isWeak || average < attentionBelow;
  const pct = Math.max(6, Math.min(100, Math.round((average / 10) * 100)));
  return (
    <div className="flex items-center gap-3">
      <div className="h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div
          className={cn("h-full rounded-full", low ? "bg-red-500" : "bg-primary")}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span
        className={cn(
          "inline-flex items-baseline gap-0.5 text-sm font-semibold tabular-nums",
          low ? "text-red-600 dark:text-red-400" : "text-foreground"
        )}
      >
        {average.toFixed(1)}
        <span className="text-[11px] font-normal text-muted-foreground">/10</span>
      </span>
    </div>
  );
}

export function CourseScoreReportView({
  report,
  chapterSort,
  sortHref,
}: {
  report: CourseScoreReport;
  /** "worst" lists the lowest scored modules first; otherwise course order. */
  chapterSort: "course" | "worst";
  /** Builds the link that switches the sort order. */
  sortHref: (next: "course" | "worst") => string;
}) {
  const { summary, thresholds } = report;
  const readiness = READINESS[summary.readiness];

  const modules = useMemo(
    () => aggregateModuleScores(report.chapters, thresholds.attentionBelow, chapterSort),
    [report.chapters, thresholds.attentionBelow, chapterSort]
  );

  // Roll up chapter ratings so the summary reflects real learner feedback before end-of-course scores arrive.
  const chapterRollup = useMemo(() => {
    const bins = Array.from({ length: 10 }, () => 0);
    let count = 0;
    let weightedSum = 0;
    for (const ch of report.chapters) {
      if (ch.average !== null && ch.count > 0) {
        count += ch.count;
        weightedSum += ch.average * ch.count;
      }
      for (let i = 0; i < 10; i++) {
        bins[i] = (bins[i] ?? 0) + (ch.distribution[i] ?? 0);
      }
    }
    return {
      count,
      average: count > 0 ? Number((weightedSum / count).toFixed(1)) : null,
      distribution: bins,
    };
  }, [report.chapters]);

  const useChapterFallback = summary.count === 0 && chapterRollup.count > 0;
  const displayAverage = useChapterFallback ? chapterRollup.average : summary.average;
  const displayCount = useChapterFallback ? chapterRollup.count : summary.count;
  const displayDistribution = useChapterFallback ? chapterRollup.distribution : summary.distribution;
  const hasAnyScores = displayCount > 0;

  // Expand modules that contain a weak chapter outlier by default so nothing weak is hidden.
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    for (const mod of modules) {
      if (mod.weakChapters.length > 0) initial.add(mod.moduleKey);
    }
    return initial;
  });

  function toggleModule(key: string) {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const weakChapterTotal = modules.reduce((sum, m) => sum + m.weakChapters.length, 0);

  return (
    <div className="space-y-6">
      {/* Classic 2-part accumulated score summary: big score left, universal 3-band bar breakdown right */}
      <section
        aria-label="Accumulated score summary"
        className="grid gap-6 rounded-xl border border-border bg-card p-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] sm:items-center sm:divide-x sm:divide-border"
      >
        <div className="space-y-3 sm:pr-6">
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              {useChapterFallback ? "Accumulated chapter score" : "Accumulated course score"}
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-4xl font-semibold tracking-tight tabular-nums text-foreground">
                {displayAverage === null ? "-" : displayAverage.toFixed(1)}
              </span>
              {displayAverage !== null ? (
                <span className="text-sm text-muted-foreground">out of 10</span>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {hasAnyScores
                ? `Based on ${displayCount} ${useChapterFallback ? "chapter" : "course"} ${displayCount === 1 ? "rating" : "ratings"} · ${summary.eligible} of ${summary.enrolled} learners eligible`
                : `No ratings yet · ${summary.eligible} of ${summary.enrolled} learners eligible`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <span className={cn("size-2 rounded-full", readiness.dotClass)} aria-hidden />
              {readiness.label}
            </span>
            <span className="tabular-nums">
              {summary.count} of {thresholds.minScores} final course scores needed
            </span>
          </div>
        </div>

        <div className="sm:pl-6">
          <p className="mb-3 text-xs font-medium text-muted-foreground">Rating distribution</p>
          {hasAnyScores ? (
            <ScoreSpread
              bins={displayDistribution}
              attentionBelow={thresholds.attentionBelow}
            />
          ) : (
            <p className="text-xs text-muted-foreground">
              Ratings will appear here once learners submit chapter or course scores.
            </p>
          )}
        </div>
      </section>

      {/* Module-first score table with expandable chapter drill-down */}
      <section aria-label="Module scores" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
              Scores by module
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Click any module to inspect chapter scores.
              {weakChapterTotal > 0
                ? ` ${weakChapterTotal} ${weakChapterTotal === 1 ? "chapter averages" : "chapters average"} below ${thresholds.attentionBelow}.`
                : ""}
            </p>
          </div>

          <nav aria-label="Module order" className="inline-flex rounded-lg border border-border bg-card p-0.5 text-xs">
            {(["course", "worst"] as const).map((key) => (
              <Link
                key={key}
                href={sortHref(key)}
                aria-current={chapterSort === key ? "page" : undefined}
                className={cn(
                  "rounded-md px-3 py-1 font-medium transition-colors",
                  chapterSort === key
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {key === "course" ? "Course order" : "Lowest first"}
              </Link>
            ))}
          </nav>
        </div>

        {modules.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
            This course has no published chapters yet.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full min-w-[44rem] table-fixed border-collapse text-left text-sm">
              <colgroup>
                <col className="w-[38%]" />
                <col className="w-[22%]" />
                <col className="w-[14%]" />
                <col className="w-[26%]" />
              </colgroup>
              <thead>
                <tr className="border-b border-border bg-muted/30 text-xs font-medium text-muted-foreground">
                  <th className="py-2.5 pl-4 pr-3 font-medium">Module</th>
                  <th className="px-3 py-2.5 font-medium">Avg score</th>
                  <th className="px-3 py-2.5 font-medium">Ratings</th>
                  <th className="py-2.5 pl-3 pr-4 font-medium">Reasons tapped</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {modules.map((mod) => {
                  const isOpen = expandedKeys.has(mod.moduleKey);
                  const { range, tooltip } = summarizeBins(mod.distribution);

                  return (
                    <Fragment key={mod.moduleKey}>
                      <tr className="transition-colors hover:bg-muted/30">
                        <td className="py-3.5 pl-4 pr-3">
                          <button
                            type="button"
                            onClick={() => toggleModule(mod.moduleKey)}
                            aria-expanded={isOpen}
                            className="flex w-full items-center gap-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <TeachIcon
                              name="chevronRight"
                              className={cn(
                                "size-3.5 shrink-0 text-muted-foreground transition-transform duration-150",
                                isOpen && "rotate-90"
                              )}
                            />
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-foreground">{mod.moduleTitle}</p>
                              <p className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                                <span>
                                  {mod.chapterCount} {mod.chapterCount === 1 ? "chapter" : "chapters"}
                                </span>
                                {mod.weakChapters.length > 0 ? (
                                  <span className="inline-flex items-center gap-1 font-medium text-red-600 dark:text-red-400">
                                    <TeachIcon name="warning" className="size-3" />
                                    {mod.weakChapters.length} below {thresholds.attentionBelow}
                                  </span>
                                ) : null}
                              </p>
                            </div>
                          </button>
                        </td>
                        <td className="px-3 py-3.5">
                          <ScoreMeter
                            average={mod.average}
                            attentionBelow={thresholds.attentionBelow}
                          />
                        </td>
                        <td className="px-3 py-3.5 text-xs tabular-nums" title={tooltip}>
                          {mod.count > 0 ? (
                            <div>
                              <span className="font-medium text-foreground">
                                {mod.count} {mod.count === 1 ? "rating" : "ratings"}
                              </span>
                              {range ? (
                                <p className="mt-0.5 text-[11px] text-muted-foreground">
                                  Range {range}
                                </p>
                              ) : null}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">No ratings</span>
                          )}
                        </td>
                        <td className="py-3.5 pl-3 pr-4">
                          <ReasonList tags={mod.tags} />
                        </td>
                      </tr>

                      {isOpen
                        ? mod.chapters.map((chapter) => {
                            const isWeak =
                              chapter.average !== null && chapter.average < thresholds.attentionBelow;
                            const chBins = summarizeBins(chapter.distribution);
                            return (
                              <tr key={chapter.chapterId} className="bg-muted/20 text-xs">
                                <td
                                  className={cn(
                                    "py-2.5 pl-10 pr-3",
                                    isWeak && "border-l-2 border-l-red-500 pl-[38px]"
                                  )}
                                >
                                  <div className="flex min-w-0 items-center gap-2">
                                    <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                                      {chapter.label}
                                    </span>
                                    <span className="truncate font-medium text-foreground">
                                      {chapter.title}
                                    </span>
                                  </div>
                                </td>
                                <td className="px-3 py-2.5">
                                  <ScoreMeter
                                    average={chapter.average}
                                    attentionBelow={thresholds.attentionBelow}
                                    isWeak={isWeak}
                                  />
                                </td>
                                <td className="px-3 py-2.5 tabular-nums" title={chBins.tooltip}>
                                  {chapter.count > 0 ? (
                                    <span className="text-muted-foreground">
                                      <strong className="font-medium text-foreground">{chapter.count}</strong>
                                      {chBins.range ? ` · ${chBins.range}` : ""}
                                    </span>
                                  ) : (
                                    <span className="text-muted-foreground/70">-</span>
                                  )}
                                </td>
                                <td className="py-2.5 pl-3 pr-4">
                                  <ReasonList tags={chapter.tags} />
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

      {/* Learner written comments */}
      <section aria-label="Learner comments" className="space-y-3">
        <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
          Written reasons ({report.comments.length})
        </h2>
        {report.comments.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-5 text-xs text-muted-foreground">
            No written reasons yet. Learners explain scores of 8 or lower.
          </p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {report.comments.map((item) => (
              <li key={item.id} className="space-y-1.5 px-4 py-3.5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums",
                        item.score < thresholds.attentionBelow
                          ? "border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/12 dark:text-red-300"
                          : item.score >= thresholds.minAverage
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/12 dark:text-emerald-300"
                            : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/12 dark:text-amber-300"
                      )}
                    >
                      {item.score}/10
                    </span>
                    <span className="font-medium text-foreground">{item.learnerLabel}</span>
                    {item.chapterTitles.length > 0 ? (
                      <span className="text-muted-foreground">· {item.chapterTitles.join(", ")}</span>
                    ) : null}
                  </div>
                  <span className="text-muted-foreground">
                    {dateFormat.format(new Date(item.createdAt))}
                  </span>
                </div>
                {item.comment ? (
                  <p className="text-[13px] leading-relaxed text-foreground">{item.comment}</p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
