import type { CourseScoreReport } from "@/shared/api/course-scores";
import { requireTeachSurface } from "@/server/auth/guards";
import { serverApiFetchCourse } from "@/lib/course-fetch";
import { CoursePageHeader } from "@/components/teach/course-page-header";
import { CourseScoreReportView } from "@/components/reports/course-score-report";

// The instructor's view of what learners privately scored for their course. Learners never see it.

export default async function CourseLearnerScoresPage({
  params,
  searchParams,
}: {
  params: Promise<{ courseSlug: string }>;
  searchParams: Promise<{ chapters?: string }>;
}) {
  const { courseSlug } = await params;
  const { chapters } = await searchParams;
  await requireTeachSurface();
  const report = await serverApiFetchCourse<CourseScoreReport>(
    `/api/v1/teach/courses/${encodeURIComponent(courseSlug)}/scores`
  );
  const chapterSort = chapters === "worst" ? "worst" : "course";

  return (
    <div className="space-y-7 pb-12">
      <CoursePageHeader
        breadcrumbs={[
          { label: report.course.title, href: `/courses/${report.course.slug}/reports` },
          { label: "Insights" },
          { label: "Learner scores" },
        ]}
        title="Learner scores"
        description="What learners privately scored for this course and each lesson, plus their reasons, so you know what to improve first."
      />
      <CourseScoreReportView
        report={report}
        chapterSort={chapterSort}
        sortHref={(next) =>
          `/courses/${report.course.slug}/scores${next === "worst" ? "?chapters=worst" : ""}`
        }
      />
    </div>
  );
}
