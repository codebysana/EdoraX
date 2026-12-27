"use client";

// Inspector container and controls for configuring or understanding a selected
// component. Styled natively in Edorax's flat Paper + Cobalt tokens, using Animate UI
// Highlight (`spring.selection`) for segmented choices and Iconify filled icons.

import { useEffect, useRef } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Glyph, UiIcon, type LabBrandIconKey } from "./Glyph";
import { tint, type LabRole, type LoadState } from "./bench";

export const CASSETTE_FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--lab-accent)]";

/** CSS position variables kept for backward-compatible floating anchor props. */
export function anchorStyle(left: string, top: string): CSSProperties {
  return { "--cx": left, "--cy": top } as CSSProperties;
}

export function Cassette({
  id = "lab-settings-drawer",
  label,
  role,
  brand,
  color,
  title,
  subtitle,
  badge,
  anchor,
  floating = true,
  docked = false,
  onClose,
  children,
}: {
  id?: string;
  /** Accessible name of the inspector. */
  label: string;
  role: LabRole;
  brand?: LabBrandIconKey;
  color: string;
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  anchor?: CSSProperties;
  /** False renders inline (gallery specimen or embedded panel). */
  floating?: boolean;
  /** True fills the docked right-hand inspector column or mobile sheet cleanly without floating coordinates. */
  docked?: boolean;
  onClose?: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (floating && !docked) ref.current?.focus();
  }, [id, title, floating, docked]);

  const place = docked
    ? "relative w-full"
    : floating
      ? "absolute inset-x-0 bottom-0 z-[25] max-h-[60%] overflow-y-auto rounded-t-[12px] border-t bg-card p-3.5 shadow-[0_-8px_24px_-12px_rgba(10,15,44,0.25)] @xl:bottom-auto @xl:left-[var(--cx,auto)] @xl:right-[var(--cx-r,12px)] @xl:top-[var(--cy,8px)] @xl:inset-x-auto @xl:max-h-[calc(100%-var(--cy,8px)-8px)] @xl:w-[296px] @xl:rounded-[10px] @xl:border"
      : "relative w-[296px] rounded-[10px] border bg-card p-3.5";

  return (
    <div
      ref={ref}
      tabIndex={docked ? undefined : -1}
      role={docked ? "region" : "dialog"}
      aria-modal={docked ? undefined : "false"}
      aria-label={label}
      id={id}
      data-testid="settings-drawer"
      style={docked ? undefined : anchor}
      onKeyDown={(e) => {
        if (e.key === "Escape" && onClose) {
          e.stopPropagation();
          onClose();
        }
      }}
      className={`border-border text-foreground outline-none ${place}`}
    >
      {floating && !docked ? (
        <div className="mx-auto mb-2 h-1 w-9 rounded-full bg-border @xl:hidden" aria-hidden />
      ) : null}

      <div className="mb-3 flex items-start gap-2.5 border-b border-border/80 pb-2.5">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] border ${
            brand
              ? "border-border bg-white dark:bg-[#172046]"
              : "border-transparent"
          }`}
          style={brand ? undefined : { backgroundColor: tint(color, 12), color }}
        >
          <Glyph role={role} size={brand ? 22 : 20} brand={brand} />
        </span>
        <div className="min-w-0 flex-1">
          <div title={title} className="line-clamp-2 text-[14px] font-semibold leading-snug text-foreground">
            {title}
          </div>
          {subtitle ? (
            <div className="mt-0.5 truncate text-[11px] font-medium text-muted-foreground">{subtitle}</div>
          ) : null}
        </div>
        {badge}
        {onClose && !docked ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`lab-touch-target flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground ${CASSETTE_FOCUS}`}
          >
            <UiIcon name="close" size={14} />
          </button>
        ) : null}
      </div>
      {children}
    </div>
  );
}

/** Crisp 3-cell capacity / utilisation / cost readout bar. */
export function CassetteReadout({
  items,
  tone = "ok",
}: {
  items: { label: string; value: string; tone?: "last" | "plain" }[];
  tone?: LoadState["key"];
}) {
  const color =
    tone === "ok"
      ? "text-[color:var(--lab-ok-ink)]"
      : tone === "warm"
        ? "text-[color:var(--lab-warm-ink)]"
        : tone === "hot"
          ? "text-[color:var(--lab-hot-ink)]"
          : "text-[color:var(--lab-down-ink)]";
  return (
    <div
      className="mb-3 grid gap-px overflow-hidden rounded-[8px] border border-border bg-border text-[12px]"
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((it) => (
        <div key={it.label} className="bg-muted/50 px-2.5 py-2">
          <div className="text-[10.5px] font-medium text-muted-foreground">{it.label}</div>
          <div className={`lab-mono mt-0.5 truncate text-[12.5px] font-bold ${it.tone === "last" ? color : "text-foreground"}`}>
            {it.value}
          </div>
        </div>
      ))}
    </div>
  );
}

export function CassetteSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-3 border-t border-border/70 pt-3 first:mt-0 first:border-t-0 first:pt-0">
      <div className="mb-2 text-[12px] font-semibold text-foreground">{title}</div>
      {children}
    </div>
  );
}

/** Segmented selector with Animate UI Highlight glide (`spring.selection`). */
export function SegmentedGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: string; label: string; title?: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div
      className="flex w-full gap-0.5 rounded-[7px] border border-border bg-muted/65 p-0.5"
      role="group"
      aria-label={label}
    >
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            title={o.title}
            aria-pressed={active}
            onClick={() => onChange(o.id)}
            className={`flex-1 rounded-[5px] px-2 py-1 text-[11.5px] font-semibold transition-colors duration-75 ${CASSETTE_FOCUS} ${
              active
                ? "bg-card text-[color:var(--lab-accent)] shadow-xs ring-1 ring-border"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Stepper({
  label,
  value,
  min = 0,
  max = 1_000_000,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, v)));
  const btn = `lab-touch-target flex h-8 w-8 items-center justify-center rounded-[6px] border border-border bg-card text-foreground transition-colors hover:border-[color:var(--lab-accent)] hover:text-[color:var(--lab-accent)] disabled:opacity-40 ${CASSETTE_FOCUS}`;
  return (
    <span className="flex items-center gap-1.5">
      <button type="button" aria-label={`Fewer ${label}`} className={btn} disabled={value <= min} onClick={() => set(value - step)}>
        <UiIcon name="minus" size={13} />
      </button>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        aria-label={label}
        onChange={(e) => set(Number(e.target.value))}
        className={`lab-mono h-8 w-14 rounded-[6px] border border-border bg-background text-center text-[12.5px] font-semibold text-foreground ${CASSETTE_FOCUS}`}
      />
      <button type="button" aria-label={`More ${label}`} className={btn} disabled={value >= max} onClick={() => set(value + step)}>
        <UiIcon name="plus" size={13} />
      </button>
    </span>
  );
}

export function CassetteSwitch({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-6 w-10 shrink-0 rounded-full border transition-colors ${CASSETTE_FOCUS} ${
        on
          ? "border-[color:var(--lab-accent)] bg-[color:var(--lab-accent)]"
          : "border-border bg-muted"
      }`}
    >
      <span
        className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-all ${
          on ? "left-[20px]" : "left-0.5"
        }`}
      />
    </button>
  );
}

export function CassetteSlider({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={value}
        list="lab-detents"
        aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[color:var(--lab-accent)]"
      />
      <datalist id="lab-detents">
        {[0, 0.25, 0.5, 0.75, 1].map((d) => (
          <option key={d} value={d} />
        ))}
      </datalist>
    </>
  );
}
