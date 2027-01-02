"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";
import { motion } from "motion/react";
import { useMotionTokens } from "@animate-ui/react/utils/motion";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { CompanyOrgDashboardView } from "@/shared/api/org-company-dashboard";

type LoadState = {
  orgId: string;
  data: CompanyOrgDashboardView | null;
  error: string | null;
};

export function useCompanyDashboard(organizationId: string, fallbackError: string) {
  const [state, setState] = useState<LoadState | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<CompanyOrgDashboardView>(
      `/api/v1/organizations/${encodeURIComponent(organizationId)}/company-dashboard`,
    )
      .then((view) => {
        if (active) setState({ orgId: organizationId, data: view, error: null });
      })
      .catch((err) => {
        if (active) {
          setState({
            orgId: organizationId,
            data: null,
            error: err instanceof Error ? err.message : fallbackError,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [organizationId, fallbackError]);

  const loading = state === null || state.orgId !== organizationId;
  return {
    loading,
    data: loading ? null : state.data,
    error: loading ? null : state.error,
  };
}

export function formatHours(hours: number): string {
  return Number.isInteger(hours) ? `${hours}h` : `${hours.toFixed(1)}h`;
}

export function formatShortDueDate(iso: string | null): string {
  if (!iso) return "No due date";
  return `Due ${new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
}

export function formatLastActive(iso: string | null): string {
  if (!iso) return "Not active yet";
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function StatusSwatch({
  tone,
  className,
}: {
  tone: "ok" | "danger" | "cobalt" | "neutral";
  className?: string;
}) {
  const color =
    tone === "ok"
      ? "bg-ok"
      : tone === "danger"
        ? "bg-destructive"
        : tone === "cobalt"
          ? "bg-primary"
          : "bg-muted-foreground/50";
  return <span aria-hidden className={cn("inline-block size-2 shrink-0 rounded-[2px]", color, className)} />;
}

/**
 * Plausible-inspired inline proportional fill bar rendered behind a crisp table/list row.
 * Flat surface wash (no gradients/glows) scaled proportionally to percentage (0-100).
 */
export function ProportionalFillRow({
  percent,
  tone = "cobalt",
  className,
  children,
}: {
  percent: number;
  tone?: "cobalt" | "ok" | "danger" | "warm";
  className?: string;
  children: ReactNode;
}) {
  const { spring } = useMotionTokens();
  const clamped = Math.max(0, Math.min(100, percent));
  const fillClass =
    tone === "ok"
      ? "bg-ok-soft dark:bg-ok/20"
      : tone === "danger"
        ? "bg-destructive/12 dark:bg-destructive/20"
        : tone === "warm"
          ? "bg-brand-yellow/18 dark:bg-brand-yellow/14"
          : "bg-secondary/85 dark:bg-primary/20";

  return (
    <div className={cn("relative overflow-hidden rounded-md", className)}>
      <motion.div
        aria-hidden
        initial={false}
        animate={{ scaleX: clamped / 100 }}
        transition={spring.progress}
        style={{ transformOrigin: "left center" }}
        className={cn("pointer-events-none absolute inset-y-0 left-0 w-full rounded-md", fillClass)}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

export function UnderlineTabBar<T extends string>({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: T;
  onChange: (next: T) => void;
  options: Array<{ value: T; label: string; count?: number }>;
}) {
  const { spring } = useMotionTokens();

  return (
    <div role="tablist" aria-label={label} className="flex items-center gap-5 border-b border-border">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              "relative -mb-px inline-flex items-center gap-1.5 pb-2.5 text-xs font-semibold tracking-wide transition-colors outline-none focus-visible:text-primary focus-visible:ring-2 focus-visible:ring-ring",
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <span>{opt.label}</span>
            {typeof opt.count === "number" ? (
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 text-[11px] font-medium tabular-nums leading-none",
                  active ? "bg-secondary text-primary" : "bg-muted/70 text-muted-foreground",
                )}
              >
                {opt.count}
              </span>
            ) : null}
            {active ? (
              <motion.span
                layoutId={`underline-tab-${id}`}
                transition={spring.selection}
                className="absolute inset-x-0 bottom-0 h-0.5 bg-primary"
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/** Accessible flat toggle switch using Animate UI spring.thumb, zero gradients/glows. */
export function SettingsSwitch({
  checked,
  disabled,
  onCheckedChange,
  ariaLabel,
  id,
}: {
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
  ariaLabel: string;
  id?: string;
}) {
  const { spring } = useMotionTokens();
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        checked
          ? "border-primary bg-primary"
          : "border-input bg-muted",
        disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
      )}
    >
      <motion.span
        layout
        transition={spring.thumb}
        className={cn(
          "block size-3.5 rounded-full bg-white",
          checked ? "translate-x-[17px]" : "translate-x-[2px]",
        )}
      />
    </button>
  );
}

/** Flat, vertically centered dropdown built on Base UI Menu (no OS select alignment quirks). */
export function FilterDropdown<T extends string = string>({
  options,
  value,
  onChange,
  placeholder = "Select...",
  ariaLabel,
  className,
  align = "start",
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
  placeholder?: string;
  ariaLabel: string;
  className?: string;
  align?: "start" | "end" | "center";
}) {
  const selected = options.find((opt) => opt.value === value) ?? null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={ariaLabel}
        className={cn(
          "inline-flex h-9 max-w-[220px] shrink-0 items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted/50 outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30",
          className,
        )}
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={align}
        className="w-auto min-w-44 max-w-xs border border-border bg-card p-1 ring-0"
      >
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <DropdownMenuItem
              key={opt.value || "__empty__"}
              onClick={() => onChange(opt.value)}
              className={cn(
                "flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs",
                active ? "bg-secondary/70 font-medium text-primary" : "text-foreground",
              )}
            >
              <span className="truncate">{opt.label}</span>
              {active ? <Check className="size-3.5 shrink-0 text-primary" aria-hidden /> : null}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Flat, vertically centered course filter dropdown built on Base UI Menu (no OS select alignment quirks). */
export function CourseFilterDropdown({
  courses,
  value,
  onChange,
  ariaLabel = "Filter by course",
  allLabel = "All courses",
  className,
}: {
  courses: Array<{ id: string; title: string }>;
  value: string;
  onChange: (courseId: string) => void;
  ariaLabel?: string;
  allLabel?: string;
  className?: string;
}) {
  return (
    <FilterDropdown
      ariaLabel={ariaLabel}
      value={value}
      onChange={onChange}
      placeholder={allLabel}
      className={className}
      options={[{ value: "", label: allLabel }, ...courses.map((c) => ({ value: c.id, label: c.title }))]}
    />
  );
}

