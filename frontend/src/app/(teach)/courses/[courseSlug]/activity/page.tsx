import Link from "next/link";
import type { CourseActivityView } from "@/shared/api/teach";
import { TeachIcon } from "@/components/teach/teach-icons";
import { CoursePageHeader, teachActionClass } from "@/components/teach/course-page-header";
import { CourseActivityGrid } from "@/components/teach/insights/course-activity-grid";
import { requireTeachSurface } from "@/server/auth/guards";
import { serverApiFetchCourse } from "@/lib/course-fetch";

export default async function CourseActivityPage({
  params,
}: {
  params: Promise<{ courseSlug: string }>;
}) {
  const { courseSlug } = await params;
  await requireTeachSurface();
  const activity = await serverApiFetchCourse<CourseActivityView>(
    `/api/v1/teach/courses/${encodeURIComponent(courseSlug)}/activity`
  );
  const { course, rows } = activity;

  return (
    <div className="w-full space-y-6 pb-16">
      <CoursePageHeader
        breadcrumbs={[
          { label: course.title, href: `/courses/${course.slug}/reports` },
          { label: "Insights", href: `/courses/${course.slug}/reports` },
          { label: "Daily activity grid" },
        ]}
        title="Daily activity grid"
        description="A 14-day per-learner breakdown of estimated study minutes. Use Overview for the cohort trend."
        actions={
          <Link
            href={`/courses/${encodeURIComponent(course.slug)}/reports`}
            className={teachActionClass("secondary")}
          >
            <TeachIcon name="arrowLeft" />
            Back to Overview
          </Link>
        }
      />

      {rows.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed bg-card/50 px-6 py-16 text-center">
          <span className="grid size-12 place-items-center rounded-xl border bg-background text-muted-foreground">
            <TeachIcon name="activity" className="size-5" />
          </span>
          <h2 className="mt-4 text-base font-semibold">No learners to track yet</h2>
          <p className="mt-1 max-w-sm text-sm leading-6 text-muted-foreground">
            Activity appears after learners enroll and begin working through the course.
          </p>
          <Link
            href={`/courses/${encodeURIComponent(course.slug)}/mentees`}
            className={teachActionClass("primary", "mt-5")}
          >
            Invite learners
          </Link>
        </div>
      ) : (
        <CourseActivityGrid activity={activity} />
      )}
    </div>
  );
}
