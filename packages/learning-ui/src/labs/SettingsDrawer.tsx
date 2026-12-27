"use client";

// Component inspector / configuration panel rendered either inside the docked
// right workspace column, mobile bottom sheet, or specimen sheet. Native to
// Edorax's flat Paper + Cobalt system with filled Iconify icons.

import type { ComponentProps, CSSProperties } from "react";
import {
  CASSETTE_FOCUS,
  Cassette as SharedCassette,
  CassetteReadout,
  CassetteSection,
  CassetteSlider,
  CassetteSwitch,
  KIND_BRAND_ICON,
  SegmentedGroup,
  Stepper,
  UiIcon,
  anchorStyle,
  loadPercent,
  loadState,
} from "../lab-ui";
import type { ComponentKind, PropertyDef, PropertyGroup } from "./catalog";
import { COMPONENT_CATALOG, roleOf, sizesFor } from "./catalog";
import type { NodeConfig } from "./hld-board-model";
import type { TierLoad } from "./tiered-architecture";
import { colorOf } from "./board-style";
import { AWS_PARTS, AWS_PROPS, sizeLabel } from "./aws-names";
import { useNames } from "./names-context";

export { anchorStyle };

const GROUP_ORDER: PropertyGroup[] = ["Capacity", "Scaling", "Resilience", "Behaviour"];
const GROUP_LABEL: Record<PropertyGroup, string> = {
  Capacity: "Size & count",
  Scaling: "Autoscaling",
  Resilience: "Resilience",
  Behaviour: "Behaviour",
};
const FAMILY_NAME: Record<string, string> = { general: "Balanced", compute: "CPU", memory: "Memory" };
const FAMILY_TITLE: Record<string, string> = {
  general: "A balance of CPU and memory",
  compute: "More CPU for its memory",
  memory: "More memory for its CPU",
};
const SCALING_FIELDS = new Set(["minCount", "maxCount", "targetUtil"]);

/** Plain words for what a cache did with the reads it was asked. */
export function cacheSentence(s: { hitRate: number; reads: number; hits: number; misses: number }): string {
  const n = (v: number) => Math.round(v).toLocaleString();
  return `Asked ${n(s.reads)}/s. Answered itself ${n(s.hits)}/s (${Math.round(s.hitRate * 100)}% hits). Went on to the database ${n(s.misses)}/s. A cache hit means the database is never asked.`;
}

/** Shared inspector frame coloured and glyphed from a component kind + naming mode. */
export function Cassette({
  kind,
  ...rest
}: Omit<ComponentProps<typeof SharedCassette>, "role" | "color" | "brand"> & { kind: ComponentKind }) {
  const { mode } = useNames();
  const brand = mode === "aws" || kind.startsWith("aws-") ? KIND_BRAND_ICON[kind] : undefined;
  return <SharedCassette role={roleOf(kind)} brand={brand} color={colorOf(kind)} {...rest} />;
}

/** Configurable component property rendered with native Paper controls + Animate UI segmented glide. */
function PropertyField({
  kind,
  p,
  value,
  onChange,
}: {
  kind: ComponentKind;
  p: PropertyDef;
  value: number | string | undefined;
  onChange: (key: string, v: number | string) => void;
}) {
  const { mode } = useNames();
  const v = value ?? p.default;
  const aws = AWS_PROPS[kind]?.[p.id];
  const label = aws && mode === "aws" ? aws.label : p.label;
  const help = aws && mode === "aws" ? aws.meaning : p.help;
  const row = "mb-3 last:mb-0";
  const head = (
    <div className="mb-1.5 flex items-center justify-between text-[12px] font-medium text-foreground" title={help}>
      {label}
    </div>
  );
  const note =
    help && mode === "aws" ? (
      <div className="mt-1 text-[11px] leading-snug text-muted-foreground">{help}</div>
    ) : null;

  if (p.type === "size") {
    const tiers = sizesFor(p.sizeSet ?? "generic");
    const current = tiers.find((t) => t.id === String(v)) ?? tiers[0]!;
    const families = [...new Set(tiers.map((t) => t.family))];
    const inFamily = tiers.filter((t) => t.family === current.family);
    const info = sizeLabel(kind, current.id, mode);
    const short = (id: string) => id.replace(/^(compute|memory|general)-/, "");
    return (
      <div className={row}>
        {head}
        {families.length > 1 ? (
          <div className="mb-1.5">
            <SegmentedGroup
              label="Family"
              options={families.map((f) => ({ id: f, label: FAMILY_NAME[f] ?? f, title: FAMILY_TITLE[f] }))}
              value={current.family}
              onChange={(f) =>
                onChange(
                  p.id,
                  (tiers.find((t) => t.family === f && t.vcpu === current.vcpu) ?? tiers.find((t) => t.family === f)!).id,
                )
              }
            />
          </div>
        ) : null}
        <SegmentedGroup
          label="Size"
          options={inFamily.map((t) => ({
            id: t.id,
            label:
              short(t.id) === "small"
                ? "S"
                : short(t.id) === "medium"
                  ? "M"
                  : short(t.id) === "large"
                    ? "L"
                    : short(t.id) === "xlarge"
                      ? "XL"
                      : t.id,
            title: `${t.vcpu} CPU cores, ${t.memoryGb} GB memory, $${t.pricePerHour}/h (illustrative)`,
          }))}
          value={current.id}
          onChange={(id) => onChange(p.id, id)}
        />
        <div className="lab-mono mt-1.5 text-[11.5px] font-bold text-foreground" data-testid="size-label">
          {info.label}
        </div>
        <div className="text-[11px] leading-snug text-muted-foreground">
          {info.detail || `${current.vcpu} CPU cores, ${current.memoryGb} GB memory. ${current.capacityRule}`}
        </div>
      </div>
    );
  }
  if (p.type === "enum") {
    return (
      <div className={row}>
        {head}
        <SegmentedGroup
          label={label}
          options={(p.options ?? []).map((o) => ({ id: o, label: o }))}
          value={String(v)}
          onChange={(o) => onChange(p.id, o)}
        />
        {note}
      </div>
    );
  }
  if (p.type === "toggle") {
    return (
      <div className={row}>
        <div className="flex items-center justify-between gap-2 text-[12px] font-medium text-foreground" title={help}>
          <span>{label}</span>
          <CassetteSwitch label={label} on={Number(v) > 0} onChange={(on) => onChange(p.id, on ? 1 : 0)} />
        </div>
        {note}
      </div>
    );
  }
  if (p.type === "ratio") {
    return (
      <div className={row}>
        <div className="mb-1 flex items-center justify-between text-[12px] font-medium text-foreground" title={help}>
          <span>{label}</span>
          <span className="lab-mono font-bold text-[color:var(--lab-accent)]">{Math.round(Number(v) * 100)}%</span>
        </div>
        <CassetteSlider label={label} value={Number(v)} onChange={(n) => onChange(p.id, n)} />
        {note}
      </div>
    );
  }
  return (
    <div className={row}>
      <div className="flex items-center justify-between gap-2 text-[12px] font-medium text-foreground" title={help}>
        <span className="min-w-0 flex-1 leading-snug">{label}</span>
        <Stepper label={label} value={Number(v)} min={p.min} max={p.max} step={p.step} onChange={(n) => onChange(p.id, n)} />
      </div>
      {note}
    </div>
  );
}

export function SettingsDrawer({
  id,
  kind,
  cfg,
  tier,
  anchor,
  floating,
  docked,
  armed = false,
  onChange,
  onToggleDown,
  onRemove,
  onClose,
}: {
  id: string;
  kind: ComponentKind;
  cfg: NodeConfig;
  tier?: TierLoad;
  anchor?: CSSProperties;
  floating?: boolean;
  docked?: boolean;
  armed?: boolean;
  onChange: (key: string, value: number | string) => void;
  onToggleDown: () => void;
  onRemove: () => void;
  onClose?: () => void;
}) {
  const def = COMPONENT_CATALOG[kind];
  const { mode, nameOf } = useNames();
  const part = mode === "aws" ? AWS_PARTS[kind] : undefined;
  const busy = tier && !tier.managed ? loadState(tier.utilisation) : null;

  return (
    <Cassette
      id={id}
      kind={kind}
      label={`Settings for ${nameOf(kind)}`}
      title={nameOf(kind)}
      subtitle={mode === "aws" ? def.label : def.vendor}
      anchor={anchor}
      floating={floating}
      docked={docked}
      onClose={onClose}
    >
      {part ? (
        <p className="mb-2.5 text-[12px] leading-snug text-muted-foreground" data-testid="aws-meaning">
          {part.meaning}
        </p>
      ) : null}

      {armed && !cfg.down ? (
        <div
          className="mb-2.5 flex items-center gap-2 rounded-[6px] border border-dashed border-[color:var(--lab-down)] bg-[color:var(--lab-down-fill)] px-2.5 py-1.5 text-[11.5px] font-semibold text-[color:var(--lab-down-ink)]"
          data-testid="armed-note"
        >
          <UiIcon name="fault" size={14} />
          <span>Armed: breaks when you press Run tests.</span>
        </div>
      ) : null}

      {cfg.down ? (
        <div className="mb-2.5 flex items-center gap-2 rounded-[6px] border border-[color:var(--lab-down)]/40 bg-[color:var(--lab-down-fill)] px-2.5 py-1.5 text-[11.5px] font-semibold text-[color:var(--lab-down-ink)]">
          <UiIcon name="failCircle" size={14} />
          <span>Down. Requests through it fail.</span>
        </div>
      ) : tier && tier.reachable ? (
        <>
          <CassetteReadout
            tone={busy?.key ?? "ok"}
            items={[
              { label: "Can serve", value: tier.managed ? "Scales itself" : `${Math.round(tier.capacity).toLocaleString()}/s`, tone: "plain" },
              { label: "How busy", value: tier.managed ? "n/a" : `${loadPercent(tier.utilisation)}%`, tone: "last" },
              { label: "Cost", value: `$${tier.cost.toFixed(2)}/h`, tone: "plain" },
            ]}
          />
          {busy?.hint ? (
            <p className="mb-2.5 text-[11.5px] leading-snug text-muted-foreground" data-testid="load-hint">
              {busy.hint}
            </p>
          ) : null}
        </>
      ) : (
        <div className="mb-2.5 flex items-center gap-2 rounded-[6px] border border-border bg-muted/50 px-2.5 py-1.5 text-[11.5px] text-muted-foreground">
          <UiIcon name="link" size={13} />
          <span>Not linked into the request path yet.</span>
        </div>
      )}

      {tier?.cacheStats && !cfg.down ? (
        <div
          className="mb-2.5 rounded-[8px] border border-border bg-muted/40 px-2.5 py-2 text-[11.5px] leading-snug text-foreground"
          data-testid="cache-stats"
        >
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">Asked of it</span>
            <b className="lab-mono">{Math.round(tier.cacheStats.reads).toLocaleString()}/s</b>
          </div>
          <div className="mt-0.5 flex justify-between gap-3 text-[color:var(--lab-ok-ink)]">
            <span>Found here (hit)</span>
            <b className="lab-mono">{Math.round(tier.cacheStats.hits).toLocaleString()}/s</b>
          </div>
          <div className="mt-0.5 flex justify-between gap-3 text-[color:var(--lab-warm-ink)]">
            <span>Passed on (miss)</span>
            <b className="lab-mono">{Math.round(tier.cacheStats.misses).toLocaleString()}/s</b>
          </div>
          <div className="mt-1 border-t border-border/70 pt-1 text-[11px] text-muted-foreground">
            A cache hit means the database is never asked.
          </div>
        </div>
      ) : null}

      {GROUP_ORDER.map((group) => {
        const fields = def.properties.filter(
          (p) => (p.group ?? "Capacity") === group && (!SCALING_FIELDS.has(p.id) || Number(cfg.autoscale ?? 0) > 0),
        );
        if (fields.length === 0) return null;
        return (
          <CassetteSection key={group} title={GROUP_LABEL[group]}>
            {fields.map((p) => (
              <PropertyField key={p.id} kind={kind} p={p} value={cfg[p.id]} onChange={onChange} />
            ))}
          </CassetteSection>
        );
      })}

      {part ? (
        <div
          className="mt-3 flex items-start gap-2 rounded-[6px] border border-border bg-muted/45 px-2.5 py-2 text-[11.5px] leading-snug text-muted-foreground"
          data-testid="aws-remember"
        >
          <UiIcon name="solution" size={14} className="mt-0.5 text-[color:var(--lab-accent)]" />
          <span>
            <strong className="font-semibold text-foreground">Remember: </strong>
            {part.remember}
          </span>
        </div>
      ) : null}

      <div className="mt-3 flex gap-2 border-t border-border/70 pt-3">
        <button
          type="button"
          onClick={onToggleDown}
          aria-pressed={Boolean(cfg.down) || armed}
          data-testid="break-button"
          title={
            cfg.down
              ? "Bring this part back up"
              : armed
                ? "Keep this part working on the next run"
                : "Arm this part to break on the next run. Nothing happens until you press Run tests."
          }
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-[6px] border px-2.5 py-1.5 text-[12px] font-semibold transition-colors ${CASSETTE_FOCUS} ${
            cfg.down
              ? "border-[color:var(--lab-ok)] bg-[color:var(--lab-ok-fill)] text-[color:var(--lab-ok-ink)]"
              : armed
                ? "border-dashed border-[color:var(--lab-down)] bg-[color:var(--lab-down-fill)] text-[color:var(--lab-down-ink)]"
                : "border-border bg-card text-[color:var(--lab-down-ink)] hover:border-[color:var(--lab-down)] hover:bg-[color:var(--lab-down-fill)]/50"
          }`}
        >
          <UiIcon name="power" size={13} />
          <span>{cfg.down ? "Restore" : armed ? "Disarm" : "Break it"}</span>
        </button>
        {kind !== "client" ? (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${nameOf(kind)}`}
            className={`lab-touch-target inline-flex h-[34px] items-center justify-center gap-1.5 rounded-[6px] border border-border bg-card px-3 text-[12px] font-semibold text-muted-foreground transition-colors hover:border-[color:var(--lab-down)] hover:text-[color:var(--lab-down-ink)] ${CASSETTE_FOCUS}`}
          >
            <UiIcon name="trash" size={14} />
            <span>Remove</span>
          </button>
        ) : null}
      </div>
    </Cassette>
  );
}
