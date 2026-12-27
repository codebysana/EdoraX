"use client";

import { useMemo, useState } from "react";
import { UiIcon } from "../lab-ui";
import type { CheckDef, HldLabSpec } from "./types";
import { HldBoard, type RunScore } from "./HldBoard";
import { BOARD_CSS } from "./board-style";

interface TaskCheckItem {
  id: string;
  label: string;
  target: string;
}

function formatMetricTarget(check: Extract<CheckDef, { type: "metric" }>): string {
  const op = check.op === "<=" ? "≤" : "≥";
  switch (check.metric) {
    case "capacity":
      return `${op} ${check.value.toLocaleString()}/s`;
    case "p99":
      return `${op} ${check.value} ms`;
    case "served":
    case "availability":
      return `${op} ${(check.value * 100).toFixed(check.value >= 0.999 ? 1 : 0)}%`;
    case "cost":
      return `${op} $${check.value.toFixed(2)}/h`;
  }
}

function buildTaskChecks(spec: HldLabSpec): TaskCheckItem[] {
  if (spec.challenge && spec.challenge.checks.length > 0) {
    return spec.challenge.checks.map((check) => {
      if (check.type === "metric") {
        return { id: check.id, label: check.label, target: formatMetricTarget(check) };
      }
      if (check.type === "drain") {
        return { id: check.id, label: check.label, target: `≤ ${check.maxDrainSeconds}s drain` };
      }
      return { id: check.id, label: check.label, target: check.target };
    });
  }

  const targets = spec.levels[0]?.targets;
  if (!targets) return [];
  const items: TaskCheckItem[] = [];
  if (typeof targets.rps === "number") {
    items.push({ id: "capacity", label: "Serves target traffic", target: `≥ ${targets.rps.toLocaleString()}/s` });
  }
  if (typeof targets.p99Ms === "number") {
    items.push({ id: "p99", label: "Slowest 1 in 100 requests (p99)", target: `≤ ${targets.p99Ms} ms` });
  }
  if (typeof targets.availability === "number") {
    items.push({
      id: "availability",
      label: "Availability in steady state",
      target: `≥ ${(targets.availability * 100).toFixed(1)}%`,
    });
  }
  if (typeof targets.budgetPerHour === "number") {
    items.push({ id: "cost", label: "Hourly cost within budget", target: `≤ $${targets.budgetPerHour.toFixed(2)}/h` });
  }
  return items;
}

/**
 * Embedded in-course engineering lab task card in Edorax's flat Paper + Cobalt system.
 * Presents the lab as an actionable assignment with concrete constraints and live automated
 * checks, opening the full-screen architecture workbench only when the learner starts.
 */
export function CourseLabLauncher({
  spec,
  initialSnapshot,
  onRunDone,
}: {
  spec: HldLabSpec;
  initialSnapshot?: unknown;
  onRunDone?: (score: RunScore) => void;
}) {
  const [launched, setLaunched] = useState(false);
  const [hasLaunched, setHasLaunched] = useState(false);
  const [lastScore, setLastScore] = useState<RunScore | null>(null);

  const taskChecks = useMemo(() => buildTaskChecks(spec), [spec]);
  const checkResultMap = useMemo(() => {
    const map = new Map<string, { pass: boolean; measured: string }>();
    for (const c of lastScore?.checks ?? []) {
      map.set(c.id, { pass: c.pass, measured: c.measured });
    }
    return map;
  }, [lastScore]);

  const totalChecks = lastScore?.total ?? taskChecks.length;
  const passedChecks = lastScore?.passed ?? 0;
  const allPass = Boolean(lastScore?.allPass);
  const progressPct = totalChecks > 0 ? Math.round((passedChecks / totalChecks) * 100) : 0;

  const targets = spec.levels[0]?.targets;
  const faultCount = spec.challenge?.scenarios.length ?? 0;
  const constraints = useMemo(() => {
    const list: string[] = [];
    if (typeof targets?.rps === "number") list.push(`${targets.rps.toLocaleString()} req/s`);
    if (typeof targets?.p99Ms === "number") list.push(`p99 ≤ ${targets.p99Ms} ms`);
    if (typeof targets?.availability === "number") list.push(`${(targets.availability * 100).toFixed(1)}% uptime`);
    if (typeof targets?.budgetPerHour === "number") list.push(`≤ $${targets.budgetPerHour.toFixed(2)}/hr`);
    if (faultCount > 0) list.push(`${faultCount} ${faultCount === 1 ? "fault scenario" : "fault scenarios"}`);
    return list;
  }, [targets, faultCount]);

  const remainingChecks = Math.max(0, totalChecks - passedChecks);
  const footerSummary = lastScore
    ? allPass
      ? `All ${totalChecks} checks passed`
      : `${remainingChecks} ${remainingChecks === 1 ? "check" : "checks"} still failing`
    : totalChecks > 0
      ? `${totalChecks} automated ${totalChecks === 1 ? "check" : "checks"}`
      : "Interactive architecture board";

  const ctaLabel = lastScore
    ? allPass
      ? "Review board"
      : "Continue task"
    : hasLaunched
      ? "Continue task"
      : "Start task";

  const launch = () => {
    setHasLaunched(true);
    setLaunched(true);
  };

  return (
    <figure className="lab-board not-prose my-8 overflow-hidden rounded-[10px] border border-border bg-card text-foreground">
      <style>{BOARD_CSS}</style>

      {/* Task header bar */}
      <div className="relative border-b border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-5">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-[5px] px-2 py-0.5 text-[11px] font-semibold ${
                allPass
                  ? "bg-[color:var(--lab-ok-fill)] text-[color:var(--lab-ok-ink)]"
                  : "bg-[color:var(--lab-accent-soft)] text-[color:var(--lab-accent)]"
              }`}
            >
              <UiIcon name={allPass ? "checkCircle" : "tune"} size={12} />
              <span>{allPass ? "Task completed" : "Lab task"}</span>
            </span>
          </div>
          {totalChecks > 0 ? (
            <span
              className={`lab-mono text-[12px] font-semibold tabular-nums ${
                lastScore
                  ? allPass
                    ? "text-[color:var(--lab-ok-ink)]"
                    : "text-[color:var(--lab-down-ink)]"
                  : "text-muted-foreground"
              }`}
            >
              {passedChecks} / {totalChecks} checks
            </span>
          ) : null}
        </div>
        {lastScore && totalChecks > 0 ? (
          <div className="h-[2px] w-full bg-muted">
            <div
              className={`h-full transition-[width] duration-300 ${
                allPass ? "bg-[color:var(--lab-ok)]" : "bg-[color:var(--lab-accent)]"
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        ) : null}
      </div>

      {/* Task title + concise brief */}
      <div className="px-4 py-4 sm:px-5">
        <h3 className="m-0 text-[16px] font-semibold leading-snug tracking-tight text-foreground sm:text-[17px]">
          {spec.title}
        </h3>
        <p className="mb-0 mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">{spec.purpose}</p>
      </div>

      {/* Inline monospace constraints strip */}
      {constraints.length > 0 ? (
        <div className="flex flex-wrap items-center gap-y-1.5 border-y border-border bg-muted/40 px-4 py-2.5 sm:px-5">
          {constraints.map((item, idx) => (
            <span key={item} className="inline-flex items-center">
              {idx > 0 ? (
                <span aria-hidden className="mx-2.5 h-3.5 w-px bg-border" />
              ) : null}
              <span className="lab-mono text-[12px] font-semibold text-foreground">{item}</span>
            </span>
          ))}
        </div>
      ) : null}

      {/* Automated checks checklist */}
      {taskChecks.length > 0 ? (
        <div className="px-4 py-3.5 sm:px-5">
          <div className="mb-2 flex items-center justify-between gap-2 text-[11.5px] font-semibold text-muted-foreground">
            <span>Checks to pass</span>
            <span>{lastScore ? "Result" : "Target"}</span>
          </div>
          <ul className="m-0 list-none divide-y divide-border overflow-hidden rounded-[8px] border border-border bg-card p-0">
            {taskChecks.map((check) => {
              const outcome = checkResultMap.get(check.id);
              const passed = outcome?.pass === true;
              const failed = outcome?.pass === false;
              return (
                <li
                  key={check.id}
                  className={`flex items-start justify-between gap-3 px-3 py-2 text-[13px] ${
                    failed ? "bg-[color:var(--lab-down-fill)]/25" : ""
                  }`}
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    {passed ? (
                      <UiIcon name="checkCircle" size={16} className="mt-0.5 shrink-0 text-[color:var(--lab-ok-ink)]" />
                    ) : failed ? (
                      <UiIcon name="failCircle" size={16} className="mt-0.5 shrink-0 text-[color:var(--lab-down-ink)]" />
                    ) : (
                      <span
                        aria-hidden
                        className="mt-0.5 size-4 shrink-0 rounded-full border-[1.5px] border-border bg-card"
                      />
                    )}
                    <span className="min-w-0 font-medium leading-snug text-foreground">{check.label}</span>
                  </div>
                  <span
                    className={`lab-mono mt-0.5 shrink-0 text-[11.5px] tabular-nums ${
                      passed
                        ? "font-semibold text-[color:var(--lab-ok-ink)]"
                        : failed
                          ? "font-semibold text-[color:var(--lab-down-ink)]"
                          : "text-muted-foreground"
                    }`}
                  >
                    {outcome ? outcome.measured : check.target}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {/* Crisp task action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/25 px-4 py-3 sm:px-5">
        <span className="text-[12.5px] font-medium text-muted-foreground">{footerSummary}</span>
        <button
          type="button"
          onClick={launch}
          aria-haspopup="dialog"
          className={`inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-[7px] px-4 py-2 text-[13px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--lab-accent)] ${
            allPass
              ? "border border-border bg-card text-foreground hover:bg-muted"
              : "bg-[color:var(--lab-accent)] text-[color:var(--lab-on-accent)] hover:opacity-95"
          }`}
        >
          <span>{ctaLabel}</span>
          <UiIcon name={allPass ? "expand" : "caretRight"} size={14} />
        </button>
      </div>

      {hasLaunched ? (
        <HldBoard
          spec={spec}
          initialSnapshot={initialSnapshot}
          fullscreenActive={launched}
          hideWhenInline
          onExitFullscreen={() => setLaunched(false)}
          onRunDone={(score) => {
            setLastScore(score);
            onRunDone?.(score);
          }}
        />
      ) : null}
    </figure>
  );
}
