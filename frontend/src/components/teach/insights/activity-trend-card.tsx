"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { TeachIcon } from "@/components/teach/teach-icons";
import { cn } from "@/lib/utils";
import type { DiagnosticsDailyPoint } from "@/shared/api/teach-diagnostics";

function shortDay(isoDate: string): string {
  const dt = new Date(`${isoDate}T12:00:00Z`);
  return dt.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatHours(minutes: number): string {
  if (minutes <= 0) return "0m";
  if (minutes < 60) return `${Math.round(minutes)}m`;
  const hrs = minutes / 60;
  return `${hrs >= 10 ? hrs.toFixed(0) : hrs.toFixed(1)}h`;
}

export function ActivityTrendCard({
  points,
  activityHref,
}: {
  points: DiagnosticsDailyPoint[];
  activityHref: string;
}) {
  const [mode, setMode] = useState<"chart" | "table">("chart");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const gradId = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const hasActivity = points.some((p) => p.activeLearners > 0 || p.studyMinutes > 0);
  const maxActive = useMemo(
    () => Math.max(4, ...points.map((p) => p.activeLearners)),
    [points]
  );

  // Nice Y-axis top tick divisible by 3 or 4
  const yMax = Math.ceil(maxActive / 4) * 4;
  const yTicks = [0, Math.round(yMax / 2), yMax];

  const W = 640;
  const H = 200;
  const padL = 34;
  const padR = 14;
  const padT = 16;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const coords = useMemo(() => {
    if (points.length === 0) return [];
    const step = points.length > 1 ? plotW / (points.length - 1) : 0;
    return points.map((p, i) => {
      const x = padL + i * step;
      const y = padT + plotH - (p.activeLearners / yMax) * plotH;
      return { x, y, point: p };
    });
  }, [points, plotW, plotH, yMax]);

  const linePath = useMemo(() => {
    if (coords.length === 0) return "";
    return coords.map((c, i) => `${i === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  }, [coords]);

  const areaPath = useMemo(() => {
    if (coords.length === 0) return "";
    const first = coords[0]!;
    const last = coords[coords.length - 1]!;
    return `${linePath} L${last.x.toFixed(1)},${(padT + plotH).toFixed(1)} L${first.x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`;
  }, [coords, linePath, plotH]);

  const activeIdx =
    hoveredIdx !== null
      ? hoveredIdx
      : coords.length > 0
        ? coords.reduce(
            (best, c, i) => (c.point.activeLearners >= coords[best]!.point.activeLearners ? i : best),
            coords.length - 1
          )
        : null;
  const activeCoord = activeIdx !== null ? coords[activeIdx] ?? null : null;

  return (
    <section
      aria-labelledby="activity-trend-heading"
      className="flex flex-col rounded-xl border border-border bg-card p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 id="activity-trend-heading" className="text-[15px] font-semibold tracking-tight text-foreground">
            14-day activity trend
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Daily active learners and study time across the cohort.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <div
            role="group"
            aria-label="Activity trend view"
            className="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs"
          >
            <button
              type="button"
              onClick={() => setMode("chart")}
              aria-pressed={mode === "chart"}
              className={cn(
                "rounded-md px-2.5 py-1 font-medium transition-colors",
                mode === "chart"
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Chart
            </button>
            <button
              type="button"
              onClick={() => setMode("table")}
              aria-pressed={mode === "table"}
              className={cn(
                "rounded-md px-2.5 py-1 font-medium transition-colors",
                mode === "table"
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Table
            </button>
          </div>

          <Link
            href={activityHref}
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            <span>Open day grid</span>
            <TeachIcon name="arrowRight" className="size-3.5" />
          </Link>
        </div>
      </div>

      {!hasActivity ? (
        <div className="mt-5 flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border py-10 text-center">
          <p className="text-sm font-medium text-foreground">No study activity in the last 14 days</p>
          <p className="mt-1 max-w-xs text-xs text-muted-foreground">
            Daily active learners and study hours will plot here once learners open chapters.
          </p>
        </div>
      ) : mode === "chart" ? (
        <div className="mt-4 flex flex-1 flex-col justify-between">
          {/* Active point summary readout */}
          <div className="mb-2 flex min-h-6 flex-wrap items-center justify-between gap-2 text-xs">
            {activeCoord ? (
              <div className="inline-flex items-center gap-2 rounded-md bg-muted/60 px-2.5 py-1 text-foreground">
                <span className="size-2 rounded-full bg-primary" aria-hidden />
                <span className="font-medium">{shortDay(activeCoord.point.date)}</span>
                <span className="text-muted-foreground">·</span>
                <span className="tabular-nums font-semibold">
                  {activeCoord.point.activeLearners}{" "}
                  {activeCoord.point.activeLearners === 1 ? "learner active" : "learners active"}
                </span>
                <span className="text-muted-foreground">·</span>
                <span className="tabular-nums text-muted-foreground">
                  {formatHours(activeCoord.point.studyMinutes)} study
                </span>
              </div>
            ) : (
              <span />
            )}
            <span className="text-[11px] text-muted-foreground">Hover or tap a day to inspect</span>
          </div>

          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              role="img"
              aria-label={`14-day learner activity line chart peaking at ${maxActive} active learners`}
              className="h-auto w-full select-none"
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <defs>
                <linearGradient id={`area-${gradId}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Subtle horizontal gridlines + Y labels */}
              {yTicks.map((tick) => {
                const y = padT + plotH - (tick / yMax) * plotH;
                return (
                  <g key={tick}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={W - padR}
                      y2={y}
                      stroke="var(--border)"
                      strokeWidth="1"
                    />
                    <text
                      x={padL - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fill="var(--muted-foreground)"
                      fontSize="10"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {/* Soft Cobalt wash under line */}
              <path d={areaPath} fill={`url(#area-${gradId})`} />

              {/* Vertical guide for active point */}
              {activeCoord ? (
                <line
                  x1={activeCoord.x}
                  y1={padT}
                  x2={activeCoord.x}
                  y2={padT + plotH}
                  stroke="var(--border)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
              ) : null}

              {/* Crisp Cobalt line */}
              <path
                d={linePath}
                fill="none"
                stroke="var(--primary)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Interactive day targets & X-axis labels */}
              {coords.map((c, i) => {
                const isActive = activeIdx === i;
                const showTick =
                  points.length <= 7 ||
                  i === 0 ||
                  i === points.length - 1 ||
                  (i % 3 === 0 && i <= points.length - 3);
                return (
                  <g key={c.point.date}>
                    {showTick ? (
                      <text
                        x={c.x}
                        y={H - 8}
                        textAnchor={
                          i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"
                        }
                        fill="var(--muted-foreground)"
                        fontSize="10"
                      >
                        {shortDay(c.point.date)}
                      </text>
                    ) : null}
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={isActive ? 4.5 : 2.5}
                      fill={isActive ? "var(--primary)" : "var(--card)"}
                      stroke="var(--primary)"
                      strokeWidth={isActive ? 2 : 1.5}
                    />
                    {/* Wide transparent hit area for hover / focus / tap */}
                    <rect
                      x={c.x - plotW / Math.max(2, points.length * 2)}
                      y={padT}
                      width={plotW / Math.max(1, points.length)}
                      height={plotH}
                      fill="transparent"
                      tabIndex={0}
                      role="button"
                      aria-label={`${shortDay(c.point.date)}: ${c.point.activeLearners} active learners, ${formatHours(c.point.studyMinutes)} study time`}
                      onMouseEnter={() => setHoveredIdx(i)}
                      onFocus={() => setHoveredIdx(i)}
                      onClick={() => setHoveredIdx(i)}
                      className="cursor-pointer outline-none"
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      ) : (
        <div className="mt-4 max-h-60 overflow-y-auto rounded-lg border border-border">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/30 text-muted-foreground">
                <th className="px-3.5 py-2 font-medium">Day</th>
                <th className="px-3.5 py-2 text-right font-medium">Active learners</th>
                <th className="px-3.5 py-2 text-right font-medium">Study time</th>
                <th className="px-3.5 py-2 text-right font-medium">Submissions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {[...points].reverse().map((point) => (
                <tr key={point.date} className="hover:bg-muted/25">
                  <td className="px-3.5 py-2 font-medium text-foreground">{shortDay(point.date)}</td>
                  <td className="px-3.5 py-2 text-right tabular-nums text-foreground">
                    {point.activeLearners}
                  </td>
                  <td className="px-3.5 py-2 text-right tabular-nums text-muted-foreground">
                    {formatHours(point.studyMinutes)}
                  </td>
                  <td className="px-3.5 py-2 text-right tabular-nums text-muted-foreground">
                    {point.submissions}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
