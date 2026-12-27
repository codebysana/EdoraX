import type { ReactNode } from "react";
import { Glyph, UiIcon, type LabBrandIconKey } from "./Glyph";
import { ReplicaMatrix } from "./ReplicaMatrix";
import { loadPercent, loadState, tint, type LabRole } from "./bench";

/** How the learner's design stands against the reference solution (used in Solution / Compare mode). */
export interface NodeGhost {
  state: "matched" | "missing" | "diff";
  /** Concise labels for what differs on this node. */
  notes: string[];
}

export interface NodeCardProps {
  /** The part's name in the chosen naming mode. */
  name: string;
  /** Under the name: the size and count, or a short role word. */
  subtitle: string;
  role: LabRole;
  /** Optional official brand emblem (used in AWS naming mode). */
  brand?: LabBrandIconKey;
  /** CSS colour for ports and role icon accents. */
  color: string;
  /** Machines running now (after any loss). */
  units?: number;
  /** How busy, 0 to 1 and beyond. Null when it does not apply (not linked, managed, down). */
  load?: number | null;
  /** One machine of a fleet is down and the others cover. */
  lost?: boolean;
  /** The whole part is down. */
  down?: boolean;
  /** Armed to break: it goes down when the learner presses Run, not before. */
  armed?: boolean;
  /** Connected into the request path. */
  linked?: boolean;
  /** A managed service that grows by itself. */
  managed?: boolean;
  selected?: boolean;
  /** Dimmed because something else is in focus. */
  dimmed?: boolean;
  /** The Inspector panel is currently open for this part. */
  open?: boolean;
  /** Reference solution: explains why the part is present instead of editing. */
  readOnly?: boolean;
  /** Shake once: a fault is playing on this part. */
  shaking?: boolean;
  ghost?: NodeGhost;
  /** A short note under the meter. */
  note?: string;
  /** Replaces the meter, for the client: "where requests start". */
  caption?: string;
  /** Tooltip for the whole card. */
  title?: string;
  /** Attribute so keyboard focus returns cleanly when closing the inspector. */
  tuneFor?: string;
  tuneDisabled?: boolean;
  onTune?: () => void;
  /** Ports (React Flow handles on the board). */
  children?: ReactNode;
}

/**
 * Architectural node card on the Paper + Cobalt grid: crisp 1px borders, filled Iconify
 * emblem, live utilisation matrix, explicit state chips, and direct click-to-inspect
 * affordance (never hidden on hover).
 */
export function NodeCard(p: NodeCardProps) {
  const { down = false, linked = true, selected = false, units = 1, load = null, lost = false, open = false } = p;
  const state = load != null ? loadState(load) : null;
  const ghost = p.ghost;
  const armed = Boolean(p.armed) && !down;
  const over = state?.key === "over";
  const active = open || selected;

  const frameStyle = down
    ? "border-[color:var(--lab-down)] bg-[color:var(--lab-down-fill)]/35"
    : armed
      ? "border-dashed border-[color:var(--lab-down)]"
      : active
        ? "border-[color:var(--lab-accent)] ring-2 ring-[color:var(--lab-accent)]/20"
        : ghost?.state === "missing"
          ? "border-dashed border-[color:var(--lab-accent)] bg-[color:var(--lab-accent-soft)]/50"
          : ghost?.state === "diff"
            ? "border-[color:var(--lab-warm)]"
            : ghost?.state === "matched"
              ? "border-[color:var(--lab-ok)]"
              : over
                ? "border-[color:var(--lab-down)]"
                : state?.key === "hot"
                  ? "border-[color:var(--lab-hot)]"
                  : !linked
                    ? "border-dashed border-[color:var(--lab-ink2)]/45"
                    : "border-[color:var(--lab-grid)] hover:border-[color:var(--lab-accent)]/60";

  return (
    <div
      title={p.title}
      className={`group/node relative flex min-h-[112px] w-[198px] flex-col justify-between rounded-[8px] border bg-card px-3 py-2.5 text-card-foreground transition-[border-color,opacity,background-color] duration-150 ${frameStyle} ${p.dimmed ? "opacity-35" : ""} ${p.shaking ? "lab-shake" : ""}`}
    >
      {p.children}

      {/* Header: icon well + title + subtitle */}
      <div className="flex items-start gap-2.5">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border ${
            p.brand
              ? "border-[color:var(--lab-grid)] bg-white dark:bg-[#172046]"
              : "border-transparent"
          }`}
          style={p.brand ? undefined : { backgroundColor: tint(p.color, 12), color: down ? "var(--lab-down)" : p.color }}
        >
          <Glyph role={p.role} size={p.brand ? 20 : 18} brand={p.brand} />
        </span>
        <div className="min-w-0 flex-1">
          <div
            title={p.name}
            className={`line-clamp-2 text-[13px] font-semibold leading-snug tracking-tight ${down ? "line-through text-[color:var(--lab-down-ink)]" : "text-foreground"}`}
          >
            {p.name}
          </div>
          <div className="lab-mono mt-0.5 truncate text-[10.5px] font-medium text-muted-foreground">
            {p.subtitle}
          </div>
        </div>
      </div>

      {/* Live utilisation or connection state */}
      <div className="mt-2 min-h-[20px]">
        {down ? (
          <span
            title="This part is down (offline). Requests through it fail."
            className="inline-flex items-center gap-1 rounded-[5px] border border-[color:var(--lab-down)]/40 bg-[color:var(--lab-down-fill)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[color:var(--lab-down-ink)]"
          >
            <UiIcon name="failCircle" size={12} />
            Down
          </span>
        ) : !linked ? (
          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
            <UiIcon name="link" size={12} />
            Not connected
          </span>
        ) : load != null ? (
          <div className="flex items-center gap-2">
            <ReplicaMatrix units={units} load={load} lost={lost} />
            <span className="lab-mono shrink-0 text-[11.5px] font-bold tabular-nums" style={{ color: state!.ink }}>
              {loadPercent(load)}%
            </span>
          </div>
        ) : p.caption ? (
          <span className="text-[11px] text-muted-foreground">{p.caption}</span>
        ) : p.managed ? (
          <span className="text-[11px] text-muted-foreground">Scales automatically</span>
        ) : null}
      </div>

      {/* Status + visible Inspect/Why action trigger */}
      <div className="mt-2 flex items-center justify-between gap-1.5 border-t border-border/70 pt-1.5">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
          {state?.tag ? (
            <span
              title={state.hint}
              className="rounded-[4px] px-1.5 py-px text-[9.5px] font-bold tracking-wide text-white"
              style={{ backgroundColor: state.badge }}
            >
              {state.tag}
            </span>
          ) : null}
          {armed ? (
            <span
              title="This part breaks when you press Run tests."
              data-testid="armed-tag"
              className="rounded-[4px] border border-dashed border-[color:var(--lab-down)] bg-[color:var(--lab-down-fill)] px-1.5 py-px text-[9.5px] font-bold tracking-wide text-[color:var(--lab-down-ink)]"
            >
              ARMED
            </span>
          ) : null}
          {lost && over ? (
            <span
              title="One machine is down, and the others cannot take on all of its work."
              className="rounded-[4px] border border-[color:var(--lab-down)] bg-[color:var(--lab-down-fill)] px-1.5 py-px text-[9.5px] font-bold text-[color:var(--lab-down-ink)]"
            >
              1 DOWN
            </span>
          ) : null}
          {lost && !over ? (
            <span
              title="One machine is down. The others take over its work (failover)."
              className="whitespace-nowrap rounded-[4px] bg-[color:var(--lab-ok-ink)] px-1.5 py-px text-[9.5px] font-bold text-white"
            >
              1 DOWN, OTHERS COVER
            </span>
          ) : null}
          {ghost?.state === "missing" ? (
            <span className="rounded-[4px] bg-[color:var(--lab-accent)] px-1.5 py-px text-[9.5px] font-semibold text-[color:var(--lab-on-accent)]">
              Missing in yours
            </span>
          ) : null}
          {ghost?.state === "matched" ? (
            <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[color:var(--lab-ok-ink)]">
              <UiIcon name="checkCircle" size={12} />Matches yours
            </span>
          ) : null}
          {ghost?.state === "diff" ? (
            <span
              title={ghost.notes.join("; ")}
              className="max-w-[136px] truncate rounded-[4px] bg-[color:var(--lab-warm-fill)] px-1.5 py-px text-[10px] font-semibold text-[color:var(--lab-warm-ink)]"
            >
              {ghost.notes[0]}
            </span>
          ) : null}
          {!down && !armed && linked && !state?.tag && !lost && !ghost && p.note ? (
            <span className="truncate text-[10.5px] text-muted-foreground" title={p.note}>
              {p.note}
            </span>
          ) : null}
        </div>

        {p.onTune ? (
          <button
            type="button"
            data-settings-for={p.tuneFor}
            aria-label={p.readOnly ? `Why ${p.name} is in the solution` : `Settings for ${p.name}`}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={open ? "lab-settings-drawer" : undefined}
            disabled={p.tuneDisabled}
            onClick={(e) => {
              e.stopPropagation();
              p.onTune?.();
            }}
            className={`nodrag nopan inline-flex h-6 shrink-0 items-center gap-1 rounded-[5px] border px-1.5 text-[10.5px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--lab-accent)] disabled:hidden ${
              active
                ? "border-[color:var(--lab-accent)] bg-[color:var(--lab-accent)] text-[color:var(--lab-on-accent)]"
                : "border-border bg-muted/60 text-foreground hover:border-[color:var(--lab-accent)] hover:bg-[color:var(--lab-accent-soft)] hover:text-[color:var(--lab-accent)]"
            }`}
          >
            <UiIcon name={p.readOnly ? "info" : "tune"} size={11} />
            <span>{p.readOnly ? "Why" : "Tune"}</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}
