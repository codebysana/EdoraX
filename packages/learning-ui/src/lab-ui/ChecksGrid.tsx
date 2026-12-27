"use client";

// The scenario timeline and verification check cards. Compact scannable rows
// when pending/passing, and expanded Comparison + "Fix:" cards on failure.

import { UiIcon } from "./Glyph";
import { okText } from "./bench";

/** How long a run stays on each scenario, in milliseconds. */
export const PHASE_MS = 2600;

export interface TimelineStep {
  id: string;
  title: string;
}

export interface CheckView {
  id: string;
  label: string;
  pass: boolean;
  measured: string;
  target: string;
  reason?: string;
}

const same = (s: string) => s;

/** Scenario step switcher: one segment per scenario, with a clean Cobalt progress indicator while running. */
export function PhaseTimeline({
  steps,
  playing,
  activeId,
  onPick,
  text = same,
}: {
  steps: TimelineStep[];
  playing: number | null;
  activeId?: string | null;
  onPick?: (id: string) => void;
  text?: (s: string) => string;
}) {
  const shownId = playing !== null ? steps[playing]?.id : activeId;
  return (
    <ol className="flex overflow-hidden rounded-[8px] border border-border bg-card" data-testid="phase-timeline">
      {steps.map((p, i) => {
        const active = shownId === p.id;
        const now = playing === i;
        const past = playing !== null && i < playing;
        return (
          <li key={p.id} className="min-w-0 flex-1 border-l border-border first:border-l-0">
            <button
              type="button"
              disabled={playing !== null || !onPick}
              onClick={() => onPick?.(p.id)}
              aria-current={active ? "step" : undefined}
              className={`relative flex w-full flex-col items-start gap-0.5 px-2.5 pb-2.5 pt-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--lab-accent)] disabled:cursor-default ${
                active ? "bg-[color:var(--lab-accent-soft)]/70" : "hover:bg-muted/70"
              }`}
            >
              <span className="flex items-center gap-1 text-[10.5px] font-medium text-muted-foreground">
                <span className="lab-mono">{String(i + 1).padStart(2, "0")}</span>
                {i > 0 ? (
                  <UiIcon name="fault" size={11} className="text-[color:var(--lab-warm-ink)]" label="Fault check" />
                ) : null}
              </span>
              <span className="w-full truncate text-[12px] font-semibold text-foreground">{text(p.title)}</span>
              <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-border/60">
                {now ? (
                  <span
                    key={`fill-${i}`}
                    className="lab-fill block h-full bg-[color:var(--lab-accent)]"
                    style={{ ["--lab-phase-ms" as string]: `${PHASE_MS}ms` }}
                  />
                ) : past || (playing === null && active) ? (
                  <span className="block h-full bg-[color:var(--lab-accent)]" />
                ) : null}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Verification check row:
 * - Pending: compact single block with target inline so checks are visible immediately.
 * - Passing: single-line row with green measured value and replay action.
 * - Failing: prominent bordered card with Need vs Yours table, "Fix:" advice, and Show on board CTA.
 */
export function CheckSlot({
  check,
  revealed,
  onShow,
  text = same,
}: {
  check: CheckView;
  revealed: boolean;
  /** Replays or highlights the scene this check was measured in. */
  onShow?: () => void;
  text?: (s: string) => string;
}) {
  const status = !revealed ? "Not run yet" : check.pass ? "Pass" : "Fail";

  if (!revealed) {
    return (
      <li
        className="rounded-[8px] border border-border bg-card px-2.5 py-2"
        data-check={check.id}
        data-status="pending"
      >
        <div className="flex items-start gap-2">
          <span
            aria-hidden
            className="mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
          >
            <UiIcon name="clock" size={12} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[12.5px] font-medium leading-snug text-foreground">
              {text(check.label)}
              <span className="sr-only">: {status}</span>
            </div>
            <div className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
              Need: {text(check.target)}
            </div>
          </div>
        </div>
      </li>
    );
  }

  if (check.pass) {
    return (
      <li
        className="rounded-[8px] border border-border bg-card px-2.5 py-2"
        data-check={check.id}
        data-status="pass"
        title={`Need: ${text(check.target)}`}
      >
        <div className="flex items-start gap-2">
          <span
            aria-hidden
            className="mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full bg-[color:var(--lab-ok-fill)] text-[color:var(--lab-ok-ink)]"
          >
            <UiIcon name="checkCircle" size={12} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 text-[12.5px] font-medium leading-snug text-foreground">
                {text(check.label)}
                <span className="sr-only">: {status}</span>
              </div>
              {onShow ? (
                <button
                  type="button"
                  onClick={onShow}
                  className="inline-flex h-6 shrink-0 items-center gap-1 rounded-[5px] border border-border bg-card px-1.5 text-[10.5px] font-semibold text-muted-foreground hover:border-[color:var(--lab-accent)] hover:text-[color:var(--lab-accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--lab-accent)]"
                  title="Replay scenario on board"
                >
                  <UiIcon name="focus" size={11} />
                  <span>Replay</span>
                </button>
              ) : null}
            </div>
            <div className="lab-mono mt-0.5 break-words text-[11px] font-medium leading-snug text-[color:var(--lab-ok-ink)]">
              {text(check.measured)}
            </div>
          </div>
        </div>
      </li>
    );
  }

  return (
    <li
      className="rounded-[8px] border border-[color:var(--lab-down)]/45 bg-card p-2.5 transition-colors"
      data-check={check.id}
      data-status="fail"
    >
      <div className="flex items-start gap-2">
        <span
          aria-hidden
          className="mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full bg-[color:var(--lab-down-fill)] text-[color:var(--lab-down-ink)]"
        >
          <UiIcon name="failCircle" size={12} />
        </span>

        <div className="min-w-0 flex-1 text-[12.5px] font-semibold leading-snug text-foreground">
          {text(check.label)}
          <span className="sr-only">: {status}</span>
        </div>

        {onShow ? (
          <button
            type="button"
            onClick={onShow}
            className="inline-flex h-6 shrink-0 items-center gap-1 rounded-[5px] border border-border bg-card px-2 text-[11px] font-semibold text-foreground transition-colors hover:border-[color:var(--lab-accent)] hover:text-[color:var(--lab-accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--lab-accent)]"
          >
            <UiIcon name="focus" size={11} />
            <span>Show on board</span>
          </button>
        ) : null}
      </div>

      <dl className="mt-2 grid grid-cols-2 divide-x divide-border rounded-[6px] border border-border/80 bg-muted/35">
        <div className="px-2.5 py-1.5">
          <dt className="text-[10.5px] font-medium text-muted-foreground">Need</dt>
          <dd className="mt-0.5 text-[11.5px] font-medium leading-snug text-foreground">{text(check.target)}</dd>
        </div>
        <div className="px-2.5 py-1.5">
          <dt className="text-[10.5px] font-medium text-muted-foreground">Yours</dt>
          <dd className={`lab-mono mt-0.5 text-[11.5px] font-bold leading-snug ${okText(false)}`}>
            {text(check.measured)}
          </dd>
        </div>
      </dl>

      {check.reason ? (
        <div className="mt-2 flex items-start gap-2 rounded-[6px] border border-border/70 bg-muted/55 px-2.5 py-1.5 text-[11.5px] leading-relaxed text-foreground">
          <UiIcon name="solution" size={13} className="mt-0.5 text-[color:var(--lab-accent)]" />
          <p className="m-0 min-w-0 flex-1 text-muted-foreground">
            <span className="font-semibold text-foreground">Fix: </span>
            {text(check.reason)}
          </p>
        </div>
      ) : null}
    </li>
  );
}
