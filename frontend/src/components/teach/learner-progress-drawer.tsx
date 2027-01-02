"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { formatStudyAmount } from "@/lib/format-study-duration";
import { TeachIcon } from "@/components/teach/teach-icons";
import { IssueSymbol } from "@/components/teach/issue-symbol";
import { teachActionClass } from "@/components/teach/course-page-header";
import { withCourseReturn, type CourseReturnOrigin } from "@/lib/course-return-link";
import { cn } from "@/lib/utils";
import type { EvaluationModule, MenteeEvaluation } from "@/shared/api/teach";
import {
  INTEGRITY_EVENT_LABELS,
  INTEGRITY_REVIEW_LABELS,
  type IntegrityAttemptSummary,
} from "@/shared/api/integrity";

export type DrawerLearnerItem = {
  enrollmentId: string;
  userId: string;
  name: string;
  email: string | null;
  percentComplete: number;
  statusLabel: string;
  statusBadgeClass: string;
};

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "L";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
}

function formatSignals(attempt: IntegrityAttemptSummary): string {
  if (attempt.flagCount === 0) return "No signals recorded";
  if (attempt.risk.reasons.length === 0) {
    return `${attempt.flagCount} ${attempt.flagCount === 1 ? "signal" : "signals"} recorded`;
  }
  return attempt.risk.reasons
    .slice(0, 4)
    .map((r) => {
      const label = INTEGRITY_EVENT_LABELS[r.type];
      return r.count > 1 ? `${label} (${r.count})` : label;
    })
    .join(" · ");
}

function ModuleProgressSection({ modules }: { modules: EvaluationModule[] }) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    const active =
      modules.find((m) => m.openByDefault) ??
      modules.find((m) => m.completedCount < m.chapters.length) ??
      modules[0];
    if (active) initial.add(active.id);
    return initial;
  });

  function toggle(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (modules.length === 0) {
    return <p className="text-xs text-muted-foreground">No published modules in this course yet.</p>;
  }

  return (
    <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-background">
      {modules.map((mod) => {
        const total = mod.chapters.length;
        const pct = total > 0 ? Math.round((mod.completedCount / total) * 100) : 0;
        const isOpen = expandedIds.has(mod.id);
        const allDone = total > 0 && mod.completedCount === total;

        return (
          <div key={mod.id}>
            <button
              type="button"
              onClick={() => toggle(mod.id)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <TeachIcon
                  name="chevronRight"
                  className={cn(
                    "size-3.5 text-muted-foreground transition-transform duration-150",
                    isOpen && "rotate-90"
                  )}
                />
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-semibold text-foreground">{mod.title}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                    {mod.completedCount}/{total} chapters completed
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2.5">
                <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-muted sm:block" aria-hidden>
                  <div
                    className={cn("h-full rounded-full", allDone ? "bg-emerald-500" : "bg-primary")}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-8 text-right text-xs font-semibold tabular-nums text-foreground">
                  {pct}%
                </span>
              </div>
            </button>

            {isOpen ? (
              <ul className="divide-y divide-border border-t border-border bg-card">
                {mod.chapters.map((chapter) => {
                  const done = chapter.status === "COMPLETED";
                  const inProgress = chapter.status === "IN_PROGRESS";
                  return (
                    <li
                      key={chapter.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 pl-9 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {done ? (
                          <TeachIcon name="check" className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                        ) : inProgress ? (
                          <span className="size-2 shrink-0 rounded-full bg-primary" aria-hidden />
                        ) : chapter.locked ? (
                          <TeachIcon name="lock" className="size-3.5 text-muted-foreground/50" />
                        ) : (
                          <span className="size-2 shrink-0 rounded-full bg-muted-foreground/30" aria-hidden />
                        )}
                        <span
                          className={cn(
                            "truncate",
                            done || inProgress ? "font-medium text-foreground" : "text-muted-foreground"
                          )}
                        >
                          {chapter.title}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-2 tabular-nums">
                        {chapter.pendingReviews > 0 ? (
                          <IssueSymbol
                            kind="pending-review"
                            label={`${chapter.pendingReviews} to review`}
                          />
                        ) : null}
                        {chapter.maxScore > 0 && (done || inProgress) ? (
                          <span className="text-muted-foreground">
                            {chapter.score}/{chapter.maxScore}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/70">
                            {done ? "Done" : inProgress ? "In progress" : "Not started"}
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function SearchableLearnerSwitcher({
  learners,
  activeEnrollmentId,
  activeIndex,
  onSelect,
}: {
  learners: DrawerLearnerItem[];
  activeEnrollmentId: string;
  activeIndex: number;
  onSelect: (enrollmentId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const current = activeIndex >= 0 ? learners[activeIndex] : null;
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return learners;
    return learners.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        (l.email?.toLowerCase().includes(q) ?? false) ||
        l.statusLabel.toLowerCase().includes(q)
    );
  }, [learners, search]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
        setSearch("");
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
        setSearch("");
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown, true);
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown, true);
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  if (learners.length <= 1) return null;

  return (
    <div ref={containerRef} className="relative ml-1 min-w-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Search and switch learner"
        className="inline-flex h-7 max-w-[14.5rem] items-center gap-1.5 rounded-md border border-border bg-card px-2 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <TeachIcon name="search" className="size-3 text-muted-foreground" />
        <span className="truncate">
          {activeIndex + 1}/{learners.length} · {current?.name ?? "Switch learner"}
        </span>
        <TeachIcon name="switcher" className="size-3 text-muted-foreground" />
      </button>

      {open ? (
        <div className="absolute left-0 top-[calc(100%+6px)] z-30 w-72 overflow-hidden rounded-xl border border-border bg-card shadow-lg">
          <div className="relative border-b border-border p-2">
            <TeachIcon
              name="search"
              className="pointer-events-none absolute left-4 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
            />
            <input
              ref={inputRef}
              type="text"
              role="searchbox"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search learner by name or email..."
              aria-label="Search learners in drawer"
              className="h-8 w-full rounded-lg border border-border bg-background pl-8 pr-2.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <ul role="listbox" aria-label="Course learners" className="max-h-64 divide-y divide-border overflow-y-auto">
            {filtered.length > 0 ? (
              filtered.map((item) => {
                const selected = item.enrollmentId === activeEnrollmentId;
                return (
                  <li key={item.enrollmentId}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        onSelect(item.enrollmentId);
                        setOpen(false);
                        setSearch("");
                      }}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-muted/60",
                        selected && "bg-primary/10 font-semibold text-primary"
                      )}
                    >
                      <span className="min-w-0 truncate">
                        <span className="block truncate font-medium text-foreground">{item.name}</span>
                        {item.email ? (
                          <span className="block truncate text-[11px] text-muted-foreground">
                            {item.email}
                          </span>
                        ) : null}
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {item.percentComplete}%
                      </span>
                    </button>
                  </li>
                );
              })
            ) : (
              <li className="px-3 py-4 text-center text-xs text-muted-foreground">
                No learner matches &ldquo;{search.trim()}&rdquo;.
              </li>
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export function LearnerProgressDrawer({
  courseSlug,
  learners,
  activeEnrollmentId,
  returnOrigin = "mentees",
  onSelectEnrollment,
  onClose,
  onMessageLearner,
  onSendKudos,
}: {
  courseSlug: string;
  learners: DrawerLearnerItem[];
  activeEnrollmentId: string | null;
  returnOrigin?: CourseReturnOrigin;
  onSelectEnrollment: (enrollmentId: string) => void;
  onClose: () => void;
  onMessageLearner?: (learner: DrawerLearnerItem) => void;
  onSendKudos?: (learner: DrawerLearnerItem) => void;
}) {
  const [cache, setCache] = useState<Record<string, MenteeEvaluation>>({});
  const [errorById, setErrorById] = useState<Record<string, string>>({});
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const activeIndex = useMemo(
    () => (activeEnrollmentId ? learners.findIndex((l) => l.enrollmentId === activeEnrollmentId) : -1),
    [activeEnrollmentId, learners]
  );
  const activeLearner = activeIndex >= 0 ? learners[activeIndex]! : null;
  const evaluation = activeEnrollmentId ? cache[activeEnrollmentId] ?? null : null;
  const error = activeEnrollmentId ? errorById[activeEnrollmentId] ?? null : null;
  const loading = Boolean(activeEnrollmentId && !evaluation && !error);

  const handleClose = useCallback(() => {
    const returnEl = previousFocusRef.current;
    previousFocusRef.current = null;
    onClose();
    if (returnEl && document.contains(returnEl)) {
      requestAnimationFrame(() => returnEl.focus());
    }
  }, [onClose]);

  // Capture triggering element when drawer opens so focus returns to that exact row on close.
  useEffect(() => {
    if (!activeEnrollmentId) return;
    if (!previousFocusRef.current && document.activeElement instanceof HTMLElement) {
      previousFocusRef.current = document.activeElement;
    }
    const focusTimer = window.setTimeout(() => closeBtnRef.current?.focus(), 40);
    return () => window.clearTimeout(focusTimer);
  }, [activeEnrollmentId]);

  // Fetch MenteeEvaluation for the active learner (cached for instant Prev/Next switching)
  useEffect(() => {
    if (!activeEnrollmentId || cache[activeEnrollmentId]) return;
    let cancelled = false;
    apiFetch<MenteeEvaluation>(
      `/api/v1/teach/courses/${encodeURIComponent(courseSlug)}/mentees/${encodeURIComponent(activeEnrollmentId)}`
    )
      .then((data) => {
        if (cancelled) return;
        setCache((prev) => ({ ...prev, [activeEnrollmentId]: data }));
      })
      .catch((cause) => {
        if (cancelled) return;
        setErrorById((prev) => ({
          ...prev,
          [activeEnrollmentId]: cause instanceof Error ? cause.message : "Could not load learner progress.",
        }));
      });
    return () => {
      cancelled = true;
    };
  }, [activeEnrollmentId, cache, courseSlug]);

  // Body scroll lock + Escape close
  useEffect(() => {
    if (!activeEnrollmentId) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        handleClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeEnrollmentId, handleClose]);

  if (!activeEnrollmentId) return null;

  const fullPageHref = withCourseReturn(
    `/courses/${encodeURIComponent(courseSlug)}/mentees/${encodeURIComponent(activeEnrollmentId)}`,
    returnOrigin
  );
  const prevLearner = activeIndex > 0 ? learners[activeIndex - 1] : null;
  const nextLearner = activeIndex >= 0 && activeIndex < learners.length - 1 ? learners[activeIndex + 1] : null;

  const displayName = evaluation?.mentee.name ?? activeLearner?.name ?? "Learner";
  const displayEmail = evaluation?.mentee.email ?? activeLearner?.email ?? null;
  const openQuestions = evaluation?.help.filter((h) => h.status === "OPEN") ?? [];
  const pendingSubmissions = evaluation?.submissions.filter((s) => s.status === "PENDING_REVIEW") ?? [];
  const unreviewedIntegrity = evaluation?.integrity.filter((a) => a.flagCount > 0 && !a.review) ?? [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="learner-drawer-title"
      className="fixed inset-0 z-50 flex justify-end"
    >
      {/* Backdrop */}
      <div
        onClick={handleClose}
        aria-hidden
        className="fixed inset-0 bg-foreground/25 backdrop-blur-[1px] animate-in fade-in-0 duration-200 motion-reduce:animate-none"
      />

      {/* Right-hand slide-over panel */}
      <div className="relative z-10 flex h-full w-full max-w-[38rem] flex-col border-l border-border bg-card shadow-2xl animate-in slide-in-from-right duration-200 ease-out motion-reduce:animate-none">
        {/* Top switcher & controls bar */}
        <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/25 px-5 py-2.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              disabled={!prevLearner}
              onClick={() => prevLearner && onSelectEnrollment(prevLearner.enrollmentId)}
              aria-label="Previous learner"
              title={prevLearner ? `Previous: ${prevLearner.name}` : "First learner"}
              className="grid size-7 shrink-0 place-items-center rounded-md border border-border bg-card text-foreground transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-40"
            >
              <TeachIcon name="chevronLeft" className="size-3.5" />
            </button>
            <button
              type="button"
              disabled={!nextLearner}
              onClick={() => nextLearner && onSelectEnrollment(nextLearner.enrollmentId)}
              aria-label="Next learner"
              title={nextLearner ? `Next: ${nextLearner.name}` : "Last learner"}
              className="grid size-7 shrink-0 place-items-center rounded-md border border-border bg-card text-foreground transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-40"
            >
              <TeachIcon name="chevronRight" className="size-3.5" />
            </button>

            <SearchableLearnerSwitcher
              learners={learners}
              activeEnrollmentId={activeEnrollmentId}
              activeIndex={activeIndex}
              onSelect={onSelectEnrollment}
            />
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href={fullPageHref}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              <span>Full page</span>
              <TeachIcon name="arrowUpRight" className="size-3.5" />
            </Link>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={handleClose}
              aria-label="Close learner drawer"
              className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <TeachIcon name="close" className="size-4" />
            </button>
          </div>
        </div>

        {/* Learner identity header */}
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold text-foreground">
              {initialsOf(displayName)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="learner-drawer-title"
                  className="truncate text-lg font-semibold tracking-tight text-foreground"
                >
                  {displayName}
                </h2>
                {activeLearner ? (
                  <span
                    className={cn(
                      "inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold",
                      activeLearner.statusBadgeClass
                    )}
                  >
                    {activeLearner.statusLabel}
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {displayEmail ?? "No email"}
                {evaluation?.enrollment.currentChapter
                  ? ` · Now on ${evaluation.enrollment.currentChapter}`
                  : ""}
              </p>
            </div>
          </div>
        </div>

        {/* Single-scroll content body (all key details visible without clicking tabs) */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          {loading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-3">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-16 animate-pulse rounded-xl bg-muted/60" />
                ))}
              </div>
              <div className="h-32 animate-pulse rounded-xl bg-muted/50" />
              <div className="h-44 animate-pulse rounded-xl bg-muted/40" />
            </div>
          ) : error ? (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
              {error}
            </div>
          ) : evaluation ? (
            <div className="space-y-6">
              {/* 1. Compact 4-metric hairline bar */}
              <dl className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-background sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="px-3.5 py-3">
                  <dt className="text-[11px] font-medium text-muted-foreground">Progress</dt>
                  <dd className="mt-1 text-lg font-semibold tabular-nums text-foreground">
                    {evaluation.enrollment.percentComplete}%
                  </dd>
                  <dd className="text-[11px] text-muted-foreground tabular-nums">
                    {evaluation.enrollment.chaptersCompleted}/{evaluation.enrollment.chapterCount} ch
                  </dd>
                </div>
                <div className="px-3.5 py-3">
                  <dt className="text-[11px] font-medium text-muted-foreground">Score</dt>
                  <dd className="mt-1 text-lg font-semibold tabular-nums text-foreground">
                    {evaluation.enrollment.maxScore > 0
                      ? `${Math.round((evaluation.enrollment.totalScore / evaluation.enrollment.maxScore) * 100)}%`
                      : "N/A"}
                  </dd>
                  <dd className="text-[11px] text-muted-foreground tabular-nums">
                    {evaluation.enrollment.maxScore > 0
                      ? `${evaluation.enrollment.totalScore}/${evaluation.enrollment.maxScore} pts`
                      : "No graded work"}
                  </dd>
                </div>
                <div className="px-3.5 py-3">
                  <dt className="text-[11px] font-medium text-muted-foreground">Study time</dt>
                  <dd className="mt-1 text-lg font-semibold tabular-nums text-foreground">
                    {formatStudyAmount(evaluation.enrollment.studyTotalSeconds)}
                  </dd>
                  <dd className="text-[11px] text-muted-foreground tabular-nums">
                    {formatStudyAmount(evaluation.enrollment.studyWeekSeconds)} this wk
                  </dd>
                </div>
                <div className="px-3.5 py-3">
                  <dt className="text-[11px] font-medium text-muted-foreground">Last active</dt>
                  <dd className="mt-1 truncate text-sm font-semibold tabular-nums text-foreground">
                    {evaluation.enrollment.lastActiveLabel.replace(/^Last active\s+/i, "")}
                  </dd>
                  <dd className="text-[11px] text-muted-foreground">
                    {evaluation.sessions.length} {evaluation.sessions.length === 1 ? "session" : "sessions"}
                  </dd>
                </div>
              </dl>

              {/* 2. Waiting on you (shown only when actionable items exist, using shared IssueSymbols) */}
              {pendingSubmissions.length > 0 || openQuestions.length > 0 || unreviewedIntegrity.length > 0 ? (
                <section aria-label="Waiting on you" className="space-y-2">
                  <h3 className="text-xs font-semibold text-muted-foreground">Waiting on you</h3>
                  <div className="divide-y divide-border overflow-hidden rounded-xl border border-amber-500/30 bg-amber-500/5">
                    {pendingSubmissions.length > 0 && evaluation.reviewNextHref ? (
                      <div className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                        <IssueSymbol
                          kind="pending-review"
                          subtle
                          label={`${pendingSubmissions.length} ${pendingSubmissions.length === 1 ? "answer waiting for review" : "answers waiting for review"}`}
                        />
                        <Link
                          href={evaluation.reviewNextHref}
                          className="inline-flex shrink-0 items-center gap-1 font-medium text-primary hover:underline"
                        >
                          Review <TeachIcon name="arrowRight" className="size-3" />
                        </Link>
                      </div>
                    ) : null}

                    {openQuestions.map((thread) => (
                      <div key={thread.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                        <div className="flex min-w-0 items-center gap-2">
                          <IssueSymbol kind="open-question" compact />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-foreground">
                              Question on {thread.chapterTitle}
                            </p>
                            <p className="truncate text-[11px] text-muted-foreground">{thread.preview}</p>
                          </div>
                        </div>
                        <Link
                          href={thread.href}
                          className="inline-flex shrink-0 items-center gap-1 font-medium text-primary hover:underline"
                        >
                          Reply <TeachIcon name="arrowRight" className="size-3" />
                        </Link>
                      </div>
                    ))}

                    {unreviewedIntegrity.length > 0 ? (
                      <div className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                        <IssueSymbol
                          kind="integrity"
                          subtle
                          label={`${unreviewedIntegrity.length} flagged quiz ${unreviewedIntegrity.length === 1 ? "sitting" : "sittings"} unreviewed`}
                        />
                        <Link
                          href={`${fullPageHref}#integrity`}
                          className="inline-flex shrink-0 items-center gap-1 font-medium text-primary hover:underline"
                        >
                          Inspect <TeachIcon name="arrowRight" className="size-3" />
                        </Link>
                      </div>
                    ) : null}
                  </div>
                </section>
              ) : null}

              {/* 3. Course progress by module */}
              <section aria-label="Course progress" className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-muted-foreground">
                    Course progress ({evaluation.modules.length} modules)
                  </h3>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {evaluation.enrollment.chaptersCompleted} of {evaluation.enrollment.chapterCount} completed
                  </span>
                </div>
                <ModuleProgressSection key={evaluation.enrollment.id} modules={evaluation.modules} />
              </section>

              {/* 4. Quiz integrity (directly inside learner progress!) */}
              <section aria-label="Quiz integrity" className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-muted-foreground">Quiz integrity</h3>
                  {evaluation.integrity.length > 0 ? (
                    <Link
                      href={`${fullPageHref}#integrity`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      <span>Record decision</span>
                      <TeachIcon name="arrowRight" className="size-3" />
                    </Link>
                  ) : null}
                </div>

                {evaluation.integrity.length === 0 ? (
                  <div className="rounded-xl border border-border bg-background px-4 py-3 text-xs text-muted-foreground">
                    No quiz sittings recorded for this learner yet.
                  </div>
                ) : (
                  <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-background">
                    {evaluation.integrity.map((attempt) => (
                      <li key={attempt.id} className="space-y-1.5 px-4 py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-semibold text-foreground">
                              {attempt.chapterTitle}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              Attempt {attempt.attempt} · {attempt.mode === "SECURE" ? "Secure app" : attempt.mode === "PROCTORED" ? "Proctored" : "Browser"}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {attempt.flagCount > 0 ? (
                              <IssueSymbol
                                kind="integrity"
                                label={`${attempt.flagCount} ${attempt.flagCount === 1 ? "flag" : "flags"}`}
                              />
                            ) : (
                              <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                                Clean
                              </span>
                            )}
                            {attempt.review ? (
                              <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
                                {INTEGRITY_REVIEW_LABELS[attempt.review.decision]}
                              </span>
                            ) : attempt.flagCount > 0 ? (
                              <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                                Needs review
                              </span>
                            ) : null}
                          </div>
                        </div>
                        <p className="text-xs text-muted-foreground">{formatSignals(attempt)}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* 5. Recent submissions */}
              {evaluation.submissions.length > 0 ? (
                <section aria-label="Recent submissions" className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-muted-foreground">
                      Recent submissions ({evaluation.submissions.length})
                    </h3>
                    <Link
                      href={`${fullPageHref}#reviews`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      <span>View all</span>
                      <TeachIcon name="arrowRight" className="size-3" />
                    </Link>
                  </div>
                  <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-background">
                    {evaluation.submissions.slice(0, 4).map((sub) => (
                      <li key={sub.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">{sub.chapterTitle}</p>
                          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                            {sub.prompt ?? sub.answer}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {sub.status === "PENDING_REVIEW" ? (
                            <IssueSymbol kind="pending-review" label="Waiting" />
                          ) : sub.score !== null && sub.maxScore !== null ? (
                            <span className="font-medium tabular-nums text-foreground">
                              {sub.score}/{sub.maxScore}
                            </span>
                          ) : (
                            <span className="capitalize text-muted-foreground">
                              {sub.status.toLowerCase().replaceAll("_", " ")}
                            </span>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Sticky footer quick actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/20 px-5 py-3">
          <div className="flex items-center gap-2">
            {activeLearner && onMessageLearner ? (
              <button
                type="button"
                onClick={() => onMessageLearner(activeLearner)}
                className={teachActionClass("secondary", "h-8 px-3 text-xs")}
              >
                <TeachIcon name="mail" className="size-3.5" />
                <span>Message</span>
              </button>
            ) : null}
            {activeLearner && onSendKudos ? (
              <button
                type="button"
                onClick={() => onSendKudos(activeLearner)}
                className={teachActionClass("secondary", "h-8 px-3 text-xs")}
              >
                <TeachIcon name="star" className="size-3.5" />
                <span>Send kudos</span>
              </button>
            ) : null}
          </div>
          <Link href={fullPageHref} className={teachActionClass("primary", "h-8 px-3 text-xs")}>
            <span>Open full evaluation</span>
            <TeachIcon name="arrowRight" className="size-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
