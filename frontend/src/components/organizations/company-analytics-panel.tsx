"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ReducedMotionConfig, useMotionTokens } from "@animate-ui/react/utils/motion";
import { countLabel, organizationClassHref } from "@/lib/organizations";
import { cn } from "@/lib/utils";
import { Dot } from "@/components/brand/dot";
import type { OrganizationDetail } from "@/shared/api/organizations";
import {
  ProportionalFillRow,
  StatusSwatch,
  UnderlineTabBar,
  formatHours,
  formatLastActive,
  formatShortDueDate,
  useCompanyDashboard,
} from "./company-dashboard-primitives";

type MetricLens = "completion" | "assessment" | "hours" | "activity";
type TeamSort = "lowest" | "overdue" | "highest";
type RightTab = "seats" | "overdue";

export function CompanyAnalyticsPanel({ detail }: { detail: OrganizationDetail }) {
  const { loading, data, error } = useCompanyDashboard(
    detail.id,
    "Could not load training analytics.",
  );
  const { spring, transition } = useMotionTokens();

  const [lens, setLens] = useState<MetricLens>("completion");
  const [teamSort, setTeamSort] = useState<TeamSort>("lowest");
  const [rightTab, setRightTab] = useState<RightTab>("seats");

  const sortedTeams = useMemo(() => {
    if (!data) return [];
    const list = [...data.teams];
    if (teamSort === "lowest") {
      return list.sort((a, b) => a.avgProgressPercent - b.avgProgressPercent || b.overdueCount - a.overdueCount);
    }
    if (teamSort === "overdue") {
      return list.sort((a, b) => b.overdueCount - a.overdueCount || a.avgProgressPercent - b.avgProgressPercent);
    }
    return list.sort((a, b) => b.avgProgressPercent - a.avgProgressPercent);
  }, [data, teamSort]);

  const orgHref = `/organizations/${encodeURIComponent(detail.id)}`;

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading corporate analytics">
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="grid grid-cols-2 divide-y divide-border lg:grid-cols-4 lg:divide-x lg:divide-y-0">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="space-y-2 p-5">
                <div className="h-3 w-24 rounded bg-muted/70" />
                <div className="h-7 w-16 rounded bg-muted/70" />
              </div>
            ))}
          </div>
          <div className="border-t border-border p-5">
            <div className="h-24 rounded bg-muted/40" />
          </div>
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="h-64 rounded-xl border border-border bg-card" />
          <div className="h-64 rounded-xl border border-border bg-card" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div role="alert" className="rounded-xl border border-border bg-card p-6 text-sm text-destructive">
        {error ?? "Could not load training analytics."}
      </div>
    );
  }

  const { kpis, seats, teams, overdueEmployees } = data;
  const totalTracked = kpis.onTimeEmployeeCount + kpis.overdueEmployeeCount;
  const onTimePct = totalTracked > 0 ? Math.round((kpis.onTimeEmployeeCount / totalTracked) * 100) : 0;
  const overduePct = totalTracked > 0 ? 100 - onTimePct : 0;
  const activeSharePct = kpis.totalEmployees > 0
    ? Math.round((kpis.activeEmployees7d / kpis.totalEmployees) * 100)
    : 0;
  const hoursPerEmployee = kpis.totalEmployees > 0
    ? kpis.learningHours30d / kpis.totalEmployees
    : 0;

  const kpiCells: Array<{
    key: MetricLens;
    label: string;
    value: string;
    detail: string;
    tone?: "ok" | "danger" | "cobalt" | "neutral";
  }> = [
    {
      key: "completion",
      label: "Overall completion",
      value: `${kpis.overallCompletionPercent}%`,
      detail: `${countLabel(teams.length, "active team", "active teams")}`,
      tone: kpis.overallCompletionPercent >= 70 ? "ok" : "cobalt",
    },
    {
      key: "assessment",
      label: "Avg assessment score",
      value: kpis.averageAssessmentScorePercent !== null ? `${kpis.averageAssessmentScorePercent}%` : "—",
      detail: kpis.averageAssessmentScorePercent !== null ? "Assigned courses only" : "No graded work yet",
      tone: kpis.averageAssessmentScorePercent !== null && kpis.averageAssessmentScorePercent >= 75 ? "ok" : "neutral",
    },
    {
      key: "hours",
      label: "Study time (30d)",
      value: formatHours(kpis.learningHours30d),
      detail: kpis.totalEmployees > 0 ? `${formatHours(Number(hoursPerEmployee.toFixed(1)))} / employee` : "Last 30 UTC days",
      tone: "cobalt",
    },
    {
      key: "activity",
      label: "Active employees (7d)",
      value: `${kpis.activeEmployees7d} / ${kpis.totalEmployees}`,
      detail: `${activeSharePct}% active this week`,
      tone: activeSharePct >= 60 ? "ok" : "neutral",
    },
  ];

  const lensSummary: Record<MetricLens, { title: string; subtitle: string; stat: string }> = {
    completion: {
      title: "Deadline schedule & completion split",
      subtitle: "Share of assigned employees currently on schedule versus behind a module deadline.",
      stat: `${onTimePct}% on schedule`,
    },
    assessment: {
      title: "Assessment readiness across assigned training",
      subtitle: "Weighted average score across graded work in courses assigned to active teams.",
      stat: kpis.averageAssessmentScorePercent !== null ? `${kpis.averageAssessmentScorePercent}% avg` : "No scores yet",
    },
    hours: {
      title: "30-day learning pace & capacity",
      subtitle: "Recorded study time over the last 30 UTC days alongside seat allocation across courses.",
      stat: `${formatHours(kpis.learningHours30d)} logged`,
    },
    activity: {
      title: "7-day engagement & deadline pulse",
      subtitle: "Assigned employees active in the last 7 UTC days compared against overdue count.",
      stat: `${activeSharePct}% engaged`,
    },
  };

  return (
    <ReducedMotionConfig>
      <div className="space-y-6">
        {/* Compact utility header (Plausible / Mintlify rhythm) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">Training analytics</h2>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground tabular-nums">
              <StatusSwatch tone={kpis.overdueEmployeeCount > 0 ? "danger" : "ok"} />
              {countLabel(kpis.totalEmployees, "employee", "employees")} · {countLabel(teams.length, "team", "teams")} · 30d UTC
            </span>
          </div>
          <div className="flex items-center gap-4 text-sm">
            {kpis.overdueEmployeeCount > 0 ? (
              <Link
                href={`${orgHref}?tab=compliance`}
                className="font-medium text-destructive hover:underline"
              >
                Review {kpis.overdueEmployeeCount} overdue
              </Link>
            ) : null}
            <Link
              href={`${orgHref}?tab=reports`}
              className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              Full reports <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        </div>

        {/* Unified primary analytics frame: interactive KPI strip + live visual breakdown stage */}
        <section
          aria-label="Training performance summary"
          className="overflow-hidden rounded-xl border border-border bg-card"
        >
          <div
            role="tablist"
            aria-label="Analytics metric focus"
            className="grid grid-cols-2 border-b border-border lg:grid-cols-4"
          >
            {kpiCells.map((cell, idx) => {
              const selected = lens === cell.key;
              return (
                <button
                  key={cell.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setLens(cell.key)}
                  className={cn(
                    "relative flex flex-col items-start px-5 py-4 text-left transition-colors outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                    idx % 2 === 0 ? "border-r border-border" : "",
                    idx < 2 ? "border-b border-border lg:border-b-0" : "",
                    idx < 3 ? "lg:border-r lg:border-border" : "",
                    selected ? "bg-muted/45" : "hover:bg-muted/25",
                  )}
                >
                  {selected ? (
                    <motion.span
                      layoutId="company-analytics-kpi-bar"
                      transition={spring.selection}
                      className="absolute inset-x-0 top-0 h-0.5 bg-primary"
                    />
                  ) : null}
                  <span className="text-xs font-medium text-muted-foreground">{cell.label}</span>
                  <span className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground sm:text-[26px]">
                    {cell.value}
                  </span>
                  <span className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                    {cell.tone ? <StatusSwatch tone={cell.tone} className="size-1.5" /> : null}
                    {cell.detail}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Focused visual breakdown stage */}
          <div className="p-5 sm:p-6">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={lens}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={transition.fade}
                className="space-y-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">{lensSummary[lens].title}</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">{lensSummary[lens].subtitle}</p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums text-foreground">
                    {lensSummary[lens].stat}
                  </span>
                </div>

                {lens === "completion" || lens === "activity" ? (
                  totalTracked > 0 ? (
                    <div className="space-y-3">
                      <div
                        className="flex h-3 w-full gap-1 overflow-hidden rounded-sm bg-muted/70"
                        role="img"
                        aria-label={`${onTimePct}% on schedule, ${overduePct}% behind deadline`}
                      >
                        {onTimePct > 0 ? (
                          <div
                            className="h-full rounded-[2px] bg-ok transition-[width]"
                            style={{ width: `${onTimePct}%` }}
                          />
                        ) : null}
                        {overduePct > 0 ? (
                          <div
                            className="h-full rounded-[2px] bg-destructive transition-[width]"
                            style={{ width: `${overduePct}%` }}
                          />
                        ) : null}
                      </div>

                      <div className="grid gap-3 pt-1 sm:grid-cols-3">
                        <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs">
                          <span className="inline-flex items-center gap-2 text-muted-foreground">
                            <StatusSwatch tone="ok" /> On schedule
                          </span>
                          <span className="font-semibold tabular-nums text-foreground">
                            {kpis.onTimeEmployeeCount} ({onTimePct}%)
                          </span>
                        </div>
                        <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs">
                          <span className="inline-flex items-center gap-2 text-muted-foreground">
                            <StatusSwatch tone="danger" /> Behind deadline
                          </span>
                          <span className={cn("font-semibold tabular-nums", kpis.overdueEmployeeCount > 0 ? "text-destructive" : "text-foreground")}>
                            {kpis.overdueEmployeeCount} ({overduePct}%)
                          </span>
                        </div>
                        <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs">
                          <span className="inline-flex items-center gap-2 text-muted-foreground">
                            <StatusSwatch tone="cobalt" /> Active in 7d
                          </span>
                          <span className="font-semibold tabular-nums text-foreground">
                            {kpis.activeEmployees7d} / {kpis.totalEmployees} ({activeSharePct}%)
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-4 rounded-lg border border-dashed border-border p-4">
                      <Dot mood="sleep" size={44} />
                      <p className="text-xs text-muted-foreground">
                        Assign employees to a team with module deadlines to track compliance and weekly activity here.
                      </p>
                    </div>
                  )
                ) : lens === "assessment" ? (
                  <div className="space-y-3">
                    <div
                      className="h-3 w-full overflow-hidden rounded-sm bg-muted/70"
                      role="img"
                      aria-label={
                        kpis.averageAssessmentScorePercent !== null
                          ? `Average assessment score ${kpis.averageAssessmentScorePercent}%`
                          : "No graded assessments yet"
                      }
                    >
                      <div
                        className="h-full rounded-[2px] bg-primary transition-[width]"
                        style={{ width: `${kpis.averageAssessmentScorePercent ?? 0}%` }}
                      />
                    </div>
                    <div className="grid gap-3 pt-1 sm:grid-cols-3">
                      <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs">
                        <span className="text-muted-foreground">Weighted average</span>
                        <span className="font-semibold tabular-nums text-foreground">
                          {kpis.averageAssessmentScorePercent !== null ? `${kpis.averageAssessmentScorePercent}%` : "N/A"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs">
                        <span className="text-muted-foreground">Overall completion</span>
                        <span className="font-semibold tabular-nums text-foreground">{kpis.overallCompletionPercent}%</span>
                      </div>
                      <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs">
                        <span className="text-muted-foreground">Scope</span>
                        <span className="font-medium text-foreground">Assigned team courses</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div
                      className="h-3 w-full overflow-hidden rounded-sm bg-muted/70"
                      role="img"
                      aria-label={`${seats.utilizationPercent}% seat utilization`}
                    >
                      <div
                        className="h-full rounded-[2px] bg-primary transition-[width]"
                        style={{ width: `${seats.utilizationPercent}%` }}
                      />
                    </div>
                    <div className="grid gap-3 pt-1 sm:grid-cols-3">
                      <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs">
                        <span className="text-muted-foreground">Logged (30 UTC days)</span>
                        <span className="font-semibold tabular-nums text-foreground">{formatHours(kpis.learningHours30d)}</span>
                      </div>
                      <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs">
                        <span className="text-muted-foreground">Average per employee</span>
                        <span className="font-semibold tabular-nums text-foreground">
                          {kpis.totalEmployees > 0 ? formatHours(Number(hoursPerEmployee.toFixed(1))) : "0h"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs">
                        <span className="text-muted-foreground">Seat utilization</span>
                        <span className="font-semibold tabular-nums text-foreground">
                          {seats.assignedSeats} / {seats.totalSeats} ({seats.utilizationPercent}%)
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </section>

        {/* Plausible-inspired 2-column proportional breakdown cards */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Left card: Team progress with proportional fill rows & instant sort */}
          <section aria-label="Team progress comparison" className="flex flex-col rounded-xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">Teams</h3>
              <Link href={`${orgHref}?tab=classes`} className="text-xs font-medium text-primary hover:underline">
                Manage teams
              </Link>
            </div>

            <div className="mt-3">
              <UnderlineTabBar
                id="company-analytics-team-sort"
                label="Sort teams"
                value={teamSort}
                onChange={setTeamSort}
                options={[
                  { value: "lowest", label: "Lowest progress" },
                  { value: "overdue", label: "Most overdue" },
                  { value: "highest", label: "Highest progress" },
                ]}
              />
            </div>

            {sortedTeams.length > 0 ? (
              <div className="mt-3 flex-1">
                <div className="flex items-center justify-between px-2.5 pb-2 text-[11px] font-medium text-muted-foreground">
                  <span>Team</span>
                  <span>Completion</span>
                </div>
                <ul className="space-y-2">
                  {sortedTeams.map((team) => (
                    <motion.li key={team.id} layout transition={spring.reflow}>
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
                                {countLabel(team.memberCount, "employee", "employees")} · {team.teacherName} · {formatShortDueDate(team.nextDueAt)}
                              </p>
                            </div>
                            <div className="flex shrink-0 flex-col items-end tabular-nums">
                              <span className="text-sm font-semibold text-foreground">{team.avgProgressPercent}%</span>
                              {team.overdueCount > 0 ? (
                                <span className="text-[11px] font-medium text-destructive">
                                  {team.overdueCount} overdue
                                </span>
                              ) : (
                                <span className="text-[11px] font-medium text-ok">On track</span>
                              )}
                            </div>
                          </div>
                        </ProportionalFillRow>
                      </Link>
                    </motion.li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="mt-5 flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border px-4 py-8 text-center">
                <Dot mood="sleep" size={56} />
                <p className="mt-2 text-xs text-muted-foreground">No active teams to compare yet.</p>
              </div>
            )}
          </section>

          {/* Right card: Seat usage & Overdue watchlist tabs (Plausible dual-tab pattern) */}
          <section aria-label="Seat usage and overdue employees" className="flex flex-col rounded-xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">
                {rightTab === "seats" ? "Seat allocation" : "Overdue watchlist"}
              </h3>
              <Link
                href={rightTab === "seats" ? `${orgHref}?tab=billing` : `${orgHref}?tab=compliance`}
                className="text-xs font-medium text-primary hover:underline"
              >
                {rightTab === "seats" ? "Manage seats" : "Open compliance"}
              </Link>
            </div>

            <div className="mt-3">
              <UnderlineTabBar
                id="company-analytics-right-panel"
                label="Breakdown view"
                value={rightTab}
                onChange={setRightTab}
                options={[
                  { value: "seats", label: "Seat pools", count: seats.pools.length },
                  { value: "overdue", label: "Overdue", count: overdueEmployees.length },
                ]}
              />
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {rightTab === "seats" ? (
                <motion.div
                  key="seats"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={transition.fade}
                  className="mt-3 flex flex-1 flex-col"
                >
                  {seats.pools.length > 0 ? (
                    <>
                      <div className="flex items-center justify-between px-2.5 pb-2 text-[11px] font-medium text-muted-foreground">
                        <span>Course</span>
                        <span>Assigned</span>
                      </div>
                      <ul className="space-y-2">
                        {seats.pools.map((pool) => (
                          <li key={pool.courseId}>
                            <ProportionalFillRow
                              percent={pool.utilizationPercent}
                              tone={pool.utilizationPercent >= 90 ? "warm" : "cobalt"}
                            >
                              <div className="flex items-center justify-between gap-3 px-3 py-2.5">
                                <span className="min-w-0 truncate text-sm font-medium text-foreground">
                                  {pool.courseTitle}
                                </span>
                                <span className="shrink-0 text-xs font-semibold tabular-nums text-foreground">
                                  {pool.assignedSeats} / {pool.totalSeats}{" "}
                                  <span className="font-normal text-muted-foreground">({pool.utilizationPercent}%)</span>
                                </span>
                              </div>
                            </ProportionalFillRow>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-auto flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground tabular-nums">
                        <span>
                          {seats.assignedSeats} of {seats.totalSeats} seats assigned ({seats.utilizationPercent}%)
                        </span>
                        <span className="font-medium text-foreground">
                          {countLabel(seats.remainingSeats, "seat", "seats")} free
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="mt-2 flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border px-4 py-8 text-center">
                      <Dot mood="sleep" size={56} />
                      <p className="mt-2 text-xs text-muted-foreground">Purchase course seats in Billing to track capacity.</p>
                    </div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="overdue"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={transition.fade}
                  className="mt-3 flex flex-1 flex-col"
                >
                  {overdueEmployees.length > 0 ? (
                    <>
                      <div className="flex items-center justify-between px-2.5 pb-2 text-[11px] font-medium text-muted-foreground">
                        <span>Employee</span>
                        <span>Progress</span>
                      </div>
                      <ul className="divide-y divide-border">
                        {overdueEmployees.slice(0, 6).map((emp) => (
                          <li
                            key={`${emp.userId}:${emp.courseId}:${emp.teamId}`}
                            className="flex items-center justify-between gap-3 px-2.5 py-2.5"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-foreground">{emp.name}</p>
                              <p className="truncate text-xs text-muted-foreground">
                                {emp.teamName} · {emp.courseTitle}
                              </p>
                            </div>
                            <div className="shrink-0 text-right tabular-nums">
                              <p className="text-xs font-semibold text-destructive">
                                {countLabel(emp.overdueModules, "deadline", "deadlines")} · {emp.percentComplete}%
                              </p>
                              <p className="text-[11px] text-muted-foreground">{formatLastActive(emp.lastActiveAt)}</p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <div className="mt-2 flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border px-4 py-8 text-center">
                      <Dot mood="cheer" size={56} />
                      <p className="mt-2 text-xs font-medium text-foreground">Everyone is on schedule</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">No employees are behind a training deadline.</p>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        </div>
      </div>
    </ReducedMotionConfig>
  );
}
