import Link from "next/link";
import { TeachIcon } from "@/components/teach/teach-icons";
import type { CourseMenteesView, MenteeListPage } from "@/shared/api/teach";

// Quiet, borderless typographic summary strip on the page canvas.
// Avoids boxed KPI cards, rainbow bars, and numbers that repeat the filter tabs directly below.

export function CohortSummary({
  summary,
  learnerCount,
  facets,
  attentionHref,
}: {
  summary: CourseMenteesView["summary"];
  learnerCount?: number;
  facets?: MenteeListPage["facets"];
  attentionHref?: string;
}) {
  const total = Math.max(0, summary.total);
  const completed = Math.min(total, summary.completed);
  const inactive = Math.min(Math.max(0, total - completed), summary.inactive);
  const avgPct = Math.max(0, Math.min(100, summary.averageCompletion));
  const waitingReviews = summary.pendingReviews;
  const openQuestions = summary.openHelpRequests;
  const attentionLearners = facets?.attention.any ?? null;

  return (
    <section
      aria-label="Cohort summary"
      className="flex flex-col gap-3 border-b border-border pb-5 lg:flex-row lg:items-center lg:justify-between"
    >
      <dl className="grid flex-1 grid-cols-2 gap-y-4 sm:grid-cols-4 sm:divide-x sm:divide-border">
        <div className="sm:pr-6">
          <dt className="text-xs text-muted-foreground">
            {learnerCount !== undefined ? "Learners" : "Enrolled"}
          </dt>
          <dd className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
            <span className="text-xl font-semibold tracking-tight tabular-nums text-foreground">
              {learnerCount ?? total}
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {summary.active} active this week
            </span>
          </dd>
        </div>

        <div className="sm:px-6">
          <dt className="text-xs text-muted-foreground">Avg. progress</dt>
          <dd className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
            <span className="text-xl font-semibold tracking-tight tabular-nums text-foreground">
              {avgPct}%
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {completed} of {total} completed
            </span>
          </dd>
        </div>

        <div className="sm:px-6">
          <dt className="text-xs text-muted-foreground">Waiting for reply</dt>
          <dd className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
            <span className="text-xl font-semibold tracking-tight tabular-nums text-foreground">
              {waitingReviews + openQuestions}
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {waitingReviews + openQuestions === 0
                ? "All caught up"
                : `${waitingReviews} ${waitingReviews === 1 ? "review" : "reviews"}, ${openQuestions} ${openQuestions === 1 ? "question" : "questions"}`}
            </span>
          </dd>
        </div>

        <div className="sm:pl-6">
          <dt className="text-xs text-muted-foreground">Quiet 7d+</dt>
          <dd className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
            <span className="text-xl font-semibold tracking-tight tabular-nums text-foreground">
              {inactive}
            </span>
            <span className="text-xs text-muted-foreground">
              {inactive === 0 ? "None stalled" : "need check-in"}
            </span>
          </dd>
        </div>
      </dl>

      {attentionHref && attentionLearners && attentionLearners > 0 ? (
        <Link
          href={attentionHref}
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <span>
            Review {attentionLearners} {attentionLearners === 1 ? "learner" : "learners"}
          </span>
          <TeachIcon name="arrowRight" className="size-3.5" />
        </Link>
      ) : null}
    </section>
  );
}
