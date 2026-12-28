"use client";

import { useMemo, useState } from "react";
import type { CourseActivityView } from "@/shared/api/teach";
import {
  LearnerProgressDrawer,
  type DrawerLearnerItem,
} from "@/components/teach/learner-progress-drawer";
import { formatStudyHours } from "@/lib/format-study-duration";
import { cn } from "@/lib/utils";

function activityCellClass(seconds: number): string {
  if (seconds <= 0) return "bg-muted/50 text-muted-foreground/50";
  if (seconds < 15 * 60) return "bg-primary/12 text-primary";
  if (seconds < 30 * 60) return "bg-primary/25 text-primary";
  if (seconds < 60 * 60) return "bg-primary/60 text-primary-foreground";
  return "bg-primary text-primary-foreground";
}

function ActivityLegend() {
  return (
    <div
      className="flex items-center gap-1.5 text-[11px] text-muted-foreground"
      aria-label="Activity intensity legend"
    >
      <span>Less</span>
      <span className="size-3 rounded-xs bg-muted/60" />
      <span className="size-3 rounded-xs bg-primary/15" />
      <span className="size-3 rounded-xs bg-primary/30" />
      <span className="size-3 rounded-xs bg-primary/60" />
      <span className="size-3 rounded-xs bg-primary" />
      <span>More</span>
    </div>
  );
}

export function CourseActivityGrid({ activity }: { activity: CourseActivityView }) {
  const { course, days, rows, metrics, hasActivity } = activity;
  const [drawerEnrollmentId, setDrawerEnrollmentId] = useState<string | null>(null);

  const drawerLearners = useMemo<DrawerLearnerItem[]>(
    () =>
      rows.map((row) => ({
        enrollmentId: row.enrollmentId,
        userId: row.enrollmentId,
        name: row.label,
        email: row.email ?? null,
        percentComplete: 0,
        statusLabel: row.totalSeconds > 0 ? "Active" : "Inactive",
        statusBadgeClass:
          row.totalSeconds > 0
            ? "bg-emerald-600 text-white"
            : "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
      })),
    [rows]
  );

  return (
    <div className="space-y-6">
      {/* Quiet borderless 4-column summary strip */}
      <dl className="grid grid-cols-2 gap-y-4 border-b border-border pb-5 sm:grid-cols-4 sm:divide-x sm:divide-border">
        <div className="sm:pr-6">
          <dt className="text-xs text-muted-foreground">Active (7d)</dt>
          <dd className="mt-0.5 flex items-baseline gap-2">
            <span className="text-xl font-semibold tracking-tight tabular-nums text-foreground">
              {metrics.activeLearners}/{metrics.learnerCount}
            </span>
            <span className="text-xs text-muted-foreground">learners</span>
          </dd>
        </div>
        <div className="sm:px-6">
          <dt className="text-xs text-muted-foreground">Total study (14d)</dt>
          <dd className="mt-0.5 text-xl font-semibold tracking-tight tabular-nums text-foreground">
            {formatStudyHours(metrics.totalSeconds)}
          </dd>
        </div>
        <div className="sm:px-6">
          <dt className="text-xs text-muted-foreground">Avg per learner</dt>
          <dd className="mt-0.5 text-xl font-semibold tracking-tight tabular-nums text-foreground">
            {formatStudyHours(metrics.averageSeconds)}
          </dd>
        </div>
        <div className="sm:pl-6">
          <dt className="text-xs text-muted-foreground">Today (UTC)</dt>
          <dd className="mt-0.5 text-xl font-semibold tracking-tight tabular-nums text-foreground">
            {formatStudyHours(metrics.todaySeconds)}
          </dd>
        </div>
      </dl>

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-foreground">14-day learner grid</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Active study minutes per UTC day. Click any learner to inspect their progress drawer.
            </p>
          </div>
          <ActivityLegend />
        </div>

        {/* RTL wrapper opens horizontally scrolled phones on the newest days on the right. */}
        <div className="overflow-x-auto [direction:rtl]">
          <table className="w-full min-w-[56rem] border-collapse text-sm [direction:ltr]">
            <thead>
              <tr className="border-b border-border bg-muted/30 text-left text-xs text-muted-foreground">
                <th className="sticky left-0 z-10 w-36 bg-muted/95 px-4 py-3 font-medium backdrop-blur sm:w-52">
                  Learner
                </th>
                {days.map((day) => (
                  <th key={day} className="px-1 py-3 text-center font-normal">
                    <span className="block text-[10px] uppercase tracking-wide">
                      {new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "short" })}
                    </span>
                    <span className="mt-0.5 block font-medium text-foreground">
                      {new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { month: "numeric", day: "numeric" })}
                    </span>
                  </th>
                ))}
                <th className="sticky right-0 min-w-16 bg-muted/95 px-4 py-3 text-right font-medium backdrop-blur">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => (
                <tr key={row.enrollmentId} className="group transition-colors hover:bg-muted/25">
                  <td className="sticky left-0 z-10 bg-card px-4 py-3 transition-colors group-hover:bg-muted/25">
                    <button
                      type="button"
                      onClick={() => setDrawerEnrollmentId(row.enrollmentId)}
                      className="block max-w-[9rem] truncate text-left text-[13.5px] font-semibold text-foreground hover:text-primary hover:underline sm:max-w-44"
                    >
                      {row.label}
                    </button>
                    {row.email && row.email !== row.label ? (
                      <span className="hidden max-w-44 truncate text-[11px] text-muted-foreground sm:block">
                        {row.email}
                      </span>
                    ) : null}
                  </td>
                  {days.map((day, index) => {
                    const seconds = row.seconds[index] ?? 0;
                    const minutes = Math.round(seconds / 60);
                    return (
                      <td key={day} className="px-1 py-2.5 text-center">
                        <span
                          className={cn(
                            "inline-grid size-8 place-items-center rounded-md text-[11px] font-medium tabular-nums",
                            activityCellClass(seconds)
                          )}
                          title={`${day}: ${formatStudyHours(seconds)}`}
                          aria-label={`${day}, ${formatStudyHours(seconds)}`}
                        >
                          {seconds > 0 ? minutes : "·"}
                        </span>
                      </td>
                    );
                  })}
                  <td className="sticky right-0 whitespace-nowrap bg-card px-4 py-3 text-right text-xs font-semibold tabular-nums text-foreground transition-colors group-hover:bg-muted/25">
                    {formatStudyHours(row.totalSeconds)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {!hasActivity ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-center text-sm text-muted-foreground">
          No study sessions were recorded in this 14-day window. Enrolled learners remain listed so you can follow up directly.
        </div>
      ) : null}

      <LearnerProgressDrawer
        courseSlug={course.slug}
        learners={drawerLearners}
        activeEnrollmentId={drawerEnrollmentId}
        returnOrigin="activity"
        onSelectEnrollment={(id) => setDrawerEnrollmentId(id)}
        onClose={() => setDrawerEnrollmentId(null)}
      />
    </div>
  );
}
