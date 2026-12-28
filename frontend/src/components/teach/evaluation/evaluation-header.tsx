import Link from "next/link";
import { TeachIcon } from "@/components/teach/teach-icons";
import { LearnerTrackBadges } from "@/components/teach/learner-track-badges";
import { Badge } from "@/components/ui/badge";
import type { MenteeEvaluation } from "@/shared/api/teach";
import type { CourseReturnTarget } from "@/lib/course-return-link";
import { MessageLearnerButton } from "@/components/teach/message-learner-dialog";
import { KudosButton } from "@/components/teach/kudos-dialog";

export function EvaluationHeader({
  evaluation,
  returnTo,
  otherCourses = [],
}: {
  evaluation: MenteeEvaluation;
  returnTo: CourseReturnTarget;
  /** The same learner's other courses you teach, for one-tap switching. */
  otherCourses?: Array<{ title: string; href: string; percent: number }>;
}) {
  const { course, mentee, enrollment } = evaluation;
  return (
    <header className="space-y-4 border-b border-border pb-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="Breadcrumb" className="min-w-0">
          <ol className="flex flex-wrap items-center gap-1 text-xs font-medium text-muted-foreground">
            <li className="inline-flex min-w-0 items-center gap-1">
              <Link
                href={`/courses/${encodeURIComponent(course.slug)}/reports`}
                className="max-w-[14rem] truncate rounded-sm transition-colors hover:text-foreground"
              >
                {course.title}
              </Link>
            </li>
            <li className="inline-flex min-w-0 items-center gap-1">
              <TeachIcon name="chevronRight" className="size-3 text-muted-foreground/60" />
              <Link
                href={returnTo.href}
                className="max-w-[14rem] truncate rounded-sm transition-colors hover:text-foreground"
              >
                {returnTo.label}
              </Link>
            </li>
            <li className="inline-flex min-w-0 items-center gap-1">
              <TeachIcon name="chevronRight" className="size-3 text-muted-foreground/60" />
              <span aria-current="page" className="max-w-[16rem] truncate text-foreground">
                {mentee.name}
              </span>
            </li>
          </ol>
        </nav>

        <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
          <Link
            href={returnTo.href}
            className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-foreground"
          >
            <TeachIcon name="arrowLeft" className="size-3.5" />
            Back to {returnTo.label}
          </Link>
          <Link
            href={`/learners/${encodeURIComponent(mentee.id)}`}
            className="text-primary hover:underline"
          >
            {mentee.name} across all courses
          </Link>
        </div>
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-lg border border-border bg-muted/60 text-muted-foreground">
              <TeachIcon name="user" className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-semibold tracking-tight sm:text-2xl">
                  {mentee.name}
                </h1>
                <Badge variant="outline" className="capitalize">
                  {enrollment.status.toLowerCase().replaceAll("_", " ")}
                </Badge>
              </div>
              <p className="mt-0.5 truncate text-sm text-muted-foreground">
                {mentee.email ?? "No email"} · {course.title}
              </p>
              <LearnerTrackBadges track={evaluation.track} className="mt-2" />
              {otherCourses.length > 0 ? (
                <div
                  className="mt-3 flex flex-wrap items-center gap-1.5"
                  aria-label="This learner's other courses"
                >
                  <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                    {course.title} · {Math.round(enrollment.percentComplete)}%
                  </span>
                  {otherCourses.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted/60"
                    >
                      {item.title} · {Math.round(item.percent)}%
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2 lg:max-w-xs lg:items-end">
          <div className="flex flex-wrap gap-2">
            <MessageLearnerButton
              recipients={[{ enrollmentId: enrollment.id, name: mentee.name, courseTitle: course.title }]}
              label="Message"
              variant="default"
            />
            <KudosButton
              recipients={[{ enrollmentId: enrollment.id, name: mentee.name, courseTitle: course.title }]}
            />
          </div>
          <div className="w-full min-w-0 rounded-lg border border-border bg-card px-3.5 py-2">
            <p className="text-xs font-medium text-muted-foreground">
              Current work · {enrollment.lastActiveLabel}
            </p>
            <p className="mt-0.5 truncate text-sm font-medium text-foreground">
              {enrollment.currentChapter ?? "No chapter started"}
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
