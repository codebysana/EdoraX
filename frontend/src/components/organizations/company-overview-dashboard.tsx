"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ReducedMotionConfig } from "@animate-ui/react/utils/motion";
import { countLabel, organizationClassHref } from "@/lib/organizations";
import { cn } from "@/lib/utils";
import { Dot } from "@/components/brand/dot";
import type { OrganizationDetail } from "@/shared/api/organizations";
import {
  ProportionalFillRow,
  StatusSwatch,
  formatHours,
  formatLastActive,
  formatShortDueDate,
  useCompanyDashboard,
} from "./company-dashboard-primitives";

export function CompanyOverviewDashboard({ detail }: { detail: OrganizationDetail }) {
  const { loading, data, error } = useCompanyDashboard(
    detail.id,
    "Could not load training overview.",
  );

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading corporate training overview">
        <div className="h-20 rounded-xl border border-border bg-card" />
        <div className="h-24 rounded-xl border border-border bg-card" />
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="h-60 rounded-xl border border-border bg-card lg:col-span-7" />
          <div className="h-60 rounded-xl border border-border bg-card lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div role="alert" className="rounded-xl border border-border bg-card p-6 text-sm text-destructive">
        {error ?? "Could not load training overview."}
      </div>
    );
  }

  const { kpis, seats, teams, overdueEmployees } = data;
  const orgHref = `/organizations/${encodeURIComponent(detail.id)}`;
  const hasOverdue = kpis.overdueEmployeeCount > 0;
  const isEmpty = teams.length === 0;

  const statusHeadline = isEmpty
    ? "Create your first team to launch employee training"
    : hasOverdue
      ? `${countLabel(kpis.overdueEmployeeCount, "employee is", "employees are")} behind a training deadline`
      : "All assigned teams are on schedule";

  const statusBody = isEmpty
    ? "Group employees by department or role, assign courses, and set clear module deadlines."
    : hasOverdue
      ? `${kpis.onTimeEmployeeCount} of ${kpis.totalEmployees} assigned employees are on time across ${countLabel(teams.length, "active team", "active teams")}.`
      : `${kpis.overallCompletionPercent}% average completion across ${countLabel(teams.length, "active team", "active teams")} with ${formatHours(kpis.learningHours30d)} logged in the last 30 days.`;

  const primaryAction = isEmpty
    ? { label: "Create a team", href: `${orgHref}?tab=classes` }
    : hasOverdue
      ? { label: "Review overdue", href: `${orgHref}?tab=compliance` }
      : { label: "Open analytics", href: `${orgHref}?tab=analytics` };

  const secondaryAction = isEmpty
    ? { label: "Invite people", href: `${orgHref}?tab=invites` }
    : { label: "Training analytics", href: `${orgHref}?tab=analytics` };

  const summaryCells = [
    {
      label: "Overall completion",
      value: `${kpis.overallCompletionPercent}%`,
      meta: kpis.averageAssessmentScorePercent !== null
        ? `${kpis.averageAssessmentScorePercent}% avg score`
        : countLabel(teams.length, "active team", "active teams"),
      href: `${orgHref}?tab=analytics`,
      tone: "cobalt" as const,
      danger: false,
    },
    {
      label: "Deadline compliance",
      value: hasOverdue ? `${kpis.overdueEmployeeCount} overdue` : "All on time",
      meta: kpis.totalEmployees > 0
        ? `${kpis.onTimeEmployeeCount} of ${kpis.totalEmployees} on schedule`
        : "No deadlines tracked",
      href: `${orgHref}?tab=compliance`,
      tone: hasOverdue ? ("danger" as const) : ("ok" as const),
      danger: hasOverdue,
    },
    {
      label: "Study time (30d)",
      value: formatHours(kpis.learningHours30d),
      meta: `${countLabel(kpis.activeEmployees7d, "employee", "employees")} active this week`,
      href: `${orgHref}?tab=reports`,
      tone: "ok" as const,
      danger: false,
    },
    {
      label: "Course seats",
      value: seats.totalSeats > 0 ? `${seats.assignedSeats} / ${seats.totalSeats}` : "No seats",
      meta: seats.totalSeats > 0
        ? `${seats.utilizationPercent}% used · ${seats.remainingSeats} free`
        : "Purchase seats in Billing",
      href: `${orgHref}?tab=billing`,
      tone: "neutral" as const,
      danger: false,
    },
  ];

  return (
    <ReducedMotionConfig>
      <div className="space-y-6">
        {/* Compact operational status brief — zero stock hero filler, zero decorative eyebrows */}
        <section
          aria-label="Training status overview"
          className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-center"
        >
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2.5">
              <StatusSwatch tone={isEmpty ? "cobalt" : hasOverdue ? "danger" : "ok"} />
              <h2 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
                {statusHeadline}
              </h2>
            </div>
            <p className="pl-4.5 text-sm text-muted-foreground">{statusBody}</p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <Link
              href={primaryAction.href}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              {primaryAction.label}
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
            <Link
              href={secondaryAction.href}
              className="inline-flex h-9 items-center rounded-lg border border-border bg-background px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted/50"
            >
              {secondaryAction.label}
            </Link>
          </div>
        </section>

        {/* Unified 4-column hairline metric strip */}
        <section
          aria-label="Key training metrics"
          className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-4"
        >
          {summaryCells.map((cell, idx) => (
            <Link
              key={cell.label}
              href={cell.href}
              className={cn(
                "group flex flex-col justify-between px-5 py-4 transition-colors hover:bg-muted/35 outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                idx % 2 === 0 ? "border-r border-border" : "",
                idx < 2 ? "border-b border-border lg:border-b-0" : "",
                idx < 3 ? "lg:border-r lg:border-border" : "",
              )}
            >
              <span className="text-xs font-medium text-muted-foreground">{cell.label}</span>
              <span
                className={cn(
                  "mt-1.5 text-2xl font-semibold tabular-nums tracking-tight",
                  cell.danger ? "text-destructive" : "text-foreground",
                )}
              >
                {cell.value}
              </span>
              <span className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                <StatusSwatch tone={cell.tone} className="size-1.5" />
                <span className="truncate">{cell.meta}</span>
              </span>
            </Link>
          ))}
        </section>

        {/* 2-column operational workspace: Teams (left) + Action watchlist (right) */}
        <div className="grid gap-6 lg:grid-cols-12">
          <section
            aria-label="Teams snapshot"
            className="flex flex-col rounded-xl border border-border bg-card p-5 lg:col-span-7"
          >
            <div className="flex items-baseline justify-between gap-2 border-b border-border pb-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Teams</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Completion progress and upcoming deadlines across active teams.
                </p>
              </div>
              <Link href={`${orgHref}?tab=classes`} className="text-xs font-medium text-primary hover:underline">
                {teams.length > 4 ? `All ${teams.length} teams` : "Manage teams"}
              </Link>
            </div>

            {teams.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {teams.slice(0, 4).map((team) => (
                  <li key={team.id}>
                    <Link
                      href={organizationClassHref(detail.id, team.id)}
                      className="group block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <ProportionalFillRow
                        percent={team.avgProgressPercent}
                        tone={team.overdueCount > 0 ? "danger" : team.avgProgressPercent >= 80 ? "ok" : "cobalt"}
                        className="border border-transparent transition-colors group-hover:border-border"
                      >
                        <div className="flex items-center justify-between gap-3 px-3 py-2.5">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <StatusSwatch tone={team.overdueCount > 0 ? "danger" : "ok"} />
                              <span className="truncate text-sm font-medium text-foreground group-hover:text-primary">
                                {team.name}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate pl-4 text-xs text-muted-foreground">
                              {countLabel(team.memberCount, "employee", "employees")} · {countLabel(team.courseCount, "course", "courses")} · {formatShortDueDate(team.nextDueAt)}
                            </p>
                          </div>
                          <div className="shrink-0 text-right tabular-nums">
                            <p className="text-sm font-semibold text-foreground">{team.avgProgressPercent}%</p>
                            <p className={cn("text-[11px] font-medium", team.overdueCount > 0 ? "text-destructive" : "text-ok")}>
                              {team.overdueCount > 0 ? `${team.overdueCount} overdue` : "On track"}
                            </p>
                          </div>
                        </div>
                      </ProportionalFillRow>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border px-6 py-8 text-center">
                <Dot mood="sleep" size={64} />
                <p className="mt-3 text-sm font-semibold text-foreground">No teams created yet</p>
                <p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">
                  Create a team to group employees, assign courses, and set training deadlines.
                </p>
                <Link
                  href={`${orgHref}?tab=classes`}
                  className="mt-4 inline-flex h-9 items-center rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                >
                  Create your first team
                </Link>
              </div>
            )}
          </section>

          <section
            aria-label="Needs attention"
            className="flex flex-col rounded-xl border border-border bg-card p-5 lg:col-span-5"
          >
            <div className="flex items-baseline justify-between gap-2 border-b border-border pb-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Needs attention</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {overdueEmployees.length > 0
                    ? "Employees past a module or course deadline."
                    : "Deadline status and remaining seat capacity."}
                </p>
              </div>
              <Link
                href={`${orgHref}?tab=${overdueEmployees.length > 0 ? "compliance" : "billing"}`}
                className="text-xs font-medium text-primary hover:underline"
              >
                {overdueEmployees.length > 0 ? "View all" : "Seats"}
              </Link>
            </div>

            {overdueEmployees.length > 0 ? (
              <ul className="mt-2 divide-y divide-border">
                {overdueEmployees.slice(0, 4).map((emp) => (
                  <li key={`${emp.userId}:${emp.courseId}:${emp.teamId}`} className="py-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-sm font-medium text-foreground">{emp.name}</span>
                      <span className="shrink-0 text-xs font-semibold tabular-nums text-destructive">
                        {countLabel(emp.overdueModules, "deadline", "deadlines")}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {emp.teamName} · {emp.courseTitle}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between gap-3 text-[11px] text-muted-foreground tabular-nums">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-20 overflow-hidden rounded-sm bg-muted" aria-hidden>
                          <div className="h-full bg-primary" style={{ width: `${emp.percentComplete}%` }} />
                        </div>
                        <span>{emp.percentComplete}%</span>
                      </div>
                      <span>{formatLastActive(emp.lastActiveAt)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border px-4 py-8 text-center">
                <Dot mood="cheer" size={56} />
                <p className="mt-2 text-sm font-semibold text-foreground">No overdue training</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {seats.totalSeats > 0
                    ? `${seats.assignedSeats} of ${seats.totalSeats} seats assigned (${seats.remainingSeats} available).`
                    : "All assigned employees are keeping pace with their deadlines."}
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    </ReducedMotionConfig>
  );
}
