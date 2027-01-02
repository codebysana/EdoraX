"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Check, ChevronDown, Download, FileSpreadsheet, RefreshCw, Search, X } from "lucide-react";
import { ReducedMotionConfig } from "@animate-ui/react/utils/motion";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type {
  OrganizationDetail,
  OrganizationReportRow,
  OrganizationReportStatus,
} from "@/shared/api/organizations";
import { CourseFilterDropdown, FilterDropdown, StatusSwatch } from "./company-dashboard-primitives";

const STATUS_OPTIONS: Array<{ value: "" | OrganizationReportStatus; label: string }> = [
  { value: "", label: "All statuses" },
  { value: "overdue", label: "Overdue" },
  { value: "in_progress", label: "In progress" },
  { value: "completed", label: "Completed" },
  { value: "not_started", label: "Not started" },
];

const DAYS_OF_WEEK = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const FALLBACK_ENROLLMENT_LABELS: Record<string, string> = {
  ACTIVE: "In progress",
  COMPLETED: "Completed",
  NOT_ENROLLED: "Not started",
  PAYMENT_REQUIRED: "Awaiting payment",
  PENDING_ACCOUNT: "Pending account",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
};

const DATE_FORMATTER = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

type RowVisualState = {
  bucket: OrganizationReportStatus;
  label: string;
  tone: "ok" | "cobalt" | "danger" | "neutral";
};

function classifyRow(row: OrganizationReportRow): RowVisualState {
  if (row.completedAt !== null || row.enrollment === "COMPLETED") {
    return { bucket: "completed", label: "Completed", tone: "ok" };
  }
  if (row.overdueModules > 0) {
    return { bucket: "overdue", label: "Overdue", tone: "danger" };
  }
  if (
    row.enrollment === "NOT_ENROLLED" ||
    (row.progressPercent === 0 && !row.lastActiveAt && row.enrollment === "ACTIVE")
  ) {
    return { bucket: "not_started", label: "Not started", tone: "neutral" };
  }
  if (row.enrollment === "ACTIVE") {
    return { bucket: "in_progress", label: "In progress", tone: "cobalt" };
  }
  return {
    bucket: "not_started",
    label: FALLBACK_ENROLLMENT_LABELS[row.enrollment] ?? "Not started",
    tone: "neutral",
  };
}

function buildReportQueryString(filters: {
  teamId: string;
  courseId: string;
  status: "" | OrganizationReportStatus;
  search: string;
}): string {
  const params = new URLSearchParams();
  if (filters.teamId) params.set("teamId", filters.teamId);
  if (filters.courseId) params.set("courseId", filters.courseId);
  if (filters.status) params.set("status", filters.status);
  if (filters.search.trim()) params.set("search", filters.search.trim());
  const query = params.toString();
  return query ? `?${query}` : "";
}

function formatDate(iso: string | null): string {
  return iso ? DATE_FORMATTER.format(new Date(iso)) : "—";
}

function formatStudyTime(seconds: number): string {
  if (seconds <= 0) return "0m";
  if (seconds < 60) return "<1m";
  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${totalMinutes}m`;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}

function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, value));
}

function WeeklyScheduleCard({
  organizationId,
  defaultEmail,
}: {
  organizationId: string;
  defaultEmail: string;
}) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState(defaultEmail);
  const [dayOfWeek, setDayOfWeek] = useState("1");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function save() {
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      await apiFetch(`/api/v1/organizations/${encodeURIComponent(organizationId)}/reports/schedule`, {
        method: "POST",
        json: { email, dayOfWeek: Number(dayOfWeek) },
      });
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not schedule report.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-label="Weekly report schedule" className="rounded-xl border border-border bg-card">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-muted/25"
      >
        <div className="flex items-center gap-3">
          <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
            <CalendarClock className="size-4" aria-hidden />
          </div>
          <div>
            <span className="block text-sm font-semibold text-foreground">Weekly report digest</span>
            <span className="block text-xs text-muted-foreground">
              Automatically email a weekly training progress summary to your inbox.
            </span>
          </div>
        </div>
        <ChevronDown
          className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
          aria-hidden
        />
      </button>

      {open ? (
        <div className="border-t border-border bg-muted/20 px-5 py-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
              <span className="block">Recipient email</span>
              <input
                className="h-9 w-64 rounded-md border border-input bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="reports@company.com"
              />
            </label>
            <div className="space-y-1.5 text-xs font-medium text-muted-foreground">
              <span className="block">Delivery day</span>
              <FilterDropdown
                ariaLabel="Day of week"
                value={dayOfWeek}
                onChange={setDayOfWeek}
                className="w-36"
                options={DAYS_OF_WEEK.map((day, index) => ({
                  value: String(index),
                  label: day,
                }))}
              />
            </div>
            <Button
              type="button"
              size="sm"
              loading={saving}
              disabled={!email || saving}
              onClick={() => void save()}
              className="h-9 px-4 text-xs"
            >
              Save schedule
            </Button>
            {saved ? (
              <span role="status" className="inline-flex h-9 items-center gap-1.5 text-xs font-medium text-ok">
                <Check className="size-3.5" aria-hidden />
                Weekly report scheduled.
              </span>
            ) : null}
          </div>
          {error ? <p role="alert" className="mt-2.5 text-xs text-destructive">{error}</p> : null}
        </div>
      ) : null}
    </section>
  );
}

export function OrganizationReports({ detail }: { detail: OrganizationDetail }) {
  const [rows, setRows] = useState<OrganizationReportRow[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<{ key: string; message: string } | null>(null);

  const [teamId, setTeamId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [status, setStatus] = useState<"" | OrganizationReportStatus>("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const queryString = useMemo(
    () => buildReportQueryString({ teamId, courseId, status, search: debouncedSearch }),
    [teamId, courseId, status, debouncedSearch],
  );
  const csvQueryString = useMemo(
    () => buildReportQueryString({ teamId, courseId, status, search }),
    [teamId, courseId, status, search],
  );

  const requestKey = `${detail.id}|${queryString}|${reloadTick}`;
  const loading = loadedKey !== requestKey;
  const activeFetchError = fetchError?.key === requestKey ? fetchError.message : null;

  useEffect(() => {
    const controller = new AbortController();
    apiFetch<OrganizationReportRow[]>(
      `/api/v1/organizations/${encodeURIComponent(detail.id)}/reports${queryString}`,
      { signal: controller.signal },
    )
      .then((data) => {
        if (!controller.signal.aborted) {
          setRows(data);
          setFetchError(null);
          setLoadedKey(requestKey);
        }
      })
      .catch((e) => {
        if (controller.signal.aborted || (e instanceof Error && e.name === "AbortError")) return;
        setFetchError({
          key: requestKey,
          message: e instanceof Error ? e.message : "Could not load reports.",
        });
        setLoadedKey(requestKey);
      });
    return () => controller.abort();
  }, [detail.id, queryString, requestKey]);

  const accessibleClasses = useMemo(
    () => detail.classes.filter((c) => detail.viewerRole === "ADMIN" || c.canOpen),
    [detail.classes, detail.viewerRole],
  );

  const courseOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of accessibleClasses) {
      for (const course of c.courses) map.set(course.id, course.title);
    }
    return [...map.entries()]
      .map(([id, title]) => ({ id, title }))
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [accessibleClasses]);

  const summary = useMemo(() => {
    let completed = 0;
    let overdue = 0;
    let progressSum = 0;
    let scoreSum = 0;
    let scoredCount = 0;

    for (const row of rows) {
      const state = classifyRow(row);
      if (state.bucket === "completed") completed += 1;
      else if (state.bucket === "overdue") overdue += 1;

      progressSum += clampPercent(row.progressPercent);
      if (row.scorePercent !== null) {
        scoreSum += clampPercent(row.scorePercent);
        scoredCount += 1;
      }
    }

    const total = rows.length;
    return {
      total,
      completed,
      overdue,
      avgProgress: total ? Math.round(progressSum / total) : 0,
      avgScore: scoredCount ? Math.round(scoreSum / scoredCount) : null,
    };
  }, [rows]);

  const csvHref = `/api/v1/organizations/${encodeURIComponent(detail.id)}/reports.csv${csvQueryString}`;
  const hasFilters = Boolean(teamId || courseId || status || search.trim());
  const isCompany = detail.type === "COMPANY";
  const groupLabel = isCompany ? "Team" : "Class";
  const groupLabelPlural = isCompany ? "teams" : "classes";
  const memberColumnLabel = isCompany ? "Employee" : "Student";

  function clearFilters() {
    setTeamId("");
    setCourseId("");
    setStatus("");
    setSearch("");
    setDebouncedSearch("");
  }

  return (
    <ReducedMotionConfig>
      <section aria-label="Reports" className="space-y-6">
        {/* Compact utility header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              {isCompany ? "Reports" : "Learner reports"}
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground tabular-nums">
              <StatusSwatch
                tone={
                  loadedKey === null
                    ? "neutral"
                    : summary.overdue > 0
                      ? "danger"
                      : summary.total > 0
                        ? "ok"
                        : "neutral"
                }
              />
              {loadedKey === null
                ? "Loading report"
                : `${summary.total} ${summary.total === 1 ? "row" : "rows"} · ${summary.completed} completed`}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => setReloadTick((tick) => tick + 1)}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted/60 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw className={cn("size-3.5 text-muted-foreground", loading && "animate-spin")} aria-hidden />
              <span>Refresh</span>
            </button>
            {detail.policy.effective.csvExportsEnabled ? (
              <a
                href={csvHref}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                <Download className="size-3.5" aria-hidden />
                <span>Export CSV</span>
              </a>
            ) : null}
          </div>
        </div>

        {/* Unified 4-column hairline summary strip */}
        <dl
          aria-label="Report summary"
          className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-4"
        >
          <div className="border-b border-r border-border px-5 py-4 lg:border-b-0">
            <dt className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <StatusSwatch tone={summary.total > 0 ? "cobalt" : "neutral"} className="size-1.5" /> Enrollments
            </dt>
            <dd className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                {loadedKey === null ? "—" : summary.total}
              </span>
              {loadedKey !== null ? (
                <span className="text-xs tabular-nums text-muted-foreground">{summary.completed} completed</span>
              ) : null}
            </dd>
          </div>

          <div className="border-b border-border px-5 py-4 lg:border-b-0 lg:border-r">
            <dt className="text-xs font-medium text-muted-foreground">Average progress</dt>
            <dd className="mt-1.5 flex items-center gap-3">
              <span className="text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                {loadedKey === null || summary.total === 0 ? "—" : `${summary.avgProgress}%`}
              </span>
              {summary.total > 0 ? (
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div
                    className={cn("h-full rounded-full", summary.avgProgress >= 100 ? "bg-ok" : "bg-primary")}
                    style={{ width: `${summary.avgProgress}%` }}
                  />
                </div>
              ) : null}
            </dd>
          </div>

          <div className="border-r border-border px-5 py-4">
            <dt className="text-xs font-medium text-muted-foreground">Average score</dt>
            <dd className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {summary.avgScore !== null ? `${summary.avgScore}%` : "—"}
            </dd>
          </div>

          <div className="px-5 py-4">
            <dt className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <StatusSwatch tone={summary.overdue > 0 ? "danger" : "ok"} className="size-1.5" /> Overdue
            </dt>
            <dd
              className={cn(
                "mt-1.5 text-2xl font-semibold tabular-nums tracking-tight",
                summary.overdue > 0 ? "text-destructive" : "text-foreground",
              )}
            >
              {loadedKey === null ? "—" : summary.overdue}
            </dd>
          </div>
        </dl>

        {activeFetchError ? (
          <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {activeFetchError}
          </div>
        ) : null}

        {/* Unified report workspace card */}
        <section aria-label="Progress report table" className="rounded-xl border border-border bg-card p-5">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              {isCompany ? "Team training breakdown" : "Learner progress breakdown"}
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Progress, scores, overdue modules, and study time by{" "}
              {isCompany ? "employee, team, and course." : "learner, class, and course."}
              {detail.viewerRole === "MENTOR"
                ? ` Showing only ${groupLabelPlural} you ${isCompany ? "lead" : "teach"}.`
                : ""}
            </p>
          </div>

          {/* Single-row 36px aligned filter bar (all Base UI dropdowns) */}
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[180px] flex-1 sm:max-w-[260px]">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <input
                type="text"
                role="searchbox"
                aria-label="Search members"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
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

            <FilterDropdown
              ariaLabel={groupLabel}
              value={teamId}
              onChange={setTeamId}
              placeholder={`All ${groupLabelPlural}`}
              options={[
                { value: "", label: `All ${groupLabelPlural}` },
                ...accessibleClasses.map((team) => ({ value: team.id, label: team.name })),
              ]}
            />

            <CourseFilterDropdown
              courses={courseOptions}
              value={courseId}
              onChange={setCourseId}
              ariaLabel="Filter by course"
            />

            <FilterDropdown
              ariaLabel="Status"
              value={status}
              onChange={(next) => setStatus(next as "" | OrganizationReportStatus)}
              placeholder="All statuses"
              options={STATUS_OPTIONS}
            />

            {hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
              >
                <X className="size-3" aria-hidden />
                <span>Reset</span>
              </button>
            ) : null}
          </div>

          {loading && rows.length === 0 ? (
            <div className="mt-4 space-y-2.5" aria-busy="true">
              <div className="h-12 rounded-lg bg-muted/50" />
              <div className="h-12 rounded-lg bg-muted/50" />
              <div className="h-12 rounded-lg bg-muted/50" />
            </div>
          ) : rows.length === 0 && !activeFetchError ? (
            <div className="mt-4 flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-10 text-center">
              <FileSpreadsheet className="size-7 text-muted-foreground/70" aria-hidden />
              <p className="mt-2.5 text-sm font-semibold text-foreground">
                {hasFilters ? "No matching report rows" : "No enrollment data yet"}
              </p>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                {hasFilters
                  ? "No rows match your current search or filter criteria."
                  : `Progress, scores, and study time appear here once ${isCompany ? "employees" : "learners"} enroll in assigned courses.`}
              </p>
              {hasFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-3 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted/60"
                >
                  Clear filters
                </button>
              ) : null}
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-lg border border-border">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/35 text-[11px] font-medium text-muted-foreground">
                    <th className="w-[24%] px-4 py-2.5 font-medium">{memberColumnLabel}</th>
                    <th className="w-[25%] px-3 py-2.5 font-medium">{groupLabel} &amp; course</th>
                    <th className="w-[15%] whitespace-nowrap px-3 py-2.5 font-medium">Status</th>
                    <th className="w-[14%] whitespace-nowrap px-3 py-2.5 font-medium">Progress</th>
                    <th className="w-[9%] whitespace-nowrap px-3 py-2.5 text-right font-medium">Score</th>
                    <th className="w-[13%] whitespace-nowrap px-4 py-2.5 text-right font-medium">Activity</th>
                  </tr>
                </thead>
                <tbody
                  className={cn(
                    "divide-y divide-border bg-card transition-opacity",
                    loading && rows.length > 0 && "opacity-60",
                  )}
                >
                  {rows.map((row) => {
                    const state = classifyRow(row);
                    const progress = clampPercent(row.progressPercent);
                    return (
                      <tr
                        key={`${row.memberId}:${row.team}:${row.courseId}`}
                        className="transition-colors hover:bg-muted/25"
                      >
                        <td className="px-4 py-3 align-middle">
                          <div className="truncate font-medium text-foreground">{row.memberName}</div>
                          {row.email && row.email !== row.memberName ? (
                            <div className="truncate text-[11px] text-muted-foreground">{row.email}</div>
                          ) : null}
                        </td>
                        <td className="px-3 py-3 align-middle">
                          <div className="truncate font-medium text-foreground">{row.course}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                            <span className="truncate">{row.team}</span>
                            {row.certificateIssued ? (
                              <span className="inline-flex items-center gap-0.5 rounded bg-ok-soft px-1.5 py-0.5 text-[10px] font-medium text-ok">
                                <Check className="size-2.5" aria-hidden />
                                Certified
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-3 py-3 align-middle">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-medium",
                              state.tone === "ok"
                                ? "bg-ok-soft text-ok"
                                : state.tone === "danger"
                                  ? "bg-destructive/10 text-destructive"
                                  : state.tone === "cobalt"
                                    ? "bg-secondary text-primary"
                                    : "bg-muted/70 text-muted-foreground",
                            )}
                          >
                            <StatusSwatch tone={state.tone} className="size-1.5" />
                            <span>{state.label}</span>
                          </span>
                          {row.overdueModules > 0 ? (
                            <div className="mt-0.5 whitespace-nowrap text-[11px] font-medium text-destructive">
                              {row.overdueModules} overdue
                            </div>
                          ) : null}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 align-middle">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                              <div
                                className={cn("h-full rounded-full", progress >= 100 ? "bg-ok" : "bg-primary")}
                                style={{ width: `${progress}%` }}
                              />
                            </div>
                            <span className="w-8 shrink-0 text-right font-medium tabular-nums text-foreground">
                              {progress}%
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right align-middle font-medium tabular-nums text-foreground">
                          {row.scorePercent !== null ? (
                            `${row.scorePercent}%`
                          ) : (
                            <span className="font-normal text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right align-middle tabular-nums text-muted-foreground">
                          <div className="whitespace-nowrap font-medium text-foreground">
                            {formatStudyTime(row.timeSpentSeconds)}
                          </div>
                          <div className="whitespace-nowrap text-[11px]">{formatDate(row.lastActiveAt)}</div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {detail.viewerRole === "ADMIN" ? (
          <WeeklyScheduleCard organizationId={detail.id} defaultEmail={detail.billingEmail ?? ""} />
        ) : null}
      </section>
    </ReducedMotionConfig>
  );
}
