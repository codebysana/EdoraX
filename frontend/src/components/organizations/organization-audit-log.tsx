"use client";

import { useEffect, useMemo, useState } from "react";
import { ClipboardList, RefreshCw, Search, X } from "lucide-react";
import { ReducedMotionConfig } from "@animate-ui/react/utils/motion";
import { LocalDate } from "@/components/classes/local-date";
import { apiFetch } from "@/lib/api-client";
import { organizationErrorText } from "@/lib/organizations";
import { cn } from "@/lib/utils";
import type { OrganizationDetail } from "@/shared/api/organizations";
import { FilterDropdown, StatusSwatch } from "./company-dashboard-primitives";

type EventRow = {
  id: string;
  actorId: string | null;
  action: string;
  summary: string;
  createdAt: string;
};

function formatActionLabel(action: string): string {
  return action
    .replace(/[._-]+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/^\w/, (ch) => ch.toUpperCase());
}

function actionTone(action: string): "ok" | "cobalt" | "danger" | "neutral" {
  const lower = action.toLowerCase();
  if (lower.includes("delete") || lower.includes("remove") || lower.includes("revoke") || lower.includes("reject")) {
    return "danger";
  }
  if (lower.includes("approve") || lower.includes("create") || lower.includes("paid") || lower.includes("complete")) {
    return "ok";
  }
  if (lower.includes("role") || lower.includes("seat") || lower.includes("policy") || lower.includes("sso")) {
    return "cobalt";
  }
  return "neutral";
}

export function OrganizationAuditLog({ detail }: { detail: OrganizationDetail }) {
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  const requestKey = `${detail.id}:${reloadTick}`;
  const [state, setState] = useState<{
    key: string | null;
    rows: EventRow[];
    error: string | null;
    fetchedAt: number;
  }>({ key: null, rows: [], error: null, fetchedAt: 0 });

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    apiFetch<EventRow[]>(`/api/v1/organizations/${encodeURIComponent(detail.id)}/audit-log`, {
      signal: controller.signal,
    })
      .then((rows) => {
        if (active) setState({ key: requestKey, rows, error: null, fetchedAt: Date.now() });
      })
      .catch((err) => {
        if (!active || (err instanceof Error && err.name === "AbortError")) return;
        setState((prev) => ({ ...prev, key: requestKey, error: organizationErrorText(err) }));
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [detail.id, requestKey]);

  const loading = state.key !== requestKey;
  const loaded = state.key !== null;
  const { rows, error, fetchedAt } = state;

  const uniqueActions = useMemo(() => {
    const set = new Set(rows.map((r) => r.action));
    return Array.from(set).sort();
  }, [rows]);

  const last7DaysCount = useMemo(() => {
    if (!fetchedAt) return 0;
    const cutoff = fetchedAt - 7 * 24 * 60 * 60 * 1000;
    return rows.filter((row) => new Date(row.createdAt).getTime() >= cutoff).length;
  }, [rows, fetchedAt]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (actionFilter && row.action !== actionFilter) return false;
      if (!q) return true;
      return (
        row.summary.toLowerCase().includes(q) ||
        row.action.toLowerCase().includes(q) ||
        formatActionLabel(row.action).toLowerCase().includes(q)
      );
    });
  }, [rows, search, actionFilter]);

  const hasFilters = Boolean(search.trim() || actionFilter);
  const latestEvent = rows[0] ?? null;

  return (
    <ReducedMotionConfig>
      <section aria-label="Audit log" className="space-y-6">
        {/* Compact utility header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">Audit log</h2>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground tabular-nums">
              <StatusSwatch tone={!loaded ? "neutral" : rows.length > 0 ? "ok" : "neutral"} />
              {!loaded
                ? "Loading events"
                : `${rows.length} recorded ${rows.length === 1 ? "event" : "events"}`}
            </span>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => setReloadTick((tick) => tick + 1)}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted/60 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className={cn("size-3.5 text-muted-foreground", loading && "animate-spin")} aria-hidden />
            <span>Refresh</span>
          </button>
        </div>

        {/* 4-column hairline summary strip */}
        <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-4">
          <div className="border-b border-r border-border px-5 py-4 lg:border-b-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <StatusSwatch tone={rows.length > 0 ? "cobalt" : "neutral"} className="size-1.5" /> Recorded events
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {loaded ? rows.length : "—"}
            </p>
          </div>
          <div className="border-b border-border px-5 py-4 lg:border-b-0 lg:border-r">
            <span className="text-xs font-medium text-muted-foreground">Last 7 days</span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {loaded ? last7DaysCount : "—"}
            </p>
          </div>
          <div className="border-r border-border px-5 py-4">
            <span className="text-xs font-medium text-muted-foreground">Event types</span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {loaded ? uniqueActions.length : "—"}
            </p>
          </div>
          <div className="px-5 py-4">
            <span className="text-xs font-medium text-muted-foreground">Latest event</span>
            <p className="mt-2 truncate text-sm font-semibold tabular-nums text-foreground">
              {!loaded ? "—" : latestEvent ? <LocalDate iso={latestEvent.createdAt} /> : "None yet"}
            </p>
          </div>
        </div>

        {error ? (
          <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        ) : null}

        {/* Unified event stream card */}
        <section aria-label="Organization activity log" className="rounded-xl border border-border bg-card p-5">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Activity trail</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Role updates, seat assignments, coupon activity, approvals, and completed spend.
            </p>
          </div>

          {rows.length > 0 ? (
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <input
                  type="text"
                  role="searchbox"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search audit events..."
                  aria-label="Search audit events"
                  className="h-9 w-full rounded-md border border-input bg-background pr-8 pl-8 text-xs text-foreground placeholder:text-muted-foreground outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30"
                />
                {search ? (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                ) : null}
              </div>

              {uniqueActions.length > 1 ? (
                <FilterDropdown
                  ariaLabel="Filter by event type"
                  value={actionFilter}
                  onChange={setActionFilter}
                  placeholder="All event types"
                  options={[
                    { value: "", label: "All event types" },
                    ...uniqueActions.map((action) => ({
                      value: action,
                      label: formatActionLabel(action),
                    })),
                  ]}
                />
              ) : null}

              {hasFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setActionFilter("");
                  }}
                  className="inline-flex h-9 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
                >
                  <X className="size-3" aria-hidden />
                  <span>Reset</span>
                </button>
              ) : null}
            </div>
          ) : null}

          {loading && !loaded ? (
            <div className="mt-4 space-y-2.5" aria-busy="true">
              <div className="h-12 rounded-lg bg-muted/50" />
              <div className="h-12 rounded-lg bg-muted/50" />
              <div className="h-12 rounded-lg bg-muted/50" />
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="mt-4 flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-10 text-center">
              <ClipboardList className="size-7 text-muted-foreground/70" aria-hidden />
              <p className="mt-2.5 text-sm font-semibold text-foreground">
                {hasFilters ? "No matching audit events" : "No events recorded yet"}
              </p>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                {hasFilters
                  ? "Try clearing your search or event type filter."
                  : "Administrative changes, seat updates, and billing events are logged here automatically."}
              </p>
              {hasFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setActionFilter("");
                  }}
                  className="mt-3 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted/60"
                >
                  Clear filters
                </button>
              ) : null}
            </div>
          ) : (
            <ol className="mt-4 divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
              {filteredRows.map((row) => {
                const tone = actionTone(row.action);
                return (
                  <li
                    key={row.id}
                    className="flex flex-col gap-2 px-4 py-3 text-xs transition-colors hover:bg-muted/25 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                      <span
                        className={cn(
                          "inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium",
                          tone === "ok"
                            ? "bg-ok-soft text-ok"
                            : tone === "cobalt"
                              ? "bg-secondary text-primary"
                              : tone === "danger"
                                ? "bg-destructive/10 text-destructive"
                                : "bg-muted/70 text-muted-foreground",
                        )}
                      >
                        <StatusSwatch tone={tone} className="size-1.5" />
                        {formatActionLabel(row.action)}
                      </span>
                      <span className="min-w-0 text-foreground">{row.summary}</span>
                    </div>
                    <time className="shrink-0 tabular-nums text-muted-foreground">
                      <LocalDate iso={row.createdAt} withTime />
                    </time>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </section>
    </ReducedMotionConfig>
  );
}
