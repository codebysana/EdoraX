"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { TeachIcon } from "@/components/teach/teach-icons";
import { IssueSymbol, type IssueKind } from "@/components/teach/issue-symbol";
import {
  LearnerProgressDrawer,
  type DrawerLearnerItem,
} from "@/components/teach/learner-progress-drawer";
import { ActivityTrendCard } from "@/components/teach/insights/activity-trend-card";
import { formatStudyHours } from "@/lib/format-study-duration";
import { cn } from "@/lib/utils";
import type { CourseReportView } from "@/shared/api/teach";
import type { DiagnosticsDailyPoint } from "@/shared/api/teach-diagnostics";
import type { ModuleDiagnosticsRow } from "@/lib/module-analytics";

export type OverviewIntegrityFlag = {
  enrollmentId: string;
  flagCount: number;
};

type AttentionLearnerRow = {
  enrollmentId: string;
  name: string;
  email: string | null;
  percentComplete: number;
  primaryIssue: IssueKind;
  reason: string;
  statusLabel: string;
  statusBadgeClass: string;
  priority: number;
};

function relativeDaysAgo(iso: string | null, nowMsValue: number): string {
  if (!iso) return "Never active";
  const days = Math.floor((nowMsValue - Date.parse(iso)) / (24 * 60 * 60 * 1000));
  if (days <= 0) return "Active today";
  if (days === 1) return "Active 1d ago";
  return `Inactive ${days}d`;
}

export function CourseOverviewBoard({
  report,
  dailyTrend,
  moduleRows,
  integrityFlags,
  nowMsValue,
}: {
  report: CourseReportView;
  dailyTrend: DiagnosticsDailyPoint[];
  moduleRows: ModuleDiagnosticsRow[];
  integrityFlags: OverviewIntegrityFlag[];
  nowMsValue: number;
}) {
  const { course, summary, enrollments, ratings } = report;
  const [drawerEnrollmentId, setDrawerEnrollmentId] = useState<string | null>(null);

  const flagMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const item of integrityFlags) m.set(item.enrollmentId, item.flagCount);
    return m;
  }, [integrityFlags]);

  const totalStudySeconds14d = useMemo(
    () => dailyTrend.reduce((sum, p) => sum + p.studyMinutes * 60, 0),
    [dailyTrend]
  );

  const activeThisWeek = useMemo(() => {
    const cutoff = nowMsValue - 7 * 24 * 60 * 60 * 1000;
    return enrollments.filter((e) => e.lastActiveAt && Date.parse(e.lastActiveAt) >= cutoff).length;
  }, [enrollments, nowMsValue]);

  // Build prioritized Needs Attention list (deduplicated per learner)
  const attentionRows = useMemo<AttentionLearnerRow[]>(() => {
    const rows: AttentionLearnerRow[] = [];
    for (const e of enrollments) {
      const flags = flagMap.get(e.id) ?? 0;
      const hasReviews = e.pendingReviews > 0;
      if (!e.atRisk && !hasReviews && flags === 0) continue;

      const reasons: string[] = [];
      if (hasReviews) {
        reasons.push(`${e.pendingReviews} ${e.pendingReviews === 1 ? "answer awaiting review" : "answers awaiting review"}`);
      }
      if (flags > 0) {
        reasons.push(`${flags} unreviewed quiz ${flags === 1 ? "flag" : "flags"}`);
      }
      if (e.atRisk) {
        reasons.push(e.lastActiveAt ? relativeDaysAgo(e.lastActiveAt, nowMsValue) : `Stalled at ${e.percentComplete}%`);
      }

      const primaryIssue: IssueKind = hasReviews
        ? "pending-review"
        : flags > 0
          ? "integrity"
          : "at-risk";

      const statusLabel = hasReviews
        ? "Waiting"
        : e.atRisk
          ? "Quiet 7d+"
          : flags > 0
            ? "Flagged"
            : "Active";

      const statusBadgeClass = hasReviews
        ? "bg-amber-600 text-white dark:bg-amber-500 dark:text-amber-950"
        : e.atRisk
          ? "bg-red-600 text-white dark:bg-red-500"
          : "bg-amber-600 text-white";

      rows.push({
        enrollmentId: e.id,
        name: e.name,
        email: e.email,
        percentComplete: e.percentComplete,
        primaryIssue,
        reason: reasons.join(" · "),
        statusLabel,
        statusBadgeClass,
        priority: (hasReviews ? 3 : 0) + (flags > 0 ? 2 : 0) + (e.atRisk ? 1 : 0),
      });
    }
    return rows.sort((a, b) => b.priority - a.priority || a.percentComplete - b.percentComplete);
  }, [enrollments, flagMap, nowMsValue]);

  // All course enrollments available in drawer switcher so mentor can step through anyone
  const drawerLearners = useMemo<DrawerLearnerItem[]>(() => {
    return enrollments.map((e) => {
      const hasReviews = e.pendingReviews > 0;
      const statusLabel = hasReviews
        ? "Waiting"
        : e.status === "COMPLETED"
          ? "Completed"
          : e.atRisk
            ? "Quiet 7d+"
            : e.status === "ASSIGNED"
              ? "Not started"
              : "Active";
      const statusBadgeClass = hasReviews
        ? "bg-amber-600 text-white"
        : e.status === "COMPLETED"
          ? "bg-primary text-primary-foreground"
          : e.atRisk
            ? "bg-red-600 text-white"
            : e.status === "ASSIGNED"
              ? "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
              : "bg-emerald-600 text-white";
      return {
        enrollmentId: e.id,
        userId: e.id,
        name: e.name,
        email: e.email,
        percentComplete: e.percentComplete,
        statusLabel,
        statusBadgeClass,
      };
    });
  }, [enrollments]);

  // Cohort split counts (mutually exclusive)
  const cohortSplit = useMemo(() => {
    let completed = 0;
    let atRisk = 0;
    let notStarted = 0;
    let active = 0;
    for (const e of enrollments) {
      if (e.status === "COMPLETED") completed += 1;
      else if (e.status === "ASSIGNED") notStarted += 1;
      else if (e.atRisk) atRisk += 1;
      else active += 1;
    }
    return [
      { key: "completed", label: "Completed", count: completed, barClass: "bg-primary", dotClass: "bg-primary" },
      { key: "active", label: "Active", count: active, barClass: "bg-emerald-500", dotClass: "bg-emerald-500" },
      { key: "at-risk", label: "At risk", count: atRisk, barClass: "bg-red-500", dotClass: "bg-red-500" },
      { key: "not-started", label: "Not started", count: notStarted, barClass: "bg-muted-foreground/25", dotClass: "bg-muted-foreground/40" },
    ];
  }, [enrollments]);

  const totalLearners = Math.max(1, enrollments.length);

  return (
    <div className="space-y-6">
      {/* Quiet borderless 4-column summary strip directly on the page canvas */}
      <dl className="grid grid-cols-2 gap-y-4 border-b border-border pb-5 sm:grid-cols-4 sm:divide-x sm:divide-border">
        <div className="sm:pr-6">
          <dt className="text-xs text-muted-foreground">Enrolled</dt>
          <dd className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
            <span className="text-xl font-semibold tracking-tight tabular-nums text-foreground">
              {summary.enrolled}
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {activeThisWeek} active this week
            </span>
          </dd>
        </div>

        <div className="sm:px-6">
          <dt className="text-xs text-muted-foreground">Avg. progress</dt>
          <dd className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
            <span className="text-xl font-semibold tracking-tight tabular-nums text-foreground">
              {summary.averageCompletion}%
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {summary.completed} of {summary.enrolled} completed
            </span>
          </dd>
        </div>

        <div className="sm:px-6">
          <dt className="text-xs text-muted-foreground">Study time (14d)</dt>
          <dd className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
            <span className="text-xl font-semibold tracking-tight tabular-nums text-foreground">
              {formatStudyHours(totalStudySeconds14d)}
            </span>
            <span className="text-xs text-muted-foreground">across cohort</span>
          </dd>
        </div>

        <div className="sm:pl-6">
          <dt className="text-xs text-muted-foreground">Course rating</dt>
          <dd className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
            <span className="inline-flex items-center gap-1 text-xl font-semibold tracking-tight tabular-nums text-foreground">
              {ratings.average !== null ? (
                <>
                  <TeachIcon name="star" className="size-4 text-amber-500" />
                  {ratings.average.toFixed(1)}
                </>
              ) : (
                "No ratings"
              )}
            </span>
            {ratings.count > 0 ? (
              <span className="text-xs text-muted-foreground tabular-nums">
                {ratings.count} {ratings.count === 1 ? "review" : "reviews"}
              </span>
            ) : null}
          </dd>
        </div>
      </dl>

      {/* Primary visual row: 14-day activity line chart + Module health horizontal bars */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <ActivityTrendCard
            points={dailyTrend}
            activityHref={`/courses/${encodeURIComponent(course.slug)}/activity`}
          />
        </div>

        <section
          aria-labelledby="module-health-heading"
          className="flex min-w-0 flex-col rounded-xl border border-border bg-card p-5 lg:col-span-5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 id="module-health-heading" className="text-[15px] font-semibold tracking-tight text-foreground">
                Module health
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Completion and struggle outliers by module.
              </p>
            </div>
            <Link
              href={`/courses/${encodeURIComponent(course.slug)}/diagnostics`}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <span>Inspect</span>
              <TeachIcon name="arrowRight" className="size-3.5" />
            </Link>
          </div>

          {moduleRows.length === 0 ? (
            <p className="mt-6 text-xs text-muted-foreground">
              Publish modules to see module-by-module completion here.
            </p>
          ) : (
            <ul className="mt-5 flex flex-1 flex-col justify-center space-y-4">
              {moduleRows.map((mod) => {
                const isStruggling = mod.health === "struggling";
                const weakCount = mod.weakChapters.length;
                return (
                  <li key={mod.moduleId}>
                    <Link
                      href={`/courses/${encodeURIComponent(course.slug)}/diagnostics?module=${encodeURIComponent(mod.moduleId)}`}
                      className="group block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div className="flex items-center justify-between gap-2 text-[13px]">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="truncate font-medium text-foreground group-hover:text-primary">
                            {mod.moduleTitle}
                          </span>
                          {weakCount > 0 ? (
                            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400">
                              <TeachIcon name="warning" className="size-3.5" />
                              {weakCount} weak {weakCount === 1 ? "chapter" : "chapters"}
                            </span>
                          ) : null}
                        </div>
                        <span className="shrink-0 font-semibold tabular-nums text-foreground">
                          {mod.avgCompletionRate}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            isStruggling ? "bg-red-500" : "bg-primary"
                          )}
                          style={{ width: `${Math.max(4, Math.min(100, mod.avgCompletionRate))}%` }}
                        />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Bottom row: Needs attention (opens LearnerProgressDrawer) + Cohort split & ratings */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section
          aria-labelledby="needs-attention-heading"
          className="flex min-w-0 flex-col rounded-xl border border-border bg-card lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
            <div className="flex items-center gap-2">
              <h2 id="needs-attention-heading" className="text-[15px] font-semibold tracking-tight text-foreground">
                Needs attention
              </h2>
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums text-foreground">
                {attentionRows.length}
              </span>
            </div>
            <Link
              href={`/courses/${encodeURIComponent(course.slug)}/mentees`}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <span>All {summary.enrolled} learners</span>
              <TeachIcon name="arrowRight" className="size-3.5" />
            </Link>
          </div>

          {attentionRows.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-5 py-10 text-center">
              <span className="grid size-9 place-items-center rounded-full bg-ok-soft text-ok">
                <TeachIcon name="check" className="size-4" />
              </span>
              <p className="mt-2.5 text-sm font-semibold text-foreground">Everyone is on track</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                No learners are stalled, flagged, or waiting for review right now.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {attentionRows.slice(0, 6).map((row) => (
                <li
                  key={row.enrollmentId}
                  className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-muted/30"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted/60">
                      <IssueSymbol kind={row.primaryIssue} compact />
                    </span>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => setDrawerEnrollmentId(row.enrollmentId)}
                        className="block max-w-full truncate text-left text-[13.5px] font-semibold text-foreground hover:text-primary hover:underline"
                      >
                        {row.name}
                      </button>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">{row.reason}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDrawerEnrollmentId(row.enrollmentId)}
                    aria-label={`Inspect ${row.name}`}
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <span>Inspect</span>
                    <TeachIcon name="arrowRight" className="size-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          aria-labelledby="cohort-ratings-heading"
          className="flex min-w-0 flex-col justify-between divide-y divide-border rounded-xl border border-border bg-card lg:col-span-5"
        >
          {/* Cohort split bar */}
          <div className="p-5">
            <h2 id="cohort-ratings-heading" className="text-[15px] font-semibold tracking-tight text-foreground">
              Cohort split
            </h2>
            <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
              {cohortSplit
                .filter((s) => s.count > 0)
                .map((s) => (
                  <div
                    key={s.key}
                    className={cn("h-full", s.barClass)}
                    style={{ width: `${(s.count / totalLearners) * 100}%` }}
                  />
                ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
              {cohortSplit.map((s) => (
                <span key={s.key} className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <span className={cn("size-2 shrink-0 rounded-full", s.dotClass)} aria-hidden />
                  <span>{s.label}</span>
                  <strong className="ml-auto font-semibold tabular-nums text-foreground">
                    {s.count}
                  </strong>
                </span>
              ))}
            </div>
          </div>

          {/* Compact learner ratings summary */}
          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-base font-semibold tabular-nums text-foreground">
                  <TeachIcon name="star" className="size-4 text-amber-500" />
                  {ratings.average !== null ? ratings.average.toFixed(1) : "-"}
                </span>
                <span className="text-xs text-muted-foreground">
                  {ratings.count} public {ratings.count === 1 ? "rating" : "ratings"}
                </span>
              </div>
              <Link
                href={`/courses/${encodeURIComponent(course.slug)}/diagnostics?tab=ratings`}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <span>Module scores</span>
                <TeachIcon name="arrowRight" className="size-3.5" />
              </Link>
            </div>

            {ratings.recent.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {ratings.recent.slice(0, 2).map((row) => (
                  <li key={row.id} className="text-xs leading-relaxed text-muted-foreground">
                    <span className="font-medium text-foreground">{row.reviewer}:</span>{" "}
                    {row.review ? `"${row.review}"` : `Rated ${row.rating}/5`}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">
                Public ratings appear once learners complete the course.
              </p>
            )}
          </div>
        </section>
      </div>

      {/* Right-hand Learner Progress Slide-over Drawer directly over Overview */}
      <LearnerProgressDrawer
        courseSlug={course.slug}
        learners={drawerLearners}
        activeEnrollmentId={drawerEnrollmentId}
        returnOrigin="reports"
        onSelectEnrollment={(id) => setDrawerEnrollmentId(id)}
        onClose={() => setDrawerEnrollmentId(null)}
      />
    </div>
  );
}
