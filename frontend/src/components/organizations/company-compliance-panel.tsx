"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { motion } from "motion/react";
import { ReducedMotionConfig, useMotionTokens } from "@animate-ui/react/utils/motion";
import { countLabel } from "@/lib/organizations";
import { cn } from "@/lib/utils";
import { Dot } from "@/components/brand/dot";
import type { OrganizationDetail } from "@/shared/api/organizations";
import {
  ProportionalFillRow,
  StatusSwatch,
  formatLastActive,
  useCompanyDashboard,
} from "./company-dashboard-primitives";

export function CompanyCompliancePanel({ detail }: { detail: OrganizationDetail }) {
  const { loading, data, error } = useCompanyDashboard(
    detail.id,
    "Could not load compliance view.",
  );
  const { spring } = useMotionTokens();
  const [teamFilter, setTeamFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  const teamOptions = useMemo(() => {
    if (!data) return [];
    const counts = new Map<string, { id: string; name: string; count: number }>();
    for (const emp of data.overdueEmployees) {
      const existing = counts.get(emp.teamId);
      if (existing) existing.count += 1;
      else counts.set(emp.teamId, { id: emp.teamId, name: emp.teamName, count: 1 });
    }
    return [...counts.values()].sort((a, b) => b.count - a.count);
  }, [data]);

  const filteredOverdue = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.overdueEmployees.filter((emp) => {
      if (teamFilter !== "all" && emp.teamId !== teamFilter) return false;
      if (!q) return true;
      return (
        emp.name.toLowerCase().includes(q) ||
        (emp.email?.toLowerCase().includes(q) ?? false) ||
        emp.courseTitle.toLowerCase().includes(q) ||
        emp.teamName.toLowerCase().includes(q)
      );
    });
  }, [data, teamFilter, search]);

  const orgHref = `/organizations/${encodeURIComponent(detail.id)}`;

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading compliance details">
        <div className="h-24 rounded-xl border border-border bg-card" />
        <div className="h-52 rounded-xl border border-border bg-card" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div role="alert" className="rounded-xl border border-border bg-card p-6 text-sm text-destructive">
        {error ?? "Could not load compliance details."}
      </div>
    );
  }

  const { kpis, overdueEmployees, seats } = data;
  const totalTracked = kpis.onTimeEmployeeCount + kpis.overdueEmployeeCount;
  const complianceRate = totalTracked > 0 ? Math.round((kpis.onTimeEmployeeCount / totalTracked) * 100) : 100;

  return (
    <ReducedMotionConfig>
      <div className="space-y-6">
        {/* Compliance summary strip */}
        <section
          aria-label="Compliance summary"
          className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-4"
        >
          <div className="border-b border-r border-border px-5 py-4 lg:border-b-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <StatusSwatch tone="ok" className="size-1.5" /> On schedule
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {kpis.onTimeEmployeeCount}
            </p>
          </div>
          <div className="border-b border-border px-5 py-4 lg:border-b-0 lg:border-r">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <StatusSwatch tone="danger" className="size-1.5" /> Behind deadline
            </span>
            <p className={cn("mt-1.5 text-2xl font-semibold tabular-nums tracking-tight", kpis.overdueEmployeeCount > 0 ? "text-destructive" : "text-foreground")}>
              {kpis.overdueEmployeeCount}
            </p>
          </div>
          <div className="border-r border-border px-5 py-4">
            <span className="text-xs font-medium text-muted-foreground">Compliance rate</span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {totalTracked > 0 ? `${complianceRate}%` : "—"}
            </p>
          </div>
          <div className="px-5 py-4">
            <span className="text-xs font-medium text-muted-foreground">Seats assigned</span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {seats.totalSeats > 0 ? `${seats.assignedSeats} / ${seats.totalSeats}` : "0"}
            </p>
          </div>
        </section>

        {/* Overdue training table with instant filter & search */}
        <section aria-label="Overdue training" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-foreground">Overdue training</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Employees who have passed a module or course deadline without completing it.
              </p>
            </div>
            <Link href={`${orgHref}?tab=reports`} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
              Export full report <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>

          {overdueEmployees.length > 0 ? (
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
                <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter overdue by team">
                  {[
                    { id: "all", name: "All teams", count: overdueEmployees.length },
                    ...teamOptions,
                  ].map((opt) => {
                    const active = teamFilter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setTeamFilter(opt.id)}
                        className={cn(
                          "relative rounded-md px-2.5 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {active ? (
                          <motion.span
                            layoutId="compliance-team-filter-pill"
                            transition={spring.selection}
                            className="absolute inset-0 rounded-md bg-secondary"
                          />
                        ) : null}
                        <span className="relative z-10 inline-flex items-center gap-1.5 tabular-nums">
                          {opt.name}
                          <span className="opacity-75">{opt.count}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <label className="relative block w-full sm:w-60">
                  <span className="sr-only">Filter overdue employees</span>
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search employee or course"
                    className="h-8 w-full rounded-md border border-input bg-background pl-8 pr-2.5 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
                  />
                </label>
              </div>

              {filteredOverdue.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="border-b border-border bg-muted/35 text-xs font-medium text-muted-foreground">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">Employee</th>
                        <th className="px-4 py-2.5 font-medium">Team</th>
                        <th className="px-4 py-2.5 font-medium">Course</th>
                        <th className="px-4 py-2.5 font-medium">Behind by</th>
                        <th className="px-4 py-2.5 font-medium">Progress</th>
                        <th className="px-4 py-2.5 text-right font-medium">Last active</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredOverdue.map((emp) => (
                        <tr key={`${emp.userId}:${emp.courseId}:${emp.teamId}`} className="transition-colors hover:bg-muted/25">
                          <td className="px-4 py-3">
                            <span className="block font-medium text-foreground">{emp.name}</span>
                            {emp.email ? <span className="block text-xs text-muted-foreground">{emp.email}</span> : null}
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">{emp.teamName}</td>
                          <td className="px-4 py-3 text-foreground">{emp.courseTitle}</td>
                          <td className="px-4 py-3 text-xs font-semibold tabular-nums text-destructive">
                            {countLabel(emp.overdueModules, "deadline", "deadlines")}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <div className="h-1.5 w-20 overflow-hidden rounded-sm bg-muted" aria-hidden>
                                <div
                                  className={cn("h-full", emp.percentComplete >= 75 ? "bg-ok" : "bg-primary")}
                                  style={{ width: `${emp.percentComplete}%` }}
                                />
                              </div>
                              <span className="text-xs font-medium tabular-nums text-foreground">{emp.percentComplete}%</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right text-xs tabular-nums text-muted-foreground">
                            {formatLastActive(emp.lastActiveAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="px-4 py-8 text-center text-xs text-muted-foreground">
                  No overdue records match that filter.
                </p>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center">
              <Dot mood="cheer" size={72} />
              <p className="mt-3 text-sm font-semibold text-foreground">Everyone is on schedule</p>
              <p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">
                No employees have missed a deadline. You can set or adjust due dates inside any team.
              </p>
            </div>
          )}
        </section>

        {/* Seat utilization with proportional rows */}
        <section aria-label="Seat utilization" className="rounded-xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Seat utilization</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {seats.totalSeats > 0
                  ? `${seats.assignedSeats} of ${seats.totalSeats} seats assigned (${seats.utilizationPercent}%) · ${countLabel(seats.remainingSeats, "seat", "seats")} available`
                  : "No seat pools purchased yet."}
              </p>
            </div>
            <Link href={`${orgHref}?tab=billing`} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
              Manage billing & seats <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>

          {seats.pools.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {seats.pools.map((pool) => (
                <li key={pool.courseId}>
                  <ProportionalFillRow
                    percent={pool.utilizationPercent}
                    tone={pool.utilizationPercent >= 90 ? "warm" : "cobalt"}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
                      <span className="font-medium text-sm text-foreground">{pool.courseTitle}</span>
                      <span className="text-xs font-semibold tabular-nums text-foreground">
                        {pool.assignedSeats} / {pool.totalSeats}{" "}
                        <span className="font-normal text-muted-foreground">({pool.utilizationPercent}%)</span>
                      </span>
                    </div>
                  </ProportionalFillRow>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4 flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-8 text-center">
              <Dot mood="sleep" size={64} />
              <p className="mt-3 text-sm font-semibold text-foreground">No course seats yet</p>
              <p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">
                Purchase seats in Billing to assign paid courses to employees and teams.
              </p>
              <Link
                href={`${orgHref}?tab=billing`}
                className="mt-4 inline-flex h-9 items-center rounded-lg border border-border bg-background px-3.5 text-sm font-medium text-foreground hover:bg-muted/50"
              >
                Go to billing
              </Link>
            </div>
          )}
        </section>
      </div>
    </ReducedMotionConfig>
  );
}
