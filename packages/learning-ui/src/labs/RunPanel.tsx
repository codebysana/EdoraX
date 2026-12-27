"use client";

// Right-hand Tests & Diagnostics panel (plus optional inspectable report dialog).
// Eliminates left-stripe cards and forced post-run modals while adding Animate UI
// SlidingNumber live metrics and clean Cobalt-on-Paper remediation cues.

import { useState } from "react";
import type { ChallengeReport, CheckResult } from "./challenge";
import type { HldLabSpec } from "./types";
import type { ModelResult } from "./tiered-architecture";
import {
  CheckSlot,
  PHASE_MS,
  PhaseTimeline,
  TestsDock,
  TestsDockClose,
  UiIcon,
  okText,
  type TestsDockColumnFrom,
} from "../lab-ui";
import { useNames } from "./names-context";

export type RunState = "idle" | "running" | "done" | "stale";

export { PHASE_MS };

function Stat({
  label,
  value,
  suffix = "",
  prefix = "",
  decimals = 0,
  ok,
  hint,
}: {
  label: string;
  value: number;
  suffix?: string;
  prefix?: string;
  decimals?: number;
  ok: boolean;
  hint: string;
}) {
  return (
    <div className="px-2.5 py-2">
      <div className="flex items-center justify-between gap-1">
        <span className="text-[10.5px] font-medium text-muted-foreground">{label}</span>
        <UiIcon
          name={ok ? "checkCircle" : "failCircle"}
          size={12}
          className={ok ? "text-[color:var(--lab-ok-ink)]" : "text-[color:var(--lab-down-ink)]"}
        />
      </div>
      <div className="mt-0.5 flex items-baseline justify-between gap-1.5">
        <div className={`lab-mono tabular-nums text-[14px] font-bold leading-tight ${okText(ok)}`}>
          {prefix}
          {decimals > 0 ? value.toFixed(decimals) : value.toLocaleString()}
          {suffix}
        </div>
        <span className="truncate text-[10px] text-muted-foreground">{hint}</span>
      </div>
    </div>
  );
}

function ResultCheckRow({
  check,
  index,
  onInspect,
  text,
}: {
  check: CheckResult;
  index: number;
  onInspect?: () => void;
  text: (s: string) => string;
}) {
  if (check.pass) {
    return (
      <li className="flex items-center gap-3 px-1 py-2" data-check={check.id} data-status="pass">
        <UiIcon name="checkCircle" size={16} className="text-[color:var(--lab-ok-ink)]" />
        <span className="min-w-0 flex-1 truncate text-[13px] text-foreground">{text(check.label)}</span>
        <span className="lab-mono shrink-0 text-[11.5px] font-semibold text-[color:var(--lab-ok-ink)]">
          {text(check.measured)}
        </span>
        {onInspect ? (
          <button
            type="button"
            onClick={onInspect}
            className="shrink-0 text-[12px] font-medium text-muted-foreground hover:text-foreground"
          >
            Replay
          </button>
        ) : null}
      </li>
    );
  }

  return (
    <li
      className="border-b border-border/70 py-4 first:pt-1 last:border-b-0 last:pb-1"
      data-check={check.id}
      data-status="fail"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <span
            aria-hidden
            className="lab-mono mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-[color:var(--lab-down-fill)] text-[11px] font-bold text-[color:var(--lab-down-ink)]"
          >
            {index}
          </span>
          <h3 className="text-[14px] font-semibold leading-snug tracking-normal text-foreground">
            {text(check.label)}
            <span className="sr-only">: Fail</span>
          </h3>
        </div>
        {onInspect ? (
          <button
            type="button"
            onClick={onInspect}
            className="inline-flex shrink-0 items-center gap-1 rounded-[6px] border border-border bg-card px-2 py-1 text-[11.5px] font-semibold text-[color:var(--lab-accent)] hover:border-[color:var(--lab-accent)]"
          >
            <UiIcon name="focus" size={12} />
            <span>Show on board</span>
          </button>
        ) : null}
      </div>

      <div className="ml-8 mt-2.5 grid grid-cols-2 overflow-hidden rounded-[8px] border border-border bg-muted/40">
        <div className="border-r border-border px-3 py-2">
          <div className="text-[11px] font-medium text-muted-foreground">Need</div>
          <div className="mt-0.5 text-[12.5px] font-medium leading-snug text-foreground">{text(check.target)}</div>
        </div>
        <div className="px-3 py-2">
          <div className="text-[11px] font-medium text-muted-foreground">Yours</div>
          <div className={`lab-mono mt-0.5 text-[12.5px] font-bold leading-snug ${okText(false)}`}>
            {text(check.measured)}
          </div>
        </div>
      </div>

      {check.reason ? (
        <div className="ml-8 mt-2.5 flex items-start gap-2 rounded-[6px] border border-border/80 bg-muted/50 px-2.5 py-2 text-[12.5px] leading-relaxed text-muted-foreground">
          <UiIcon name="solution" size={14} className="mt-0.5 text-[color:var(--lab-accent)]" />
          <span>
            <strong className="font-semibold text-foreground">Fix: </strong>
            {text(check.reason)}
          </span>
        </div>
      ) : null}
    </li>
  );
}

export function PhaseStrip({
  report,
  running,
  previewId,
  onPick,
  onBack,
}: {
  report: ChallengeReport;
  running: number | null;
  previewId: string | null;
  onPick: (id: string) => void;
  onBack: () => void;
}) {
  const { text } = useNames();
  const shown = running !== null ? report.phases[running] : report.phases.find((p) => p.id === previewId);
  return (
    <div className="border-b border-border bg-muted/40 px-3 py-2" data-testid="phase-strip">
      <PhaseTimeline
        steps={report.phases.map((p) => ({ id: p.id, title: p.title }))}
        playing={running}
        activeId={shown?.id ?? null}
        onPick={onPick}
        text={text}
      />
      <p className="mt-1.5 min-h-[1.25rem] text-[12px] text-muted-foreground" aria-live="polite">
        {shown ? (
          <>
            <span className="font-semibold text-foreground">{text(shown.title)}.</span>{" "}
            {shown.applicable
              ? text(shown.story)
              : `This design has no ${text(shown.missing ?? "part")}, so there is nothing to lose.`}
            {running === null ? (
              <button type="button" onClick={onBack} className="ml-2 font-medium text-[color:var(--lab-accent)] hover:underline">
                Back to my design
              </button>
            ) : null}
          </>
        ) : (
          "Pick a step to inspect it on the board."
        )}
      </p>
    </div>
  );
}

/** Optional detailed checklist modal opened only on explicit user click from the summary badge. */
export function ResultsDialog({
  report,
  onClose,
  onInspect,
  onRunAgain,
}: {
  spec: HldLabSpec;
  result: ModelResult;
  report: ChallengeReport;
  onClose: () => void;
  onInspect: (scenario: string) => void;
  onRunAgain: () => void;
}) {
  const { text } = useNames();
  const failed = report.checks.filter((check) => !check.pass);
  const passed = report.checks.filter((check) => check.pass);
  const remaining = report.total - report.passed;
  const passPct = report.total === 0 ? 0 : (report.passed / report.total) * 100;
  const inspect = (check: CheckResult) => {
    onInspect(check.scenario);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-[#0A0F2C]/55 p-3"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="lab-results-title"
        className="relative flex max-h-[90vh] w-full max-w-[560px] flex-col overflow-hidden rounded-[12px] border border-border bg-card shadow-xl"
      >
        <header className="relative shrink-0 border-b border-border px-5 pb-4 pt-5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="lab-touch-target absolute right-3 top-3 z-10 flex size-8 items-center justify-center rounded-[6px] border border-border text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Close results"
          >
            <UiIcon name="close" size={14} />
          </button>

          <p className="text-[12px] font-semibold text-[color:var(--lab-accent)]">Test report</p>
          <h2
            id="lab-results-title"
            className="lab-display mt-1 pr-8 text-[20px] font-semibold leading-tight text-foreground sm:text-[22px]"
          >
            {report.allPass ? "Your design passes" : `${remaining} ${remaining === 1 ? "check" : "checks"} need a fix`}
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
            {report.allPass
              ? "Every target in this model is met."
              : "Review what each check needs and adjust the highlighted tiers on the board."}
          </p>

          <div className="mt-4" aria-label={`${report.passed} of ${report.total} checks passed`}>
            <div className="mb-1.5 flex items-center justify-between text-[12px]">
              <span className="font-semibold text-foreground">
                {report.passed} of {report.total} passed
              </span>
              <span className={report.allPass ? "font-semibold text-[color:var(--lab-ok-ink)]" : "font-medium text-muted-foreground"}>
                {report.allPass ? "Ready" : `${remaining} remaining`}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${
                  report.allPass ? "bg-[color:var(--lab-ok)]" : "bg-[color:var(--lab-accent)]"
                }`}
                style={{ width: `${passPct}%` }}
              />
            </div>
          </div>
        </header>

        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-5 pb-3 pt-4 sm:px-6">
          {failed.length > 0 ? (
            <section aria-label="Checks to fix">
              <ol>
                {failed.map((check, index) => (
                  <ResultCheckRow
                    key={check.id}
                    check={check}
                    index={index + 1}
                    onInspect={check.scenario !== "steady" ? () => inspect(check) : undefined}
                    text={text}
                  />
                ))}
              </ol>
            </section>
          ) : null}

          {passed.length > 0 ? (
            <section aria-label="Passed checks" className={failed.length > 0 ? "mt-3 border-t border-border/70 pt-3" : undefined}>
              {failed.length > 0 ? (
                <p className="mb-1.5 text-[12px] font-semibold text-muted-foreground">Already passing ({passed.length})</p>
              ) : null}
              <ul>
                {passed.map((check, index) => (
                  <ResultCheckRow
                    key={check.id}
                    check={check}
                    index={index + 1}
                    onInspect={check.scenario !== "steady" ? () => inspect(check) : undefined}
                    text={text}
                  />
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <footer className="flex shrink-0 gap-2 border-t border-border px-5 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={() => {
              onClose();
              onRunAgain();
            }}
            className="flex-1 rounded-[8px] border border-border bg-card px-4 py-2 text-[13px] font-semibold text-foreground hover:bg-muted"
          >
            Run again
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-[1.3] rounded-[8px] bg-[color:var(--lab-accent)] px-4 py-2 text-[13px] font-semibold text-[color:var(--lab-on-accent)] hover:opacity-95"
          >
            {report.allPass ? "Back to board" : "Fix on board"}
          </button>
        </footer>
      </section>
    </div>
  );
}

export type RunPanelColumnFrom = TestsDockColumnFrom;

const COLUMN_LOOK: Record<RunPanelColumnFrom, string> = {
  "6xl": "@6xl:h-full @6xl:bg-card",
  "4xl": "@4xl:[contain:size] @4xl:bg-card @6xl:h-full",
};

/**
 * Shared dockable body rendering Test scenarios, Live metrics, and Checks.
 * Can be rendered inside TestsDock (default) or inside the unified right-hand workspace column.
 */
export function RunPanelContent({
  spec,
  result,
  report,
  state,
  running,
  ran,
  load,
  previewId,
  onLoad,
  onShow,
  onBack,
  onOpenResults,
  headerAction,
}: {
  spec: HldLabSpec;
  result: ModelResult;
  report: ChallengeReport;
  state: RunState;
  running: number | null;
  ran: boolean;
  load: number;
  previewId: string | null;
  onLoad: (n: number) => void;
  onShow: (scenario: string) => void;
  onBack: () => void;
  onOpenResults: () => void;
  headerAction?: React.ReactNode;
}) {
  const { text } = useNames();
  const [briefOpen, setBriefOpen] = useState(false);
  const [onlyFailed, setOnlyFailed] = useState(false);
  const targets = spec.levels[0]?.targets ?? {};
  const fixedLoad = Boolean(spec.challenge);
  const phaseIndex = new Map(report.phases.map((p, i) => [p.id, i]));
  const revealedFor = (c: CheckResult) => {
    if (ran) return true;
    if (running === null) return false;
    return (phaseIndex.get(c.scenario) ?? 0) <= running;
  };
  const failedCount = ran ? report.checks.filter((c) => !c.pass).length : 0;
  const sortChecks = (list: CheckResult[]) => {
    let visible = previewId && running === null ? list.filter((c) => c.scenario === previewId) : list;
    if (ran && onlyFailed && failedCount > 0 && !previewId) {
      visible = visible.filter((c) => !c.pass);
    }
    if (!ran) return visible;
    return [...visible].sort((a, b) => Number(a.pass) - Number(b.pass));
  };
  const functional = sortChecks(report.checks.filter((c) => c.kind === "functional"));
  const nonFunctional = sortChecks(report.checks.filter((c) => c.kind === "non-functional"));
  const activePhase =
    running !== null
      ? report.phases[running]
      : previewId
        ? report.phases.find((phase) => phase.id === previewId) ?? null
        : null;

  const passPct = report.total === 0 ? 0 : Math.round((report.passed / report.total) * 100);
  const verdict =
    state === "done"
      ? report.allPass
        ? `All ${report.total} checks passed`
        : `${report.passed} of ${report.total} passed · ${failedCount} need fixes`
      : state === "stale"
        ? "Modified · press Run tests to re-check"
        : state === "running"
          ? `Scenario ${(running ?? 0) + 1} of ${report.phases.length}`
          : `${report.total} checks · press Run tests`;

  return (
    <div className="flex flex-col">
      {/* Slim status header + Goal brief toggled behind (i) icon */}
      <div className="sticky top-0 z-10 border-b border-border bg-card">
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={`inline-flex size-5 shrink-0 items-center justify-center rounded-full ${
                state === "done"
                  ? report.allPass
                    ? "bg-[color:var(--lab-ok-fill)] text-[color:var(--lab-ok-ink)]"
                    : "bg-[color:var(--lab-down-fill)] text-[color:var(--lab-down-ink)]"
                  : state === "running"
                    ? "bg-[color:var(--lab-accent-soft)] text-[color:var(--lab-accent)]"
                    : "bg-muted text-muted-foreground"
              }`}
              aria-hidden
            >
              <UiIcon name={state === "done" ? (report.allPass ? "checkCircle" : "failCircle") : state === "running" ? "play" : "clock"} size={12} />
            </span>
            <p
              className={`m-0 truncate text-[12px] font-semibold ${state === "done" ? okText(report.allPass) : "text-foreground"}`}
              aria-live="polite"
              data-testid="verdict"
            >
              {verdict}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {ran ? (
              <button
                type="button"
                onClick={onOpenResults}
                className="inline-flex h-7 items-center gap-1 rounded-[6px] border border-border bg-card px-2 text-[11px] font-semibold text-muted-foreground hover:border-[color:var(--lab-accent)] hover:text-[color:var(--lab-accent)]"
                title="Open full checklist report"
              >
                <span>Report</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setBriefOpen((open) => !open)}
              aria-expanded={briefOpen}
              aria-label="Goal and constraints"
              title="Goal and constraints"
              className={`inline-flex size-7 items-center justify-center rounded-[6px] border transition-colors ${
                briefOpen
                  ? "border-[color:var(--lab-accent)] bg-[color:var(--lab-accent-soft)] text-[color:var(--lab-accent)]"
                  : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <UiIcon name="info" size={14} />
            </button>
            {headerAction}
          </div>
        </div>

        {briefOpen ? (
          <div className="border-t border-border bg-muted/45 px-3 py-2.5 text-[12px] leading-relaxed text-foreground">
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-muted-foreground">Goal & constraints</span>
              {fixedLoad ? (
                <span className="lab-mono rounded-[4px] bg-[color:var(--lab-accent-soft)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[color:var(--lab-accent)]">
                  {load.toLocaleString()} req/s
                </span>
              ) : null}
            </div>
            <p className="m-0">{text(spec.scenario)}</p>
          </div>
        ) : null}

        {state === "done" || state === "running" ? (
          <div className="h-[2px] bg-muted">
            <div
              className={`h-full transition-[width] duration-300 ${
                state === "done" ? (report.allPass ? "bg-[color:var(--lab-ok)]" : "bg-[color:var(--lab-down)]") : "bg-[color:var(--lab-accent)]"
              }`}
              style={{
                width:
                  state === "done"
                    ? `${passPct}%`
                    : `${Math.round((((running ?? 0) + 1) / Math.max(1, report.phases.length)) * 100)}%`,
              }}
            />
          </div>
        ) : null}
      </div>

      <div className="space-y-3 p-3">
        {/* Compact hairline telemetry bar */}
        <section aria-label="Live metrics">
          {fixedLoad ? null : (
            <div className="mb-2">
              <label className="flex items-center justify-between text-[11.5px] text-muted-foreground" htmlFor="lab-load">
                <span>Traffic load</span>
                <span className="lab-mono font-bold text-foreground">{load.toLocaleString()} req/s</span>
              </label>
              <input
                id="lab-load"
                type="range"
                min={500}
                max={12000}
                step={500}
                value={load}
                onChange={(e) => onLoad(Number(e.target.value))}
                className="mt-1 w-full accent-[color:var(--lab-accent)]"
              />
            </div>
          )}

          <div className="grid grid-cols-2 divide-x divide-y divide-border overflow-hidden rounded-[8px] border border-border bg-card">
            <Stat
              label="Can serve"
              value={result.capacityCeiling}
              suffix="/s"
              ok={result.pass.rps}
              hint={targets.rps ? `/${targets.rps.toLocaleString()}` : "no target"}
            />
            <Stat
              label="p99 latency"
              value={result.p99Ms}
              suffix=" ms"
              ok={result.pass.p99}
              hint={targets.p99Ms ? `< ${targets.p99Ms} ms` : "no target"}
            />
            <Stat
              label="Availability"
              value={Number((result.availability * 100).toFixed(2))}
              decimals={2}
              suffix="%"
              ok={result.pass.availability}
              hint={targets.availability ? `≥ ${(targets.availability * 100).toFixed(1)}%` : "no target"}
            />
            <Stat
              label="Cost"
              value={Number(result.costPerHour.toFixed(2))}
              decimals={2}
              prefix="$"
              suffix="/h"
              ok={result.pass.budget}
              hint={targets.budgetPerHour ? `≤ $${targets.budgetPerHour.toFixed(2)}` : "no target"}
            />
          </div>

          {result.failure ? (
            <p className="mt-2 rounded-[6px] border border-[color:var(--lab-down)]/30 bg-[color:var(--lab-down-fill)]/55 px-2.5 py-1.5 text-[11.5px] font-semibold text-[color:var(--lab-down-ink)]">
              {text(result.failure)}
            </p>
          ) : null}
          {result.dropped > 0.5 || result.blocked > 0.5 || result.backlog > 0.5 ? (
            <ul className="mt-1.5 space-y-0.5 text-[11px] text-muted-foreground">
              {result.dropped > 0.5 ? <li>Dropping {Math.round(result.dropped).toLocaleString()}/s (over capacity)</li> : null}
              {result.blocked > 0.5 ? <li>Firewall blocking {Math.round(result.blocked).toLocaleString()}/s</li> : null}
              {result.backlog > 0.5 ? (
                <li>Queue falling behind by {Math.round(result.backlog).toLocaleString()}/s: add workers</li>
              ) : null}
            </ul>
          ) : null}
        </section>

        {/* Clean Scenario Selector Dropdown — shown on multi-scenario labs */}
        {report.phases.length > 1 ? (
          <section aria-label="Scenario filter">
            <div className="flex items-center gap-2">
              <label htmlFor="lab-scenario-select" className="shrink-0 text-[11px] font-semibold text-muted-foreground">
                Scenario
              </label>
              <select
                id="lab-scenario-select"
                data-testid="phase-timeline"
                disabled={running !== null}
                value={running !== null ? (report.phases[running]?.id ?? "all") : (previewId ?? "all")}
                onChange={(e) => {
                  const next = e.target.value;
                  if (next === "all") onBack();
                  else onShow(next);
                }}
                className="h-8 min-w-0 flex-1 rounded-[7px] border border-border bg-card px-2.5 text-[12px] font-medium text-foreground outline-none transition-colors hover:border-[color:var(--lab-accent)]/60 focus-visible:border-[color:var(--lab-accent)] focus-visible:ring-2 focus-visible:ring-[color:var(--lab-accent)]/20 disabled:opacity-70"
              >
                <option value="all">
                  All scenarios ({ran ? `${report.passed}/${report.total} passed` : `${report.total} checks`})
                </option>
                {report.phases.map((phase, index) => {
                  const phaseChecks = report.checks.filter((check) => check.scenario === phase.id);
                  const phasePassed = phaseChecks.filter((check) => check.pass).length;
                  const countText = ran ? `${phasePassed}/${phaseChecks.length}` : `${phaseChecks.length}`;
                  return (
                    <option key={phase.id} value={phase.id}>
                      {index + 1}. {text(phase.title)} ({countText})
                    </option>
                  );
                })}
              </select>
            </div>
            {activePhase ? (
              <div className="mt-1.5 flex items-start justify-between gap-2 rounded-[7px] border border-border bg-muted/40 px-2.5 py-2 text-[11.5px] leading-snug text-muted-foreground">
                <p className="m-0 min-w-0 flex-1">
                  <span className="font-semibold text-foreground">{text(activePhase.title)}: </span>
                  {activePhase.applicable
                    ? text(activePhase.story)
                    : `No ${text(activePhase.missing ?? "part")} on board, so nothing breaks here.`}
                </p>
                {previewId && running === null ? (
                  <button
                    type="button"
                    onClick={onBack}
                    className="shrink-0 font-semibold text-[color:var(--lab-accent)] hover:underline"
                  >
                    Show all
                  </button>
                ) : null}
              </div>
            ) : null}
          </section>
        ) : null}

        {/* Primary Checklist */}
        <section aria-labelledby="lab-checks-heading">
          {ran && failedCount > 0 && failedCount < report.total && !previewId ? (
            <div className="mb-2 flex items-center justify-between gap-2">
              <span id="lab-checks-heading" className="text-[11px] font-semibold text-muted-foreground">
                Checks
              </span>
              <div className="inline-flex rounded-[6px] border border-border bg-muted/50 p-0.5 text-[10.5px] font-semibold">
                <button
                  type="button"
                  onClick={() => setOnlyFailed(false)}
                  className={`rounded-[4px] px-2 py-0.5 transition-colors ${!onlyFailed ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"}`}
                >
                  All ({report.total})
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyFailed(true)}
                  className={`rounded-[4px] px-2 py-0.5 transition-colors ${onlyFailed ? "bg-card text-[color:var(--lab-down-ink)] shadow-xs" : "text-muted-foreground hover:text-foreground"}`}
                >
                  Failed ({failedCount})
                </button>
              </div>
            </div>
          ) : (
            <span id="lab-checks-heading" className="sr-only">
              Checks
            </span>
          )}

          <div className="space-y-3">
            {[
              ["What it does", functional] as const,
              ["Performance & uptime", nonFunctional] as const,
            ].map(([title, list]) => {
              if (list.length === 0) return null;
              const showGroupHeader = functional.length > 0 && nonFunctional.length > 0;
              return (
                <section key={title} aria-label={`${title} checks`}>
                  {showGroupHeader ? (
                    <h4 className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-semibold text-muted-foreground">
                      <span>{title}</span>
                      <span className="lab-mono font-normal">
                        {list.filter((c) => revealedFor(c) && c.pass).length}/{list.length}
                      </span>
                    </h4>
                  ) : null}
                  <ul className="space-y-1.5">
                    {list.map((c) => (
                      <CheckSlot
                        key={c.id}
                        check={c}
                        revealed={revealedFor(c)}
                        onShow={c.scenario !== "steady" ? () => onShow(c.scenario) : undefined}
                        text={text}
                      />
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

export function RunPanel({
  spec,
  result,
  report,
  state,
  running,
  ran,
  load,
  previewId,
  open,
  fullscreen = false,
  columnFrom = "6xl",
  onLoad,
  onShow,
  onBack,
  onToggle,
  onOpenResults,
}: {
  spec: HldLabSpec;
  result: ModelResult;
  report: ChallengeReport;
  state: RunState;
  running: number | null;
  ran: boolean;
  load: number;
  previewId: string | null;
  open: boolean | null;
  fullscreen?: boolean;
  columnFrom?: RunPanelColumnFrom;
  onLoad: (n: number) => void;
  onShow: (scenario: string) => void;
  onBack: () => void;
  onToggle: () => void;
  onOpenResults: () => void;
}) {
  return (
    <TestsDock
      open={fullscreen ? open === true : open}
      columnFrom={columnFrom}
      closedAs={fullscreen ? "tab" : "rail"}
      badge={ran ? `${report.passed}/${report.total}` : String(report.total)}
      tone={ran ? (report.allPass ? "pass" : "fail") : "idle"}
      onOpen={onToggle}
      className={COLUMN_LOOK[columnFrom]}
      testId="run-panel"
    >
      <RunPanelContent
        spec={spec}
        result={result}
        report={report}
        state={state}
        running={running}
        ran={ran}
        load={load}
        previewId={previewId}
        onLoad={onLoad}
        onShow={onShow}
        onBack={onBack}
        onOpenResults={onOpenResults}
        headerAction={<TestsDockClose onClose={onToggle} />}
      />
    </TestsDock>
  );
}
