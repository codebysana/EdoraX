"use client";

import { useEffect, useMemo, useState } from "react";
import { MessageSquareText, RefreshCw, Search, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ReducedMotionConfig, useMotionTokens } from "@animate-ui/react/utils/motion";
import { apiFetch } from "@/lib/api-client";
import { organizationErrorText } from "@/lib/organizations";
import { cn } from "@/lib/utils";
import { HelpInboxList } from "@/components/teach/help-inbox-list";
import type { OrganizationDetail } from "@/shared/api/organizations";
import type { MentorHelpInboxView } from "@/shared/api/teach";
import { CourseFilterDropdown, StatusSwatch, UnderlineTabBar } from "./company-dashboard-primitives";

type StatusFilter = "open" | "resolved" | "all";
type KindFilter = "all" | "questions" | "reports" | "messages";

const KIND_OPTIONS: Array<{ value: KindFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "questions", label: "Questions" },
  { value: "reports", label: "Reports" },
  { value: "messages", label: "Messages" },
];

export function OrganizationQuestionsPanel({
  detail,
  initialLearnerId,
}: {
  detail: OrganizationDetail;
  initialLearnerId?: string;
}) {
  const { spring, transition } = useMotionTokens();
  const isCompany = detail.type === "COMPANY";
  const learnerSingular = isCompany ? "employee" : "student";
  const learnerPlural = isCompany ? "employees" : "students";

  const [status, setStatus] = useState<StatusFilter>("open");
  const [kind, setKind] = useState<KindFilter>("all");
  const [courseFilter, setCourseFilter] = useState<string>("");
  const [learnerFilter, setLearnerFilter] = useState<string>(initialLearnerId ?? "");
  const [search, setSearch] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  const requestKey = `${detail.id}:${status}:${kind}:${courseFilter}:${learnerFilter}:${reloadTick}`;
  const [state, setState] = useState<{
    key: string | null;
    data: MentorHelpInboxView | null;
    error: string | null;
  }>({ key: null, data: null, error: null });

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const params = new URLSearchParams({ organizationId: detail.id, status, kind });
    if (courseFilter) params.set("courseId", courseFilter);
    if (learnerFilter) params.set("learnerId", learnerFilter);

    apiFetch<MentorHelpInboxView>(`/api/v1/teach/help/threads?${params}`, { signal: controller.signal })
      .then((data) => {
        if (active) setState({ key: requestKey, data, error: null });
      })
      .catch((err) => {
        if (!active || (err instanceof Error && err.name === "AbortError")) return;
        setState((prev) => ({ ...prev, key: requestKey, error: organizationErrorText(err) }));
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [detail.id, status, kind, courseFilter, learnerFilter, requestKey]);

  const { data, error } = state;
  const loading = state.key !== requestKey;

  const filteredThreads = useMemo(() => {
    const list = data?.threads ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (thread) =>
        thread.menteeLabel.toLowerCase().includes(q) ||
        thread.courseTitle.toLowerCase().includes(q) ||
        (thread.chapterTitle?.toLowerCase().includes(q) ?? false) ||
        (thread.preview?.body.toLowerCase().includes(q) ?? false) ||
        (thread.quote?.toLowerCase().includes(q) ?? false) ||
        thread.messages.some((msg) => msg.body.toLowerCase().includes(q)),
    );
  }, [data, search]);

  const openCount = data?.openCount ?? 0;
  const needsReply = data?.needsReplyCount ?? 0;
  const waitingOnLearner = Math.max(0, openCount - needsReply);
  const visibleOpen = filteredThreads.filter((t) => t.status === "OPEN").length;
  const hasFilters = Boolean(search.trim() || kind !== "all" || courseFilter || learnerFilter);

  const clearFilters = () => {
    setSearch("");
    setKind("all");
    setCourseFilter("");
    setLearnerFilter("");
  };

  return (
    <ReducedMotionConfig>
      <section aria-label={isCompany ? "Employee questions" : "Student questions"} className="space-y-6">
        {/* Compact utility header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              {isCompany ? "Questions" : "Student questions"}
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground tabular-nums">
              <StatusSwatch
                tone={
                  !data
                    ? "neutral"
                    : needsReply > 0
                      ? "danger"
                      : openCount > 0
                        ? "cobalt"
                        : "ok"
                }
              />
              {!data
                ? "Loading inbox"
                : needsReply > 0
                  ? `${needsReply} awaiting reply`
                  : openCount > 0
                    ? `${openCount} open`
                    : "Inbox clear"}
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
              <StatusSwatch tone={openCount > 0 ? "cobalt" : "ok"} className="size-1.5" /> Open threads
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {data ? openCount : "—"}
            </p>
          </div>

          <div className="border-b border-border px-5 py-4 lg:border-b-0 lg:border-r">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <StatusSwatch tone={needsReply > 0 ? "danger" : "neutral"} className="size-1.5" /> Needs reply
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {data ? needsReply : "—"}
            </p>
          </div>

          <div className="border-r border-border px-5 py-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <StatusSwatch tone="neutral" className="size-1.5" /> Waiting on {learnerSingular}
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {data ? waitingOnLearner : "—"}
            </p>
          </div>

          <div className="px-5 py-4">
            <span className="text-xs font-medium text-muted-foreground">Showing</span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {data ? filteredThreads.length : "—"}
            </p>
          </div>
        </div>

        {error ? (
          <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        ) : null}

        {/* Unified conversations workspace card */}
        <section aria-label="Conversations" className="rounded-xl border border-border bg-card p-5">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Conversations</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Reply to lesson questions, review reported issues, and resolve threads inside {detail.name}.
            </p>
          </div>

          <div className="mt-3">
            <UnderlineTabBar
              id="organization-questions-status"
              label="Question status"
              value={status}
              onChange={setStatus}
              options={[
                { value: "open", label: "Open", count: data ? data.openCount : undefined },
                {
                  value: "resolved",
                  label: "Resolved",
                  count: status === "resolved" && data ? data.threads.length : undefined,
                },
                {
                  value: "all",
                  label: "All",
                  count: status === "all" && data ? data.threads.length : undefined,
                },
              ]}
            />
          </div>

          {/* Inline kind filter pills + search + course select */}
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Filter by conversation type"
              className="inline-flex h-9 shrink-0 items-center gap-0.5 rounded-md border border-border bg-background p-1"
            >
              {KIND_OPTIONS.map((opt) => {
                const active = kind === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setKind(opt.value)}
                    className={cn(
                      "relative inline-flex h-7 items-center rounded px-2.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {active ? (
                      <motion.span
                        layoutId="questions-kind-pill"
                        transition={spring.selection}
                        className="absolute inset-0 rounded bg-secondary"
                      />
                    ) : null}
                    <span className="relative z-10">{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="relative min-w-[180px] flex-1 sm:max-w-[260px]">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <input
                type="text"
                role="searchbox"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search conversations..."
                aria-label="Search conversations"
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

            {data && data.courses.length > 1 ? (
              <CourseFilterDropdown
                courses={data.courses}
                value={courseFilter}
                onChange={setCourseFilter}
                ariaLabel="Filter by course"
              />
            ) : null}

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

          {status !== "resolved" && filteredThreads.length > 0 ? (
            <p className="mt-3 flex items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              <StatusSwatch tone={needsReply > 0 ? "danger" : "ok"} className="size-1.5" />
              <span>
                {needsReply > 0
                  ? `${needsReply} ${needsReply === 1 ? "conversation needs" : "conversations need"} your reply (${waitingOnLearner} waiting on ${learnerSingular}).`
                  : `No replies waiting. ${visibleOpen} open ${visibleOpen === 1 ? "thread can" : "threads can"} be marked resolved when complete.`}
              </span>
            </p>
          ) : null}

          {data?.learner ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs">
              <span className="text-muted-foreground">
                Showing threads from <span className="font-medium text-foreground">{data.learner.label}</span>.
              </span>
              <button
                type="button"
                onClick={() => setLearnerFilter("")}
                className="font-medium text-primary hover:underline"
              >
                Show all {learnerPlural}
              </button>
            </div>
          ) : null}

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
                <div className="h-24 rounded-lg bg-muted/50" />
                <div className="h-24 rounded-lg bg-muted/50" />
              </motion.div>
            ) : filteredThreads.length === 0 ? (
              <motion.div
                key={`empty-${status}-${kind}-${hasFilters ? "filtered" : "clean"}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={transition.fade}
                className="mt-4 flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-10 text-center"
              >
                <MessageSquareText className="size-7 text-muted-foreground/70" aria-hidden />
                <p className="mt-2.5 text-sm font-semibold text-foreground">
                  {hasFilters
                    ? "No matching conversations"
                    : status === "open"
                      ? isCompany
                        ? "No open questions"
                        : "No open student questions"
                      : "No conversations found"}
                </p>
                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                  {hasFilters
                    ? "No threads match your current search or filter settings."
                    : `When ${learnerPlural} in ${detail.name} ask a question inside a chapter or report an issue, their thread appears here so you can reply directly.`}
                </p>
                {hasFilters ? (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-3 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/60"
                  >
                    Clear filters
                  </button>
                ) : null}
              </motion.div>
            ) : (
              <motion.div
                key={`threads-${status}-${kind}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={transition.fade}
              >
                <HelpInboxList
                  key={`${status}:${kind}:${courseFilter}:${search}:${filteredThreads.map((t) => t.id).join(",")}`}
                  threads={filteredThreads}
                  onChanged={() => setReloadTick((tick) => tick + 1)}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </section>
    </ReducedMotionConfig>
  );
}
