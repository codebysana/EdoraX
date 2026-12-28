import { redirect } from "next/navigation";
import { TeachIcon } from "@/components/teach/teach-icons";
import { PendingSubmitButton } from "@/components/ui/pending-submit-button";
import {
  CoursePageHeader,
  CourseStatusPill,
  teachActionClass,
} from "@/components/teach/course-page-header";
import { formatPriceDisplay } from "@/shared/lib/course-publish-rules";
import { publishCourse } from "@/server/actions/courses";
import type { CourseBuilderCourse } from "@/shared/api/teach";

export function CourseHeader({
  course,
  publishError,
}: {
  course: CourseBuilderCourse;
  publishError?: string;
}) {
  const chapterCount = course.modules.reduce(
    (total, module) => total + module.chapters.length,
    0
  );
  const publishedCount = course.modules.reduce(
    (total, module) =>
      total + module.chapters.filter((chapter) => chapter.publishedAt).length,
    0
  );

  const priceLabel =
    course.pricingType === "PAID" && course.priceCents > 0
      ? formatPriceDisplay(course.priceCents, course.currency)
      : "Free";

  return (
    <CoursePageHeader
      breadcrumbs={[
        { label: course.title, href: `/courses/${course.slug}/reports` },
        { label: "Teach" },
        { label: "Curriculum" },
      ]}
      title="Curriculum"
      meta={
        <>
          <CourseStatusPill status={course.status} />
          <span className="inline-flex items-center rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
            {priceLabel}
          </span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {course.modules.length} module{course.modules.length === 1 ? "" : "s"} ·{" "}
            {publishedCount}/{chapterCount} chapters published
          </span>
        </>
      }
      actions={
        <form
          action={async () => {
            "use server";
            const result = await publishCourse({ courseId: course.id });
            if (!result.ok) {
              redirect(
                `/courses/${course.slug}/edit?publishError=${encodeURIComponent(result.errors.join(" "))}`
              );
            }
          }}
        >
          <PendingSubmitButton
            size="sm"
            pendingLabel="Publishing…"
            className={teachActionClass("primary")}
          >
            <TeachIcon name="upload" />
            {course.status === "PUBLISHED"
              ? "Publish updates"
              : course.status === "ARCHIVED"
                ? "Publish again"
                : "Publish course"}
          </PendingSubmitButton>
        </form>
      }
    >
      {course.status === "PUBLISHED" && course.enrollmentCount > 0 ? (
        <p className="flex items-start gap-1.5 text-xs leading-5 text-amber-700 dark:text-amber-400">
          <TeachIcon name="warning" className="mt-0.5 size-3.5" />
          Learners taking this course get the update the next time they open it, unless it removes a lesson they
          completed. Learners who finished the course keep their version until they choose to update.
        </p>
      ) : course.status === "ARCHIVED" ? (
        <p className="text-xs text-muted-foreground">
          Archived courses are closed to new enrollments. Existing learners keep access.
        </p>
      ) : course.status === "DRAFT" ? (
        <p className="text-xs text-muted-foreground">
          Publish when ready to list the course in the catalog.
        </p>
      ) : null}

      {publishError ? (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {publishError}
        </p>
      ) : null}
    </CoursePageHeader>
  );
}
