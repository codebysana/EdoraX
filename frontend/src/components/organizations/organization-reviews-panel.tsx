"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ClipboardCheck, Inbox, RefreshCw, Search, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ReducedMotionConfig, useMotionTokens } from "@animate-ui/react/utils/motion";
import { apiFetch } from "@/lib/api-client";
import { organizationErrorText } from "@/lib/organizations";
import { cn } from "@/lib/utils";
import { AcceptAllAiDraftsButton } from "@/components/teach/accept-all-ai-drafts-button";
import { formatUsd } from "@/components/teach/format-usd";
import { ReviewContextLinks } from "@/components/teach/review-context-links";
import { ReviewQueueCard } from "@/components/teach/review-queue-card";
import { LocalDate } from "@/components/classes/local-date";
import type { OrganizationDetail } from "@/shared/api/organizations";
import type { ReviewQueueView, ReviewedAnswersView } from "@/shared/api/teach";
import { CourseFilterDropdown, StatusSwatch, UnderlineTabBar } from "./company-dashboard-primitives";

type ReviewTab = "waiting" | "reviewed";

function hoursSince(iso: string, nowMs: number): number {
  return Math.floor((nowMs - new Date(iso).getTime()) / (1000 * 60 * 60));
}

function ageBadge(submittedIso: string, nowMs: number): string | null {
  const hours = hoursSince(submittedIso, nowMs);
  if (!Number.isFinite(hours) || hours < 48) return null;
  const days = Math.floor(hours / 24);
  return `Waiting ${days}d`;
}

export function OrganizationReviewsPanel({
  detail,
  initialLearnerId,
}: {
  detail: OrganizationDetail;
  initialLearnerId?: string;
}) {
  const { transition } = useMotionTokens();
  const isCompany = detail.type === "COMPANY";
  const learnerSingular = isCompany ? "employee" : "student";
  const learnerPlural = isCompany ? "employees" : "students";

  const [tab, setTab] = useState<ReviewTab>("waiting");
  const [courseFilter, setCourseFilter] = useState<string>("");
  const [learnerFilter, setLearnerFilter] = useState<string>(initialLearnerId ?? "");
  const [search, setSearch] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  const requestKey = `${detail.id}:${courseFilter}:${learnerFilter}:${reloadTick}`;

  const [waitingState, setWaitingState] = useState<{
    key: string | null;
    data: ReviewQueueView | null;
    error: string | null;
    fetchedAt: number;
  }>({ key: null, data: null, error: null, fetchedAt: 0 });

  const [reviewedState, setReviewedState] = useState<{
    key: string | null;
    data: ReviewedAnswersView | null;
    error: string | null;
  }>({ key: null, data: null, error: null });

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const params = new URLSearchParams({ organizationId: detail.id });
    if (courseFilter) params.set("courseId", courseFilter);
    if (learnerFilter) params.set("learnerId", learnerFilter);

    apiFetch<ReviewQueueView>(`/api/v1/teach/review?${params}`, { signal: controller.signal })
      .then((data) => {
        if (active) setWaitingState({ key: requestKey, data, error: null, fetchedAt: Date.now() });
      })
      .catch((err) => {
        if (!active || (err instanceof Error && err.name === "AbortError")) return;
        setWaitingState((prev) => ({
          ...prev,
          key: requestKey,
          error: organizationErrorText(err),
        }));
      });

    apiFetch<ReviewedAnswersView>(`/api/v1/teach/review/reviewed?${params}`, { signal: controller.signal })
      .then((data) => {
        if (active) setReviewedState({ key: requestKey, data, error: null });
      })
      .catch((err) => {
        if (!active || (err instanceof Error && err.name === "AbortError")) return;
        setReviewedState((prev) => ({
          ...prev,
          key: requestKey,
          error: organizationErrorText(err),
        }));
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [detail.id, courseFilter, learnerFilter, requestKey]);

  const waitingData = waitingState.data;
  const reviewedData = reviewedState.data;
  const waitingLoading = waitingState.key !== requestKey;
  const reviewedLoading = reviewedState.key !== requestKey;
  const loading = tab === "waiting" ? waitingLoading : reviewedLoading;
  const error = tab === "waiting" ? waitingState.error : reviewedState.error;

  const activeCourses = useMemo(() => {
    const map = new Map<string, { id: string; title: string }>();
    for (const c of waitingData?.courses ?? []) map.set(c.id, c);
    for (const c of reviewedData?.courses ?? []) map.set(c.id, c);
    return Array.from(map.values());
  }, [waitingData, reviewedData]);

  const activeLearner = (tab === "waiting" ? waitingData?.learner : reviewedData?.learner) ?? waitingData?.learner ?? reviewedData?.learner ?? null;

  const filteredWaiting = useMemo(() => {
    const items = waitingData?.items ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.learnerLabel.toLowerCase().includes(q) ||
        item.courseTitle.toLowerCase().includes(q) ||
        item.chapterTitle.toLowerCase().includes(q),
    );
  }, [waitingData, search]);

  const filteredReviewed = useMemo(() => {
    const items = reviewedData?.items ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.learnerLabel.toLowerCase().includes(q) ||
        item.courseTitle.toLowerCase().includes(q) ||
        item.chapterTitle.toLowerCase().includes(q),
    );
  }, [reviewedData, search]);

  const waitingItems = useMemo(() => waitingData?.items ?? [], [waitingData]);
  const pendingCount = waitingItems.length;
  const reviewedCount = reviewedData?.items.length ?? 0;
  const waiting48hCount = useMemo(
    () =>
      waitingState.fetchedAt > 0
        ? waitingItems.filter((item) => hoursSince(item.submittedAt, waitingState.fetchedAt) >= 48).length
        : 0,
    [waitingItems, waitingState.fetchedAt],
  );
  const totalDraftsReady = useMemo(
    () => waitingItems.filter((item) => item.aiDraft && item.aiDraft.confidence !== "LOW").length,
    [waitingItems],
  );

  const draftedItems = filteredWaiting.filter((item) => item.aiDraft);
  const sendable = draftedItems.filter((item) => item.aiDraft?.confidence !== "LOW");
  const unsure = draftedItems.length - sendable.length;

  const hasFilters = Boolean(search.trim() || courseFilter || learnerFilter);

  const clearFilters = () => {
    setSearch("");
    setCourseFilter("");
    setLearnerFilter("");
  };

  return (
    <ReducedMotionConfig>
      <section aria-label={isCompany ? "Employee reviews" : "Student reviews"} className="space-y-6">
        {/* Compact utility header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">Reviews</h2>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground tabular-nums">
              <StatusSwatch
                tone={
                  !waitingData
                    ? "neutral"
                    : waiting48hCount > 0
                      ? "danger"
                      : pendingCount > 0
                        ? "cobalt"
                        : "ok"
                }
              />
              {!waitingData
                ? "Loading queue"
                : pendingCount > 0
                  ? `${pendingCount} pending ${pendingCount === 1 ? "submission" : "submissions"}`
                  : "Queue caught up"}
            </span>
          </div>

          <button
            type="button"
            disabled={waitingLoading || reviewedLoading}
            onClick={() => setReloadTick((tick) => tick + 1)}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted/60 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              className={cn("size-3.5 text-muted-foreground", (waitingLoading || reviewedLoading) && "animate-spin")}
              aria-hidden
            />
            <span>Refresh</span>
          </button>
        </div>

        {/* Unified 4-column hairline summary strip */}
        <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-4">
          <div className="border-b border-r border-border px-5 py-4 lg:border-b-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <StatusSwatch tone={pendingCount > 0 ? "cobalt" : "ok"} className="size-1.5" /> Pending review
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {waitingData ? pendingCount : "—"}
            </p>
          </div>

          <div className="border-b border-border px-5 py-4 lg:border-b-0 lg:border-r">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <StatusSwatch tone={waiting48hCount > 0 ? "danger" : "neutral"} className="size-1.5" /> Waiting 48h+
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {waitingData ? waiting48hCount : "—"}
            </p>
          </div>

          <div className="border-r border-border px-5 py-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <StatusSwatch tone={totalDraftsReady > 0 ? "cobalt" : "neutral"} className="size-1.5" /> AI drafts ready
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {waitingData ? totalDraftsReady : "—"}
            </p>
          </div>

          <div className="px-5 py-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <StatusSwatch tone={reviewedCount > 0 ? "ok" : "neutral"} className="size-1.5" /> Reviewed
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {reviewedData ? reviewedCount : "—"}
            </p>
          </div>
        </div>

        {error ? (
          <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        ) : null}

        {/* Unified review queue workspace card */}
        <section aria-label="Review queue" className="rounded-xl border border-border bg-card p-5">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Submission queue</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Grade open-ended answers and capstone submissions from {learnerPlural} in {detail.name}.
            </p>
          </div>

          <div className="mt-3">
            <UnderlineTabBar
              id="organization-reviews-tabs"
              label="Review queue tabs"
              value={tab}
              onChange={setTab}
              options={[
                { value: "waiting", label: "Pending", count: waitingData ? pendingCount : undefined },
                { value: "reviewed", label: "Reviewed", count: reviewedData ? reviewedCount : undefined },
              ]}
            />
          </div>

          {/* Search & course filter bar */}
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <input
                type="text"
                role="searchbox"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={`Search ${learnerSingular}, course, chapter...`}
                aria-label="Search reviews"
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

            {activeCourses.length > 1 ? (
              <CourseFilterDropdown
                courses={activeCourses}
                value={courseFilter}
                onChange={setCourseFilter}
                ariaLabel="Filter by course"
              />
            ) : null}

            {hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-9 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
              >
                <X className="size-3" aria-hidden />
                <span>Reset</span>
              </button>
            ) : null}
          </div>

          {activeLearner ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs">
              <span className="text-muted-foreground">
                Showing submissions from <span className="font-medium text-foreground">{activeLearner.label}</span>.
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
            {loading && !(tab === "waiting" ? waitingData : reviewedData) ? (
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
            ) : tab === "waiting" ? (
              <motion.div
                key="waiting"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={transition.fade}
                className="mt-4 space-y-3"
              >
                {sendable.length > 0 && waitingData ? (
                  <div className="flex flex-col gap-2.5 rounded-lg border border-border bg-secondary/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="flex items-center gap-2 text-xs text-foreground">
                      <StatusSwatch tone="cobalt" className="size-1.5" />
                      <span>
                        <span className="font-semibold tabular-nums">{sendable.length}</span> drafted{" "}
                        {sendable.length === 1 ? "review is" : "reviews are"} ready to send.
                        {unsure > 0 ? ` ${unsure} low-confidence draft stays for manual review.` : ""}
                        {waitingData.draftCostUsd > 0 ? ` Draft cost: ${formatUsd(waitingData.draftCostUsd)}.` : ""}
                      </span>
                    </p>
                    <AcceptAllAiDraftsButton
                      responseIds={sendable.map((item) => item.id)}
                      approveCount={sendable.filter((item) => item.aiDraft?.suggestedVerdict === "APPROVED").length}
                      reviseCount={sendable.filter((item) => item.aiDraft?.suggestedVerdict !== "APPROVED").length}
                      onChanged={() => setReloadTick((tick) => tick + 1)}
                    />
                  </div>
                ) : null}

                {filteredWaiting.length === 0 ? (
                  <div className="flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-10 text-center">
                    <ClipboardCheck className="size-7 text-muted-foreground/70" aria-hidden />
                    <p className="mt-2.5 text-sm font-semibold text-foreground">
                      {hasFilters ? "No matching submissions" : "All caught up"}
                    </p>
                    <p className="mt-1 max-w-md text-xs text-muted-foreground">
                      {hasFilters
                        ? "No pending submissions match your current search or filters."
                        : `When ${learnerPlural} in ${detail.name} submit open-ended answers or capstones, they appear here for grading.`}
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
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {filteredWaiting.map((item) => (
                      <ReviewQueueCard
                        key={item.id}
                        item={item}
                        ageLabel={waitingState.fetchedAt > 0 ? ageBadge(item.submittedAt, waitingState.fetchedAt) : null}
                        autoDraft={waitingData?.autoDraft ?? false}
                        onChanged={() => setReloadTick((tick) => tick + 1)}
                      />
                    ))}
                  </ul>
                )}
              </motion.div>
            ) : filteredReviewed.length === 0 ? (
              <motion.div
                key="reviewed-empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={transition.fade}
                className="mt-4 flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-10 text-center"
              >
                <Inbox className="size-7 text-muted-foreground/70" aria-hidden />
                <p className="mt-2.5 text-sm font-semibold text-foreground">
                  {hasFilters ? "No matching reviewed answers" : "No reviewed answers yet"}
                </p>
                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                  {hasFilters
                    ? "Try clearing your search or course filter to view past evaluations."
                    : "Submissions you approve or send back for revision appear here as an audit log."}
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
              <motion.ul
                key="reviewed-list"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={transition.fade}
                className="mt-4 divide-y divide-border overflow-hidden rounded-lg border border-border"
              >
                {filteredReviewed.map((item) => (
                  <li key={item.id} className="bg-card p-4 transition-colors hover:bg-muted/20">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">
                          <Link href={item.learnerHref} className="hover:text-primary hover:underline">
                            {item.learnerLabel}
                          </Link>
                          <span className="font-normal text-muted-foreground tabular-nums">
                            {" "}
                            · attempt {item.attempt}
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {item.courseTitle}
                          {item.moduleTitle ? ` › ${item.moduleTitle}` : ""} › {item.chapterTitle}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 tabular-nums",
                            item.verdict === "APPROVED"
                              ? "bg-ok-soft text-ok"
                              : "bg-destructive/10 text-destructive",
                          )}
                        >
                          <StatusSwatch
                            tone={item.verdict === "APPROVED" ? "ok" : "danger"}
                            className="size-1.5"
                          />
                          {item.verdict === "APPROVED" ? "Approved" : "Sent back"}
                          {item.score !== null ? ` · ${item.score}/${item.maxScore}` : ""}
                        </span>
                        {item.superseded ? (
                          <span className="rounded-md border border-border bg-muted/50 px-2 py-0.5 text-muted-foreground">
                            Newer attempt sent
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <p className="mt-2 text-xs text-muted-foreground">
                      Submitted <LocalDate iso={item.submittedAt} withTime /> · reviewed{" "}
                      <LocalDate iso={item.reviewedAt} withTime />
                      {item.reviewerName ? ` by ${item.reviewerName}` : ""}
                    </p>

                    <ReviewContextLinks item={item} className="mt-2" />

                    {item.feedback ? (
                      <div className="mt-3 rounded-md border border-border bg-muted/30 px-3 py-2.5 text-xs text-foreground">
                        <p className="font-medium text-muted-foreground">Reviewer feedback</p>
                        <p className="mt-1 whitespace-pre-wrap leading-relaxed">{item.feedback}</p>
                      </div>
                    ) : null}

                    <div className="mt-3 flex justify-end">
                      <Link
                        href={`/review/${item.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        <span>Open full review</span>
                        <ArrowUpRight className="size-3.5" aria-hidden />
                      </Link>
                    </div>
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </section>
      </section>
    </ReducedMotionConfig>
  );
}
