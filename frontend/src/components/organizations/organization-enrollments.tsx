"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Search, UserCheck, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ReducedMotionConfig, useMotionTokens } from "@animate-ui/react/utils/motion";
import { apiFetch } from "@/lib/api-client";
import { formatPriceCents } from "@/lib/format-price";
import { organizationErrorText } from "@/lib/organizations";
import { cn } from "@/lib/utils";
import type { OrganizationDetail } from "@/shared/api/organizations";
import {
  CourseFilterDropdown,
  FilterDropdown,
  StatusSwatch,
  UnderlineTabBar,
} from "./company-dashboard-primitives";

type Row = {
  id: string;
  learner: string;
  email: string | null;
  signedUp: boolean;
  unlinked: boolean;
  audience: "MEMBER" | "EXTERNAL";
  course: { id: string; title: string };
  lifecycle: string;
  source: string;
  progressPercent: number;
  enrolledAt: string;
  completedAt: string | null;
  amountCents: number;
  dueCents: number;
  currency: string;
};

type Result = {
  summary: { total: number; members: number; external: number; completed: number; paidCents: number };
  page: number;
  pageSize: number;
  total: number;
  rows: Row[];
};

type AudienceKey = "MEMBER" | "EXTERNAL" | "ALL";

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

const STATUS_META: Record<string, { label: string; tone: "ok" | "cobalt" | "danger" | "neutral" }> = {
  ACTIVE: { label: "Active", tone: "cobalt" },
  COMPLETED: { label: "Completed", tone: "ok" },
  PAYMENT_REQUIRED: { label: "Awaiting payment", tone: "neutral" },
  PENDING_ACCOUNT: { label: "Not signed up", tone: "neutral" },
  CANCELLED: { label: "Cancelled", tone: "danger" },
  EXPIRED: { label: "Expired", tone: "danger" },
};

const STATUS_FILTER_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "ACTIVE", label: "Active" },
  { value: "COMPLETED", label: "Completed" },
  { value: "PAYMENT_REQUIRED", label: "Awaiting payment" },
  { value: "CANCELLED", label: "Cancelled" },
];

export function OrganizationEnrollments({ detail }: { detail: OrganizationDetail }) {
  const { transition } = useMotionTokens();
  const isCompany = detail.type === "COMPANY";
  const learnerLabel = isCompany ? "Employee" : "Learner";
  const learnerPlural = isCompany ? "employees" : "learners";

  const [courseId, setCourseId] = useState("");
  const [audience, setAudience] = useState<AudienceKey>("MEMBER");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [reloadTick, setReloadTick] = useState(0);

  const requestKey = `${detail.id}:${courseId}:${audience}:${status}:${query}:${page}:${reloadTick}`;
  const [state, setState] = useState<{
    key: string | null;
    data: Result | null;
    error: string | null;
  }>({ key: null, data: null, error: null });

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page) });
    if (courseId) params.set("courseId", courseId);
    if (audience !== "ALL") params.set("audience", audience);
    if (status) params.set("status", status);
    if (query) params.set("q", query);

    apiFetch<Result>(`/api/v1/organizations/${encodeURIComponent(detail.id)}/enrollments?${params}`, {
      signal: controller.signal,
    })
      .then((result) => {
        if (active) setState({ key: requestKey, data: result, error: null });
      })
      .catch((reason) => {
        if (!active || (reason instanceof Error && reason.name === "AbortError")) return;
        setState((prev) => ({ ...prev, key: requestKey, error: organizationErrorText(reason) }));
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [detail.id, courseId, audience, status, query, page, requestKey]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data, error } = state;
  const loading = state.key !== requestKey;
  const filtering = Boolean(courseId || status || query);

  const reset = () => {
    setCourseId("");
    setStatus("");
    setSearch("");
    setQuery("");
    setPage(1);
  };

  const change = (apply: () => void) => {
    apply();
    setPage(1);
  };

  const pageCount = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const first = data && data.total ? (data.page - 1) * data.pageSize + 1 : 0;
  const last = data ? Math.min(data.page * data.pageSize, data.total) : 0;
  const completionPct =
    data && data.summary.total > 0 ? Math.round((data.summary.completed / data.summary.total) * 100) : 0;

  return (
    <ReducedMotionConfig>
      <section aria-label="Enrollments" className="space-y-6">
        {/* Compact utility header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">Enrollments</h2>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground tabular-nums">
              <StatusSwatch tone={!data ? "neutral" : data.summary.total > 0 ? "cobalt" : "neutral"} />
              {!data
                ? "Loading enrollments"
                : `${data.summary.total} total · ${completionPct}% completed`}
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

        {/* Unified 4-column hairline summary strip */}
        <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-4">
          <div className="border-b border-r border-border px-5 py-4 lg:border-b-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <StatusSwatch tone={data && data.summary.total > 0 ? "cobalt" : "neutral"} className="size-1.5" /> Total
              enrollments
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {data ? data.summary.total : "—"}
            </p>
          </div>
          <div className="border-b border-border px-5 py-4 lg:border-b-0 lg:border-r">
            <span className="text-xs font-medium text-muted-foreground">
              Internal {learnerPlural}
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {data ? data.summary.members : "—"}
            </p>
          </div>
          <div className="border-r border-border px-5 py-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <StatusSwatch tone={data && data.summary.completed > 0 ? "ok" : "neutral"} className="size-1.5" /> Completed
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {data ? data.summary.completed : "—"}
            </p>
          </div>
          <div className="px-5 py-4">
            <span className="text-xs font-medium text-muted-foreground">External sales</span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {data ? formatPriceCents(data.summary.paidCents) : "—"}
            </p>
          </div>
        </div>

        {error ? (
          <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        ) : null}

        {/* Unified enrollments workspace card */}
        <section aria-label="Course enrollments" className="rounded-xl border border-border bg-card p-5">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Course enrollments</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Track progress and completion across internal {learnerPlural} and external course buyers.
            </p>
          </div>

          <div className="mt-3">
            <UnderlineTabBar
              id="organization-enrollments-audience"
              label="Enrollment audience"
              value={audience}
              onChange={(next) => change(() => setAudience(next))}
              options={[
                { value: "MEMBER", label: "Internal", count: data?.summary.members },
                { value: "EXTERNAL", label: "External", count: data?.summary.external },
                { value: "ALL", label: "All", count: data?.summary.total },
              ]}
            />
          </div>

          {/* Aligned 36px toolbar */}
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <input
                aria-label={`Search ${learnerPlural}`}
                type="text"
                role="searchbox"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name or email..."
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

            {detail.courses.length > 0 ? (
              <CourseFilterDropdown
                courses={detail.courses}
                value={courseId}
                onChange={(next) => change(() => setCourseId(next))}
                ariaLabel="Filter by course"
              />
            ) : null}

            <FilterDropdown
              ariaLabel="Filter by status"
              value={status}
              onChange={(next) => change(() => setStatus(next))}
              options={STATUS_FILTER_OPTIONS}
              placeholder="All statuses"
            />

            {filtering ? (
              <button
                type="button"
                onClick={reset}
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
              >
                <X className="size-3" aria-hidden />
                <span>Reset</span>
              </button>
            ) : null}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {loading && !data ? (
              <motion.div
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={transition.fade}
                className="mt-4 space-y-2.5"
                aria-busy="true"
              >
                <div className="h-14 rounded-lg bg-muted/50" />
                <div className="h-14 rounded-lg bg-muted/50" />
                <div className="h-14 rounded-lg bg-muted/50" />
              </motion.div>
            ) : data && data.rows.length === 0 ? (
              <motion.div
                key={`empty-${audience}-${filtering ? "filtered" : "clean"}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={transition.fade}
                className="mt-4 flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-10 text-center"
              >
                <UserCheck className="size-7 text-muted-foreground/70" aria-hidden />
                <p className="mt-2.5 text-sm font-semibold text-foreground">
                  {filtering
                    ? "No matching enrollments"
                    : audience === "EXTERNAL"
                      ? "No external buyers yet"
                      : "No enrollments yet"}
                </p>
                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                  {filtering
                    ? "Try clearing your search or switching the course or status filter."
                    : audience === "EXTERNAL"
                      ? "Outside learners who purchase your organization's courses appear here."
                      : `Enrollments appear here as ${learnerPlural} join your courses.`}
                </p>
                {filtering ? (
                  <button
                    type="button"
                    onClick={reset}
                    className="mt-3 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/60"
                  >
                    Clear filters
                  </button>
                ) : null}
              </motion.div>
            ) : data && data.rows.length > 0 ? (
              <motion.div
                key={`table-${audience}-${page}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={transition.fade}
                className="mt-4"
              >
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-border bg-muted/35 text-[11px] font-medium text-muted-foreground">
                        <th className="px-4 py-2.5 font-medium">{learnerLabel}</th>
                        <th className="px-4 py-2.5 font-medium">Course</th>
                        <th className="w-px whitespace-nowrap px-4 py-2.5 font-medium">Status</th>
                        <th className="w-px whitespace-nowrap px-4 py-2.5 font-medium">Progress</th>
                        <th className="w-px whitespace-nowrap px-4 py-2.5 font-medium">Enrolled</th>
                        <th className="w-px whitespace-nowrap px-4 py-2.5 text-right font-medium">Paid</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border bg-card">
                      {data.rows.map((row) => {
                        const meta = STATUS_META[row.lifecycle] ?? {
                          label: row.lifecycle,
                          tone: "neutral" as const,
                        };
                        return (
                          <tr key={row.id} className="transition-colors hover:bg-muted/25">
                            <td className="px-4 py-3">
                              <p className="truncate font-medium text-foreground">{row.learner}</p>
                              {row.email && row.email !== row.learner ? (
                                <p className="truncate text-[11px] text-muted-foreground">{row.email}</p>
                              ) : null}
                              {!row.signedUp ? (
                                <p className="text-[11px] text-muted-foreground">
                                  {row.unlinked ? "Account not linked" : "Not signed up yet"}
                                </p>
                              ) : null}
                            </td>
                            <td className="max-w-[240px] px-4 py-3">
                              <p className="truncate text-foreground">{row.course.title}</p>
                            </td>
                            <td className="w-px whitespace-nowrap px-4 py-3">
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium",
                                  meta.tone === "ok"
                                    ? "bg-ok-soft text-ok"
                                    : meta.tone === "cobalt"
                                      ? "bg-secondary text-primary"
                                      : meta.tone === "danger"
                                        ? "bg-destructive/10 text-destructive"
                                        : "bg-muted text-muted-foreground",
                                )}
                              >
                                <StatusSwatch tone={meta.tone} className="size-1.5" />
                                {meta.label}
                              </span>
                            </td>
                            <td className="w-px whitespace-nowrap px-4 py-3">
                              <div className="flex items-center gap-2">
                                <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted" aria-hidden>
                                  <div
                                    className={cn(
                                      "h-full rounded-full",
                                      row.progressPercent >= 100 ? "bg-ok" : "bg-primary",
                                    )}
                                    style={{ width: `${Math.max(0, Math.min(100, row.progressPercent))}%` }}
                                  />
                                </div>
                                <span className="w-8 text-right tabular-nums text-muted-foreground">
                                  {row.progressPercent}%
                                </span>
                              </div>
                            </td>
                            <td className="w-px whitespace-nowrap px-4 py-3 tabular-nums text-muted-foreground">
                              {dateFormat.format(new Date(row.enrolledAt))}
                            </td>
                            <td className="w-px whitespace-nowrap px-4 py-3 text-right font-medium tabular-nums text-foreground">
                              {row.amountCents > 0 ? (
                                formatPriceCents(row.amountCents, row.currency)
                              ) : row.dueCents > 0 ? (
                                <span className="font-normal text-muted-foreground">
                                  {formatPriceCents(row.dueCents, row.currency)} due
                                </span>
                              ) : (
                                <span className="font-normal text-muted-foreground">Seat / Free</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {data.total > 0 ? (
                  <nav
                    aria-label="Pagination"
                    className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground"
                  >
                    <p className="tabular-nums">
                      {pageCount > 1
                        ? `Showing ${first}–${last} of ${data.total} · Page ${data.page} of ${pageCount}`
                        : `${data.total} ${data.total === 1 ? "enrollment" : "enrollments"}`}
                    </p>
                    {pageCount > 1 ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={page <= 1}
                          onClick={() => setPage(page - 1)}
                          className="h-8 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted/60 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Previous
                        </button>
                        <button
                          type="button"
                          disabled={page >= pageCount}
                          onClick={() => setPage(page + 1)}
                          className="h-8 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted/60 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Next
                        </button>
                      </div>
                    ) : null}
                  </nav>
                ) : null}
              </motion.div>
            ) : null}
          </AnimatePresence>
        </section>
      </section>
    </ReducedMotionConfig>
  );
}
