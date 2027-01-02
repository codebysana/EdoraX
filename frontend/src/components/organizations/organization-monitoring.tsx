"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  LineChart,
  MoreHorizontal,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ReducedMotionConfig, useMotionTokens } from "@animate-ui/react/utils/motion";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { apiFetch } from "@/lib/api-client";
import { countLabel, organizationErrorText } from "@/lib/organizations";
import { cn } from "@/lib/utils";
import type { OrganizationDetail } from "@/shared/api/organizations";
import type {
  OrgMentorMonitoringView,
  OrgMonitoringAttentionReason,
  OrgMonitoringClassSummary,
  OrgMonitoringLearnerAttention,
} from "@/shared/api/org-mentor-monitoring";
import { FilterDropdown, StatusSwatch, UnderlineTabBar } from "./company-dashboard-primitives";

type MonitoringView = "attention" | "classes";
type AttentionFilter = "all" | "waiting" | "overdue" | "quiet";
type SignalTone = "cobalt" | "danger" | "ok" | "neutral";

const PAGE_SIZES = [10, 25, 50] as const;

const ATTENTION_FILTERS: ReadonlyArray<{ value: AttentionFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "waiting", label: "Waiting" },
  { value: "overdue", label: "Overdue" },
  { value: "quiet", label: "Quiet 7d+" },
];

type OrgCopy = ReturnType<typeof getOrgCopy>;

function getOrgCopy(company: boolean) {
  return {
    title: company ? "Team monitoring" : "Student monitoring",
    groupOne: company ? "team" : "class",
    groupMany: company ? "teams" : "classes",
    GroupOne: company ? "Team" : "Class",
    GroupMany: company ? "Teams" : "Classes",
    personOne: company ? "employee" : "student",
    personMany: company ? "employees" : "students",
    PersonOne: company ? "Employee" : "Student",
    trainingLabel: company ? "training" : "courses",
  };
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

function clampPercent(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : 0;
}

function withOrgQuery(href: string, organizationId: string): string {
  const separator = href.includes("?") ? "&" : "?";
  return `${href}${separator}orgId=${encodeURIComponent(organizationId)}`;
}

function orgClassHref(organizationId: string, classId: string): string {
  return `/organizations/${encodeURIComponent(organizationId)}/classes/${encodeURIComponent(classId)}`;
}

function ProgressBar({ percent }: { percent: number }) {
  const safe = clampPercent(percent);
  return (
    <div
      className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
      role="progressbar"
      aria-valuenow={safe}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-300", safe >= 100 ? "bg-ok" : "bg-primary")}
        style={{ width: `${safe}%` }}
      />
    </div>
  );
}

function SignalPill({ tone, children }: { tone: SignalTone; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-medium",
        tone === "cobalt"
          ? "bg-secondary text-primary"
          : tone === "danger"
            ? "bg-destructive/10 text-destructive"
            : tone === "ok"
              ? "bg-ok-soft text-ok"
              : "bg-muted/70 text-muted-foreground",
      )}
    >
      <StatusSwatch tone={tone} className="size-1.5" />
      <span>{children}</span>
    </span>
  );
}

function describeReason(
  reason: OrgMonitoringAttentionReason,
  learner: OrgMonitoringLearnerAttention,
): { label: string; tone: SignalTone } {
  switch (reason) {
    case "pending_review":
      return {
        label: learner.pendingReviews > 1 ? `${learner.pendingReviews} reviews` : "Pending review",
        tone: "cobalt",
      };
    case "open_help":
      return {
        label: learner.openHelpThreads > 1 ? `${learner.openHelpThreads} questions` : "Open question",
        tone: "cobalt",
      };
    case "overdue":
      return {
        label: learner.overdueCount > 1 ? `${learner.overdueCount} overdue` : "Overdue",
        tone: "danger",
      };
    case "inactive_7d":
      return {
        label: learner.inactiveDays !== null ? `Quiet ${learner.inactiveDays}d` : "Quiet 7d+",
        tone: "neutral",
      };
    case "never_started":
      return { label: "Not started", tone: "neutral" };
  }
}

function matchesAttentionFilter(learner: OrgMonitoringLearnerAttention, filter: AttentionFilter): boolean {
  if (filter === "all") return true;
  if (filter === "waiting") return learner.pendingReviews > 0 || learner.openHelpThreads > 0;
  if (filter === "overdue") return learner.overdueCount > 0;
  return learner.reasons.includes("inactive_7d") || learner.reasons.includes("never_started");
}

function ClassHealthCard({
  item,
  organizationId,
  copy,
  showTeacher,
  selected,
  onSelectClass,
}: {
  item: OrgMonitoringClassSummary;
  organizationId: string;
  copy: OrgCopy;
  showTeacher: boolean;
  selected: boolean;
  onSelectClass: (classId: string) => void;
}) {
  const hasSignals =
    item.overdueCount > 0 || item.inactive7dCount > 0 || item.pendingReviews > 0 || item.openHelpThreads > 0;

  return (
    <li
      className={cn(
        "flex flex-col justify-between gap-4 rounded-xl border bg-background/40 p-4 transition-colors hover:bg-card",
        selected ? "border-primary/60 bg-card" : "border-border hover:border-primary/40",
      )}
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              aria-hidden
              className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-xs font-semibold text-primary"
            >
              {initialsFor(item.className)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSelectClass(item.classId)}
                  className="truncate text-left text-sm font-semibold tracking-tight text-foreground hover:text-primary focus-visible:outline-none focus-visible:underline"
                >
                  {item.className}
                </button>
                {item.archived ? (
                  <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                    Archived
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {showTeacher ? `${item.teacherName} · ` : ""}
                {item.courses.length > 0
                  ? item.courses.map((course) => course.title).join(", ")
                  : `No ${copy.trainingLabel} assigned`}
              </p>
            </div>
          </div>

          <Link
            href={orgClassHref(organizationId, item.classId)}
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-secondary/40 hover:text-primary"
          >
            <span>Open</span>
            <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="text-muted-foreground">
              {countLabel(item.learnerCount, copy.personOne, copy.personMany)}
            </span>
            <span className="font-semibold tabular-nums text-foreground">
              {clampPercent(item.avgProgress)}% avg progress
            </span>
          </div>
          <ProgressBar percent={item.avgProgress} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-3">
        {item.pendingReviews > 0 ? (
          <SignalPill tone="cobalt">{countLabel(item.pendingReviews, "pending review", "pending reviews")}</SignalPill>
        ) : null}
        {item.openHelpThreads > 0 ? (
          <SignalPill tone="cobalt">{countLabel(item.openHelpThreads, "open question", "open questions")}</SignalPill>
        ) : null}
        {item.overdueCount > 0 ? <SignalPill tone="danger">{item.overdueCount} overdue</SignalPill> : null}
        {item.inactive7dCount > 0 ? <SignalPill tone="neutral">{item.inactive7dCount} quiet 7d+</SignalPill> : null}
        {!hasSignals ? (
          <SignalPill tone={item.learnerCount > 0 ? "ok" : "neutral"}>
            {item.learnerCount > 0 ? "On track" : `No ${copy.personMany} enrolled yet`}
          </SignalPill>
        ) : null}
      </div>
    </li>
  );
}

function AttentionTable({
  learners,
  totalCount,
  page,
  totalPages,
  pageSize,
  onPageChange,
  onPageSizeChange,
  organizationId,
  memberImages,
  copy,
}: {
  learners: OrgMonitoringLearnerAttention[];
  totalCount: number;
  page: number;
  totalPages: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
  organizationId: string;
  memberImages: Map<string, string | null>;
  copy: OrgCopy;
}) {
  const router = useRouter();

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-muted/35 text-[11px] font-medium text-muted-foreground">
              <th scope="col" className="w-[32%] px-4 py-2.5 font-medium">{copy.PersonOne}</th>
              <th scope="col" className="w-[22%] px-3 py-2.5 font-medium">{copy.GroupOne}</th>
              <th scope="col" className="w-[16%] px-3 py-2.5 font-medium">Progress</th>
              <th scope="col" className="w-[22%] px-3 py-2.5 font-medium">Needs attention</th>
              <th scope="col" className="w-[8%] px-4 py-2.5 text-right font-medium">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-card">
            {learners.map((learner) => {
              const extraClasses = Math.max(0, learner.classes.length - 1);
              const learnerHref = withOrgQuery(learner.links.learnerHref, organizationId);
              const classHref = orgClassHref(organizationId, learner.classId);
              const avatarSrc = memberImages.get(learner.userId) ?? null;

              return (
                <tr key={learner.userId} className="transition-colors hover:bg-muted/25">
                  <td className="px-4 py-3 align-middle">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar className="size-8 shrink-0">
                        {avatarSrc ? <AvatarImage src={avatarSrc} alt={learner.name} /> : null}
                        <AvatarFallback className="bg-secondary text-[11px] font-semibold text-primary">
                          {initialsFor(learner.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <Link
                          href={learnerHref}
                          className="block truncate font-medium text-foreground hover:text-primary hover:underline"
                        >
                          {learner.name}
                        </Link>
                        {learner.email ? (
                          <p className="truncate text-[11px] text-muted-foreground">{learner.email}</p>
                        ) : null}
                      </div>
                    </div>
                  </td>

                  <td className="px-3 py-3 align-middle">
                    <div className="min-w-0">
                      <Link
                        href={classHref}
                        title={learner.className}
                        className="inline-block max-w-full truncate rounded border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                      >
                        {learner.className}
                      </Link>
                      {extraClasses > 0 ? (
                        <p className="mt-0.5 text-[11px] text-muted-foreground">+{extraClasses} more</p>
                      ) : null}
                    </div>
                  </td>

                  <td className="px-3 py-3 align-middle">
                    <div className="flex items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <ProgressBar percent={learner.avgProgress} />
                      </div>
                      <span className="w-8 shrink-0 text-right font-semibold tabular-nums text-foreground">
                        {clampPercent(learner.avgProgress)}%
                      </span>
                    </div>
                  </td>

                  <td className="px-3 py-3 align-middle">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {learner.reasons.slice(0, 2).map((reason) => {
                        const info = describeReason(reason, learner);
                        return <SignalPill key={reason} tone={info.tone}>{info.label}</SignalPill>;
                      })}
                      {learner.reasons.length > 2 ? (
                        <span className="text-[11px] text-muted-foreground">+{learner.reasons.length - 2}</span>
                      ) : null}
                    </div>
                  </td>

                  <td className="px-4 py-3 text-right align-middle">
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        type="button"
                        aria-label={`Actions for ${learner.name}`}
                        className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <MoreHorizontal className="size-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48 border border-border bg-card ring-0">
                        <DropdownMenuGroup>
                          <DropdownMenuLabel className="truncate text-[11px]">{learner.name}</DropdownMenuLabel>
                          <DropdownMenuItem className="text-xs" onClick={() => router.push(learnerHref)}>
                            <LineChart className="size-3.5" />
                            View progress
                          </DropdownMenuItem>
                          <DropdownMenuItem className="text-xs" onClick={() => router.push(classHref)}>
                            <ArrowUpRight className="size-3.5" />
                            Open {copy.groupOne}
                          </DropdownMenuItem>
                        </DropdownMenuGroup>
                        {learner.pendingReviews > 0 || learner.openHelpThreads > 0 ? (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuGroup>
                              {learner.pendingReviews > 0 ? (
                                <DropdownMenuItem
                                  className="text-xs"
                                  onClick={() =>
                                    router.push(
                                      `/organizations/${encodeURIComponent(organizationId)}?tab=reviews&learnerId=${encodeURIComponent(learner.userId)}`,
                                    )
                                  }
                                >
                                  <ClipboardCheck className="size-3.5 text-primary" />
                                  Review ({learner.pendingReviews})
                                </DropdownMenuItem>
                              ) : null}
                              {learner.openHelpThreads > 0 ? (
                                <DropdownMenuItem
                                  className="text-xs"
                                  onClick={() =>
                                    router.push(
                                      `/organizations/${encodeURIComponent(organizationId)}?tab=questions&learnerId=${encodeURIComponent(learner.userId)}`,
                                    )
                                  }
                                >
                                  <CircleHelp className="size-3.5 text-primary" />
                                  Questions ({learner.openHelpThreads})
                                </DropdownMenuItem>
                              ) : null}
                            </DropdownMenuGroup>
                          </>
                        ) : null}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground">
        <div className="flex items-center gap-3">
          <span className="tabular-nums">
            Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, totalCount)} of {totalCount}
          </span>
          <FilterDropdown
            ariaLabel="Rows per page"
            value={String(pageSize)}
            onChange={(next) => onPageSizeChange(Number(next))}
            className="h-7 px-2.5 text-[11px]"
            options={PAGE_SIZES.map((size) => ({ value: String(size), label: `${size} / page` }))}
          />
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(Math.max(1, page - 1))}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/60 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ChevronLeft className="size-3.5" aria-hidden />
            <span>Prev</span>
          </button>
          <span className="px-2 font-medium tabular-nums text-foreground">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, page + 1))}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/60 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>Next</span>
            <ChevronRight className="size-3.5" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}

export function OrganizationMonitoring({ detail }: { detail: OrganizationDetail }) {
  const { spring, transition } = useMotionTokens();
  const [reloadTick, setReloadTick] = useState(0);
  const [activeView, setActiveView] = useState<MonitoringView>("attention");
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [attentionFilter, setAttentionFilter] = useState<AttentionFilter>("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const requestKey = `${detail.id}:${reloadTick}`;
  const [state, setState] = useState<{
    key: string | null;
    data: OrgMentorMonitoringView | null;
    error: string | null;
  }>({ key: null, data: null, error: null });

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    apiFetch<OrgMentorMonitoringView>(
      `/api/v1/organizations/${encodeURIComponent(detail.id)}/monitoring`,
      { signal: controller.signal },
    )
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
  }, [detail.id, requestKey]);

  const { data, error } = state;
  const loading = state.key !== requestKey;

  function handleRefresh() {
    setReloadTick((tick) => tick + 1);
  }

  function handleSelectClass(classId: string) {
    setClassFilter(classId);
    setPage(1);
    setActiveView("attention");
  }

  function clearFilters() {
    setSearch("");
    setClassFilter("all");
    setAttentionFilter("all");
    setPage(1);
  }

  const copy = getOrgCopy((data?.organizationType ?? detail.type) === "COMPANY");
  const activeClasses = useMemo(() => (data?.classes ?? []).filter((item) => !item.archived), [data]);
  const archivedClasses = useMemo(() => (data?.classes ?? []).filter((item) => item.archived), [data]);

  const memberImages = useMemo(
    () => new Map(detail.members.map((member) => [member.userId, member.image ?? null])),
    [detail.members],
  );

  const searchAndClassFiltered = useMemo(() => {
    if (!data) return [];
    const query = search.trim().toLowerCase();
    return data.learners.filter((learner) => {
      if (classFilter !== "all" && !learner.classes.some((cls) => cls.id === classFilter)) return false;
      if (query) {
        const nameMatch = learner.name.toLowerCase().includes(query);
        const emailMatch = learner.email ? learner.email.toLowerCase().includes(query) : false;
        if (!nameMatch && !emailMatch) return false;
      }
      return true;
    });
  }, [data, classFilter, search]);

  const reasonCounts = useMemo(
    () => ({
      all: searchAndClassFiltered.length,
      waiting: searchAndClassFiltered.filter((l) => matchesAttentionFilter(l, "waiting")).length,
      overdue: searchAndClassFiltered.filter((l) => matchesAttentionFilter(l, "overdue")).length,
      quiet: searchAndClassFiltered.filter((l) => matchesAttentionFilter(l, "quiet")).length,
    }),
    [searchAndClassFiltered],
  );

  const filteredLearners = useMemo(
    () => searchAndClassFiltered.filter((learner) => matchesAttentionFilter(learner, attentionFilter)),
    [searchAndClassFiltered, attentionFilter],
  );

  const totalPages = Math.max(1, Math.ceil(filteredLearners.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedLearners = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredLearners.slice(start, start + pageSize);
  }, [filteredLearners, safePage, pageSize]);

  const hasActiveFilters = search.trim().length > 0 || classFilter !== "all" || attentionFilter !== "all";
  const viewerRole = data?.viewerRole ?? (detail.viewerRole === "ADMIN" ? "ADMIN" : "MENTOR");
  const summary = data?.summary;
  const waitingTotal = (summary?.pendingReviews ?? 0) + (summary?.openHelpThreads ?? 0);
  const classesTabHref = `/organizations/${encodeURIComponent(detail.id)}?tab=classes`;

  return (
    <ReducedMotionConfig>
      <section aria-label="Monitoring" className="space-y-6">
        {/* Compact utility header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">{copy.title}</h2>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground tabular-nums">
              <StatusSwatch
                tone={
                  !data
                    ? "neutral"
                    : (summary?.overdueCount ?? 0) > 0
                      ? "danger"
                      : data.learners.length > 0
                        ? "cobalt"
                        : "ok"
                }
              />
              {!data
                ? "Loading triage"
                : data.learners.length > 0
                  ? `${data.learners.length} needing attention`
                  : `All ${copy.personMany} on track`}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href={`/organizations/${encodeURIComponent(detail.id)}?tab=reviews`}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted/60"
            >
              <ClipboardCheck className="size-3.5 text-primary" aria-hidden />
              <span>Review queue</span>
              {summary && summary.pendingReviews > 0 ? (
                <span className="rounded bg-secondary px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary leading-none">
                  {summary.pendingReviews}
                </span>
              ) : null}
            </Link>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted/60 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw className={cn("size-3.5 text-muted-foreground", loading && "animate-spin")} aria-hidden />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {error ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-xs text-destructive"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={handleRefresh}
              className="rounded-md border border-destructive/30 bg-card px-2.5 py-1 text-xs font-medium text-destructive hover:bg-destructive/10"
            >
              Try again
            </button>
          </div>
        ) : null}

        {loading && !data ? (
          <div className="space-y-4" aria-busy="true">
            <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-4">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="h-24 border-r border-border px-5 py-4 last:border-r-0">
                  <div className="h-3 w-20 rounded bg-muted/60" />
                  <div className="mt-3 h-6 w-14 rounded bg-muted/60" />
                </div>
              ))}
            </div>
            <div className="h-56 rounded-xl border border-border bg-card p-5" />
          </div>
        ) : null}

        {data && summary ? (
          <>
            {/* Unified 4-column hairline KPI strip */}
            <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-4">
              <div className="border-b border-r border-border px-5 py-4 lg:border-b-0">
                <dt className="text-xs font-medium text-muted-foreground">Average progress</dt>
                <dd className="mt-1.5 flex items-center gap-3">
                  <span className="text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                    {clampPercent(summary.avgProgress)}%
                  </span>
                  <div className="flex-1">
                    <ProgressBar percent={summary.avgProgress} />
                  </div>
                </dd>
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  {countLabel(summary.learnerCount, copy.personOne, copy.personMany)} across{" "}
                  {countLabel(summary.classCount, copy.groupOne, copy.groupMany)}
                </p>
              </div>

              <div className="border-b border-border px-5 py-4 lg:border-b-0 lg:border-r">
                <dt className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <StatusSwatch tone={waitingTotal > 0 ? "cobalt" : "ok"} className="size-1.5" /> Waiting on feedback
                </dt>
                <dd className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                  {waitingTotal}
                </dd>
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  {waitingTotal > 0
                    ? `${summary.pendingReviews} reviews · ${summary.openHelpThreads} questions`
                    : "All caught up"}
                </p>
              </div>

              <div className="border-r border-border px-5 py-4">
                <dt className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <StatusSwatch tone={summary.overdueCount > 0 ? "danger" : "ok"} className="size-1.5" /> Overdue{" "}
                  {copy.trainingLabel}
                </dt>
                <dd
                  className={cn(
                    "mt-1.5 text-2xl font-semibold tabular-nums tracking-tight",
                    summary.overdueCount > 0 ? "text-destructive" : "text-foreground",
                  )}
                >
                  {summary.overdueCount}
                </dd>
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  {summary.overdueCount > 0
                    ? `${countLabel(summary.overdueCount, copy.personOne, copy.personMany)} past due`
                    : "No overdue deadlines"}
                </p>
              </div>

              <div className="px-5 py-4">
                <dt className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <StatusSwatch tone={summary.inactive7dCount > 0 ? "neutral" : "ok"} className="size-1.5" /> Quiet 7d+
                </dt>
                <dd className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                  {summary.inactive7dCount}
                </dd>
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  {summary.inactive7dCount > 0
                    ? `${countLabel(summary.inactive7dCount, copy.personOne, copy.personMany)} inactive`
                    : "Active recently"}
                </p>
              </div>
            </dl>

            {/* Unified Monitoring workspace card */}
            <section aria-label="Monitoring triage" className="rounded-xl border border-border bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Live triage</h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {viewerRole === "ADMIN"
                      ? `${copy.PersonOne}s waiting on feedback, overdue on deadlines, or inactive across ${detail.name}.`
                      : `${copy.PersonOne}s needing attention across the ${copy.groupMany} you lead.`}
                  </p>
                </div>
                {activeView === "classes" && classFilter !== "all" ? (
                  <button
                    type="button"
                    onClick={() => {
                      setClassFilter("all");
                      setPage(1);
                    }}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Clear {copy.groupOne} filter
                  </button>
                ) : null}
              </div>

              {data.classes.length === 0 ? (
                <div className="mt-4 flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-10 text-center">
                  <Activity className="size-7 text-muted-foreground/70" aria-hidden />
                  <p className="mt-2.5 text-sm font-semibold text-foreground">
                    No {copy.groupMany} to monitor yet
                  </p>
                  <p className="mt-1 max-w-md text-xs text-muted-foreground">
                    {viewerRole === "ADMIN"
                      ? `Create a ${copy.groupOne} and enroll ${copy.personMany} to see live progress alerts here.`
                      : `You are not leading any ${copy.groupMany} in this organization yet.`}
                  </p>
                  <Link
                    href={classesTabHref}
                    className="mt-3 inline-flex h-8 items-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                  >
                    Open {copy.GroupMany}
                  </Link>
                </div>
              ) : (
                <>
                  <div className="mt-3">
                    <UnderlineTabBar
                      id="organization-monitoring-view"
                      label="Monitoring view"
                      value={activeView}
                      onChange={setActiveView}
                      options={[
                        { value: "attention", label: "Needs attention", count: data.learners.length },
                        { value: "classes", label: copy.GroupMany, count: data.classes.length },
                      ]}
                    />
                  </div>

                  <AnimatePresence mode="wait" initial={false}>
                    {activeView === "attention" ? (
                      <motion.div
                        key="attention"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={transition.fade}
                        className="mt-4 space-y-4"
                      >
                        {data.learners.length === 0 ? (
                          <div className="flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-10 text-center">
                            <CheckCircle2 className="size-7 text-ok" aria-hidden />
                            <p className="mt-2.5 text-sm font-semibold text-foreground">
                              All {copy.personMany} are on track
                            </p>
                            <p className="mt-1 max-w-md text-xs text-muted-foreground">
                              No overdue {copy.trainingLabel}, waiting reviews, open questions, or extended inactivity right now.
                            </p>
                            <button
                              type="button"
                              onClick={() => setActiveView("classes")}
                              className="mt-3 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/60"
                            >
                              View {copy.groupMany}
                            </button>
                          </div>
                        ) : (
                          <>
                            {/* Aligned 36px toolbar: gliding reason pills + search + team dropdown */}
                            <div className="flex flex-wrap items-center gap-2.5">
                              <div
                                role="group"
                                aria-label="Filter attention reasons"
                                className="inline-flex h-9 shrink-0 items-center gap-0.5 rounded-md border border-border bg-background p-1"
                              >
                                {ATTENTION_FILTERS.map((option) => {
                                  const active = attentionFilter === option.value;
                                  const count = reasonCounts[option.value];
                                  return (
                                    <button
                                      key={option.value}
                                      type="button"
                                      aria-pressed={active}
                                      onClick={() => {
                                        setAttentionFilter(option.value);
                                        setPage(1);
                                      }}
                                      className={cn(
                                        "relative inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                        active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                                      )}
                                    >
                                      {active ? (
                                        <motion.span
                                          layoutId="monitoring-reason-pill"
                                          transition={spring.selection}
                                          className="absolute inset-0 rounded bg-secondary"
                                        />
                                      ) : null}
                                      <span className="relative z-10">{option.label}</span>
                                      <span className="relative z-10 tabular-nums opacity-75">{count}</span>
                                    </button>
                                  );
                                })}
                              </div>

                              <div className="relative min-w-[180px] flex-1 sm:max-w-[240px]">
                                <Search
                                  className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
                                  aria-hidden
                                />
                                <input
                                  type="text"
                                  role="searchbox"
                                  aria-label={`Search ${copy.personMany}`}
                                  value={search}
                                  onChange={(event) => {
                                    setSearch(event.target.value);
                                    setPage(1);
                                  }}
                                  placeholder={`Search ${copy.personOne}...`}
                                  className="h-9 w-full rounded-md border border-input bg-background pr-8 pl-8 text-xs text-foreground placeholder:text-muted-foreground outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30"
                                />
                                {search ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSearch("");
                                      setPage(1);
                                    }}
                                    aria-label="Clear search"
                                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                                  >
                                    <X className="size-3.5" aria-hidden />
                                  </button>
                                ) : null}
                              </div>

                              {data.classes.length > 1 ? (
                                <FilterDropdown
                                  ariaLabel={`Filter by ${copy.groupOne}`}
                                  value={classFilter}
                                  onChange={(next) => {
                                    setClassFilter(next);
                                    setPage(1);
                                  }}
                                  placeholder={`All ${copy.groupMany}`}
                                  options={[
                                    { value: "all", label: `All ${copy.groupMany}` },
                                    ...data.classes.map((cls) => ({
                                      value: cls.classId,
                                      label: cls.className,
                                    })),
                                  ]}
                                />
                              ) : null}

                              {hasActiveFilters ? (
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

                            {filteredLearners.length === 0 ? (
                              <div className="flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-10 text-center">
                                <Users className="size-7 text-muted-foreground/70" aria-hidden />
                                <p className="mt-2.5 text-sm font-semibold text-foreground">
                                  No {copy.personMany} match this filter
                                </p>
                                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                                  Try clearing your search, switching {copy.groupOne}, or choosing All reasons.
                                </p>
                                <button
                                  type="button"
                                  onClick={clearFilters}
                                  className="mt-3 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted/60"
                                >
                                  Clear filters
                                </button>
                              </div>
                            ) : (
                              <AttentionTable
                                learners={pagedLearners}
                                totalCount={filteredLearners.length}
                                page={safePage}
                                totalPages={totalPages}
                                pageSize={pageSize}
                                onPageChange={setPage}
                                onPageSizeChange={(nextSize) => {
                                  setPageSize(nextSize);
                                  setPage(1);
                                }}
                                organizationId={detail.id}
                                memberImages={memberImages}
                                copy={copy}
                              />
                            )}
                          </>
                        )}
                      </motion.div>
                    ) : (
                      <motion.div
                        key="classes"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={transition.fade}
                        className="mt-4 space-y-4"
                      >
                        {activeClasses.length > 0 ? (
                          <ul className="grid gap-3 md:grid-cols-2">
                            {activeClasses.map((item) => (
                              <ClassHealthCard
                                key={item.classId}
                                item={item}
                                organizationId={detail.id}
                                copy={copy}
                                showTeacher={viewerRole === "ADMIN"}
                                selected={classFilter === item.classId}
                                onSelectClass={handleSelectClass}
                              />
                            ))}
                          </ul>
                        ) : (
                          <div className="flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-10 text-center">
                            <Users className="size-7 text-muted-foreground/70" aria-hidden />
                            <p className="mt-2.5 text-sm font-semibold text-foreground">
                              No active {copy.groupMany}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              Archived {copy.groupMany} are listed below.
                            </p>
                            <Link
                              href={classesTabHref}
                              className="mt-3 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted/60"
                            >
                              Open {copy.GroupMany}
                            </Link>
                          </div>
                        )}

                        {archivedClasses.length > 0 ? (
                          <details open={activeClasses.length === 0} className="rounded-lg border border-border bg-background/40">
                            <summary className="cursor-pointer px-4 py-3 text-xs font-semibold text-foreground">
                              Archived {copy.groupMany} ({archivedClasses.length})
                            </summary>
                            <ul className="grid gap-3 border-t border-border p-4 md:grid-cols-2">
                              {archivedClasses.map((item) => (
                                <ClassHealthCard
                                  key={item.classId}
                                  item={item}
                                  organizationId={detail.id}
                                  copy={copy}
                                  showTeacher={viewerRole === "ADMIN"}
                                  selected={classFilter === item.classId}
                                  onSelectClass={handleSelectClass}
                                />
                              ))}
                            </ul>
                          </details>
                        ) : null}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              )}
            </section>
          </>
        ) : null}
      </section>
    </ReducedMotionConfig>
  );
}
