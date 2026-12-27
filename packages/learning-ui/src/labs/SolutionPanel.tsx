"use client";

// Solution and Comparison UI pieces: part explainer (why a component is in the
// reference + side-by-side comparison against the learner's own settings), interactive
// diff navigator, and clean Paper/Cobalt confirmation banner.

import type { CSSProperties } from "react";
import { UiIcon } from "../lab-ui";
import type { ComponentKind, PropertyDef } from "./catalog";
import { COMPONENT_CATALOG } from "./catalog";
import {
  formatComparePropValue,
  type ComparePartDiff,
  type CompareResult,
} from "./solution";
import type { NodeConfig } from "./hld-board-model";
import type { SolutionDef, SolutionPart } from "./types";
import type { TierLoad } from "./tiered-architecture";
import { KindGlyph } from "./Glyph";
import { colorOf, tint } from "./board-style";
import { Cassette, cacheSentence } from "./SettingsDrawer";
import { AWS_PARTS, AWS_PROPS, sizeLabel } from "./aws-names";
import { useNames } from "./names-context";

const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--lab-accent)]";

/** Side-by-side config comparison for one component kind (`Yours` vs `Reference`). */
export function PartDiffSummary({
  kind,
  diff,
  nameOf,
}: {
  kind: ComponentKind;
  diff: ComparePartDiff;
  nameOf: (k: ComponentKind) => string;
}) {
  const { mode } = useNames();
  const formatVal = (propId: string, val: number | string) => {
    const prop = COMPONENT_CATALOG[kind].properties.find((p) => p.id === propId);
    if (!prop) return String(val);
    if (prop.type === "size") return sizeLabel(kind, String(val), mode).label;
    return formatComparePropValue(prop, val);
  };

  if (diff.status === "missing") {
    return (
      <div className="mb-3 rounded-[8px] border border-[color:var(--lab-accent)]/40 bg-[color:var(--lab-accent-soft)]/50 p-2.5 text-[12px]">
        <div className="flex items-center gap-1.5 font-semibold text-[color:var(--lab-accent)]">
          <UiIcon name="warnCircle" size={14} />
          <span>Missing from your board</span>
        </div>
        <p className="mt-1 text-muted-foreground">
          The reference adds <strong className="text-foreground">{nameOf(kind)}</strong>
          {diff.refCount > 1 ? ` (${diff.refCount})` : ""}. Your design has none.
        </p>
      </div>
    );
  }

  if (diff.status === "extra") {
    return (
      <div className="mb-3 rounded-[8px] border border-[color:var(--lab-warm)]/40 bg-[color:var(--lab-warm-fill)]/55 p-2.5 text-[12px]">
        <div className="flex items-center gap-1.5 font-semibold text-[color:var(--lab-warm-ink)]">
          <UiIcon name="diff" size={14} />
          <span>Extra part in your design</span>
        </div>
        <p className="mt-1 text-muted-foreground">
          You included <strong className="text-foreground">{nameOf(kind)}</strong>, which the reference solves without.
        </p>
      </div>
    );
  }

  if (diff.status === "matched" && diff.mineCount === diff.refCount) {
    return (
      <div className="mb-3 flex items-center gap-2 rounded-[8px] border border-[color:var(--lab-ok)]/40 bg-[color:var(--lab-ok-fill)]/70 px-2.5 py-2 text-[12px] font-semibold text-[color:var(--lab-ok-ink)]">
        <UiIcon name="checkCircle" size={15} />
        <span>Matches reference configuration</span>
      </div>
    );
  }

  return (
    <div className="mb-3 rounded-[8px] border border-[color:var(--lab-warm)]/45 bg-[color:var(--lab-warm-fill)]/35 p-2.5">
      <div className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold text-[color:var(--lab-warm-ink)]">
        <UiIcon name="diff" size={14} />
        <span>Configuration differences</span>
      </div>
      <div className="space-y-1.5 text-[11.5px]">
        {diff.mineCount !== diff.refCount ? (
          <div className="grid grid-cols-[1fr_auto_auto] items-center gap-2 rounded-[6px] border border-border bg-card px-2 py-1.5">
            <span className="font-medium text-foreground">Part count</span>
            <span className="lab-mono text-[color:var(--lab-down-ink)]">Yours: {diff.mineCount}</span>
            <span className="lab-mono font-bold text-[color:var(--lab-ok-ink)]">Ref: {diff.refCount}</span>
          </div>
        ) : null}
        {diff.props.map((pd) => (
          <div
            key={pd.id}
            className="rounded-[6px] border border-border bg-card px-2 py-1.5"
          >
            <div className="font-medium text-foreground">{pd.label}</div>
            <div className="mt-1 grid grid-cols-2 gap-2 border-t border-border/60 pt-1">
              <div>
                <div className="text-[10px] text-muted-foreground">Yours</div>
                <div className="lab-mono font-semibold text-[color:var(--lab-down-ink)]">
                  {formatVal(pd.id, pd.mineRaw)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-muted-foreground">Reference</div>
                <div className="lab-mono font-semibold text-[color:var(--lab-ok-ink)]">
                  {formatVal(pd.id, pd.refRaw)}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Why one part is in the reference design, plus optional side-by-side comparison diff. */
export function PartExplainer({
  id,
  kind,
  part,
  cfg,
  tier,
  checkLabels,
  diff,
  anchor,
  floating,
  docked,
  onClose,
}: {
  id: string;
  kind: ComponentKind;
  part: SolutionPart | undefined;
  cfg: NodeConfig;
  tier?: TierLoad;
  checkLabels: Record<string, string>;
  diff?: ComparePartDiff;
  anchor?: CSSProperties;
  floating?: boolean;
  docked?: boolean;
  onClose?: () => void;
}) {
  const def = COMPONENT_CATALOG[kind];
  const { mode, nameOf, text } = useNames();
  const aws = mode === "aws" ? AWS_PARTS[kind] : undefined;
  const settings = def.properties.filter(
    (p) => !["minCount", "maxCount", "targetUtil", "autoscale"].includes(p.id) || Number(cfg.autoscale ?? 0) > 0,
  );
  const valueText = (p: PropertyDef, v: number | string | undefined): string => {
    const value = v ?? p.default;
    if (p.type === "toggle") return Number(value) > 0 ? "On" : "Off";
    if (p.type === "ratio") return `${Math.round(Number(value) * 100)}%`;
    if (p.type === "size") return sizeLabel(kind, String(value), mode).label;
    return String(value);
  };
  const h = "mb-1 mt-3 text-[11.5px] font-semibold text-foreground";

  return (
    <Cassette
      id={id}
      kind={kind}
      label={`Why ${nameOf(kind)} is in the solution`}
      title={nameOf(kind)}
      subtitle="Reference architecture"
      anchor={anchor}
      floating={floating}
      docked={docked}
      onClose={onClose}
    >
      <div data-testid="part-explainer">
        {diff ? <PartDiffSummary kind={kind} diff={diff} nameOf={nameOf} /> : null}
        {aws ? <p className="mb-2 text-[12px] leading-snug text-muted-foreground">{aws.meaning}</p> : null}
        {part ? (
          <>
            <h3 className={h}>Why it is here</h3>
            <p className="text-[12.5px] leading-relaxed text-foreground">{text(part.why)}</p>
            {part.checks.length > 0 ? (
              <>
                <h3 className={h}>Checks it helps pass</h3>
                <ul className="space-y-1 text-[12px] leading-snug text-muted-foreground">
                  {part.checks.map((c) => (
                    <li key={c} className="flex items-start gap-1.5">
                      <UiIcon name="checkCircle" size={13} className="mt-0.5 text-[color:var(--lab-ok-ink)]" />
                      <span>{text(checkLabels[c] ?? c)}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            <h3 className={h}>Without it</h3>
            <p className="text-[12.5px] leading-relaxed text-muted-foreground">{text(part.without)}</p>
          </>
        ) : (
          <p className="text-[12.5px] leading-relaxed text-muted-foreground">
            This is where requests enter the system.
          </p>
        )}

        {tier?.cacheStats ? (
          <div
            className="mt-3 rounded-[6px] border border-border bg-muted/45 px-2.5 py-2 text-[11.5px] leading-snug text-foreground"
            data-testid="explainer-cache-stats"
          >
            {cacheSentence(tier.cacheStats)}
          </div>
        ) : null}

        {settings.length > 0 ? (
          <>
            <h3 className={h}>Reference settings</h3>
            <dl className="divide-y divide-border/70 rounded-[8px] border border-border bg-muted/35 text-[11.5px]">
              {settings.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 px-2.5 py-1.5">
                  <dt className="text-muted-foreground">
                    {(mode === "aws" ? AWS_PROPS[kind]?.[p.id]?.label : undefined) ?? p.label}
                  </dt>
                  <dd className="lab-mono font-semibold text-foreground">{valueText(p, cfg[p.id])}</dd>
                </div>
              ))}
            </dl>
            {aws ? (
              <div className="mt-2.5 flex items-start gap-2 rounded-[6px] border border-border bg-muted/45 px-2.5 py-2 text-[11.5px] leading-snug text-muted-foreground">
                <UiIcon name="solution" size={14} className="mt-0.5 text-[color:var(--lab-accent)]" />
                <span>
                  <strong className="font-semibold text-foreground">Remember: </strong>
                  {aws.remember}
                </span>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </Cassette>
  );
}

/** Part index in Solution view, with status indicators when comparing against your board. */
export function PartList({
  solution,
  nodes,
  openId,
  diffsByKind,
  onOpen,
}: {
  solution: SolutionDef;
  nodes: { id: string; kind: ComponentKind }[];
  openId: string | null;
  diffsByKind?: Partial<Record<ComponentKind, ComparePartDiff>>;
  onOpen: (id: string) => void;
}) {
  const { nameOf, text } = useNames();
  return (
    <div className="flex flex-col overflow-hidden border-b border-border bg-card/50 p-3 @2xl:border-b-0 @2xl:border-r @6xl:h-full @6xl:min-h-0" role="group" aria-label="Parts of the solution">
      <div className="mb-1 pr-8 text-[12px] font-semibold text-foreground">Reference parts</div>
      <p className="mb-2.5 text-[11.5px] leading-snug text-muted-foreground">{text(solution.summary)}</p>
      <div className="custom-scrollbar flex gap-1.5 overflow-x-auto pb-1 @2xl:block @2xl:space-y-1 @2xl:overflow-visible @2xl:pb-0 @6xl:min-h-0 @6xl:flex-1 @6xl:overflow-y-auto @6xl:pr-1">
        {nodes
          .filter((n) => n.kind !== "client")
          .map((n) => {
            const d = diffsByKind?.[n.kind];
            const active = openId === n.id;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => onOpen(n.id)}
                aria-pressed={active}
                className={`flex shrink-0 items-center gap-2 rounded-[7px] border bg-card px-2.5 py-2 text-left text-[12px] font-medium transition-colors hover:border-[color:var(--lab-accent)]/60 @2xl:w-full ${FOCUS} ${
                  active
                    ? "border-[color:var(--lab-accent)] bg-[color:var(--lab-accent-soft)]/60"
                    : "border-border"
                }`}
              >
                <span
                  aria-hidden
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px]"
                  style={{ backgroundColor: tint(colorOf(n.kind), 12), color: colorOf(n.kind) }}
                >
                  <KindGlyph kind={n.kind} size={15} />
                </span>
                <span className="min-w-0 flex-1 whitespace-nowrap leading-tight @2xl:whitespace-normal">
                  {nameOf(n.kind)}
                </span>
                {d && d.status !== "matched" ? (
                  <span
                    className={`rounded-[4px] px-1.5 py-0.5 text-[10px] font-semibold ${
                      d.status === "missing"
                        ? "bg-[color:var(--lab-accent-soft)] text-[color:var(--lab-accent)]"
                        : "bg-[color:var(--lab-warm-fill)] text-[color:var(--lab-warm-ink)]"
                    }`}
                  >
                    {d.status === "missing" ? "Missing" : "Diff"}
                  </span>
                ) : null}
              </button>
            );
          })}
      </div>
    </div>
  );
}

/**
 * Interactive Comparison overview inside the docked workspace (replaces the old
 * off-screen bottom strip). Clicking any difference selects & centers that part on
 * both boards and opens its side-by-side property breakdown.
 */
export function CompareView({
  compare,
  onClose,
  onFocusPart,
}: {
  compare: CompareResult;
  onClose: () => void;
  onFocusPart?: (diff: ComparePartDiff) => void;
}) {
  const { text, nameOf } = useNames();
  const actionParts = compare.parts.filter((p) => p.status !== "matched");
  const matchedParts = compare.parts.filter((p) => p.status === "matched");

  return (
    <section
      className="space-y-3 p-3.5"
      aria-label="Compare with my design"
      data-testid="compare-view"
    >
      <div className="rounded-[8px] border border-border bg-muted/45 p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <UiIcon
              name={actionParts.length === 0 && compare.missingLinks.length === 0 ? "checkCircle" : "compare"}
              size={16}
              className="mt-0.5 text-[color:var(--lab-accent)]"
            />
            <p className="text-[13px] font-semibold leading-snug text-foreground" aria-live="polite">
              {text(compare.headline)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`shrink-0 rounded-[5px] border border-border bg-card px-2 py-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground ${FOCUS}`}
          >
            Back to solution
          </button>
        </div>
      </div>

      {actionParts.length > 0 ? (
        <div className="space-y-2">
          <div className="text-[11.5px] font-semibold text-foreground">
            Differences to review ({actionParts.length})
          </div>
          <ul className="space-y-2">
            {actionParts.map((part) => {
              const tag =
                part.status === "missing"
                  ? "Missing in yours"
                  : part.status === "extra"
                    ? "Extra in yours"
                    : `${part.props.length || 1} setting diff`;
              const badgeCls =
                part.status === "missing"
                  ? "bg-[color:var(--lab-accent-soft)] text-[color:var(--lab-accent)]"
                  : part.status === "extra"
                    ? "bg-muted text-muted-foreground"
                    : "bg-[color:var(--lab-warm-fill)] text-[color:var(--lab-warm-ink)]";
              return (
                <li key={`${part.kind}-${part.status}`}>
                  <button
                    type="button"
                    onClick={() => onFocusPart?.(part)}
                    className={`w-full rounded-[8px] border border-border bg-card p-2.5 text-left transition-colors hover:border-[color:var(--lab-accent)] ${FOCUS}`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px]"
                        style={{ backgroundColor: tint(colorOf(part.kind), 12), color: colorOf(part.kind) }}
                      >
                        <KindGlyph kind={part.kind} size={15} />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-foreground">
                        {nameOf(part.kind)}
                      </span>
                      <span className={`shrink-0 rounded-[4px] px-1.5 py-0.5 text-[10.5px] font-semibold ${badgeCls}`}>
                        {tag}
                      </span>
                    </div>
                    {part.explains.length > 0 ? (
                      <div className="mt-1.5 pl-9 text-[11px] leading-snug text-muted-foreground">
                        Helps explain: {part.explains.map(text).join("; ")}
                      </div>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {compare.missingLinks.length > 0 ? (
        <div className="space-y-1.5">
          <div className="text-[11.5px] font-semibold text-foreground">Missing connections</div>
          <ul className="space-y-1.5">
            {compare.missingLinks.map((lnk) => (
              <li
                key={`${lnk.from}-${lnk.to}`}
                className="rounded-[8px] border border-border bg-card px-2.5 py-2 text-[12px]"
              >
                <div className="flex items-center gap-1.5 font-medium text-foreground">
                  <UiIcon name="link" size={13} className="text-[color:var(--lab-accent)]" />
                  <span>
                    Link <strong className="font-semibold">{nameOf(lnk.from)}</strong> to{" "}
                    <strong className="font-semibold">{nameOf(lnk.to)}</strong>
                  </span>
                </div>
                {lnk.explains.length > 0 ? (
                  <div className="mt-1 pl-5 text-[11px] text-muted-foreground">
                    Helps explain: {lnk.explains.map(text).join("; ")}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {compare.lines.length > 0 ? (
        <details className="rounded-[8px] border border-border bg-card px-2.5 py-2 text-[12px]">
          <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">
            Plain-text summary ({compare.lines.length})
          </summary>
          <ul className="mt-2 space-y-1.5 border-t border-border/70 pt-2">
            {compare.lines.map((l) => (
              <li key={l.text} className="text-[11.5px] leading-snug text-foreground">
                {text(l.text)}
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {matchedParts.length > 0 ? (
        <div className="rounded-[8px] border border-[color:var(--lab-ok)]/30 bg-[color:var(--lab-ok-fill)]/50 px-2.5 py-2 text-[11.5px] text-[color:var(--lab-ok-ink)]">
          <div className="flex items-center gap-1.5 font-semibold">
            <UiIcon name="checkCircle" size={14} />
            <span>
              Matching components: {matchedParts.map((m) => nameOf(m.kind)).join(", ")}
            </span>
          </div>
        </div>
      ) : null}
    </section>
  );
}

/** Flat confirmation strip shown below the header before overwriting user work or opening spoilers. */
export function ConfirmBar({
  message,
  yes,
  no,
  onYes,
  onNo,
}: {
  message: string;
  yes: string;
  no: string;
  onYes: () => void;
  onNo: () => void;
}) {
  return (
    <div
      role="alertdialog"
      aria-label={message}
      className="flex flex-wrap items-center justify-between gap-2 border-b border-[color:var(--lab-warm)]/40 bg-[color:var(--lab-warm-fill)]/45 px-4 py-2 text-[12.5px]"
      data-testid="confirm-bar"
    >
      <span className="font-medium text-foreground">{message}</span>
      <span className="flex gap-2">
        <button
          type="button"
          onClick={onNo}
          className={`rounded-[6px] border border-border bg-card px-3 py-1 text-[12px] font-medium text-foreground hover:bg-muted ${FOCUS}`}
        >
          {no}
        </button>
        <button
          type="button"
          onClick={onYes}
          className={`rounded-[6px] bg-[color:var(--lab-accent)] px-3 py-1 text-[12px] font-semibold text-[color:var(--lab-on-accent)] hover:opacity-95 ${FOCUS}`}
        >
          {yes}
        </button>
      </span>
    </div>
  );
}
