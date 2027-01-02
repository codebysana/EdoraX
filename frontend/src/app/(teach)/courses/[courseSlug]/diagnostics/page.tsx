import Link from "next/link";
import type { CourseDiagnosticsView } from "@/shared/api/teach-diagnostics";
import type { CourseScoreReport } from "@/shared/api/course-scores";
import { requireTeachSurface } from "@/server/auth/guards";
import { serverApiFetchCourse } from "@/lib/course-fetch";
import { AutoSubmitSelect } from "@/components/teach/auto-submit-select";
import { CoursePageHeader } from "@/components/teach/course-page-header";
import {
  CourseDiagnosticsPanel,
  type DiagnosticsViewTab,
} from "@/components/teach/diagnostics/course-diagnostics-panel";

export default async function CourseDiagnosticsPage({
  params,
  searchParams,
}: {
  params: Promise<{ courseSlug: string }>;
  searchParams: Promise<{ classId?: string; tab?: string; module?: string; chapters?: string }>;
}) {
  const { courseSlug } = await params;
  const { classId, tab, module: moduleId, chapters } = await searchParams;
  await requireTeachSurface();

  const query = classId ? `?classId=${encodeURIComponent(classId)}` : "";
  const [diagnostics, scoreReport] = await Promise.all([
    serverApiFetchCourse<CourseDiagnosticsView>(
      `/api/v1/teach/courses/${encodeURIComponent(courseSlug)}/diagnostics${query}`
    ),
    serverApiFetchCourse<CourseScoreReport>(
      `/api/v1/teach/courses/${encodeURIComponent(courseSlug)}/scores`
    ).catch(() => null),
  ]);

  const initialTab: DiagnosticsViewTab =
    tab === "ratings" ? "ratings" : tab === "exercises" ? "exercises" : "modules";
  const chapterSort: "course" | "worst" = chapters === "worst" ? "worst" : "course";

  return (
    <div className="w-full space-y-6 pb-16">
      <CoursePageHeader
        breadcrumbs={[
          { label: diagnostics.course.title, href: `/courses/${diagnostics.course.slug}/reports` },
          { label: "Insights" },
          { label: "Where learners struggle" },
        ]}
        title="Where learners struggle"
        description="See module-by-module completion, weak-chapter outliers, hardest exercises, and learner ratings."
        actions={
          <form
            method="GET"
            action={`/courses/${encodeURIComponent(diagnostics.course.slug)}/diagnostics`}
            className="flex items-center gap-2"
          >
            {initialTab !== "modules" ? <input type="hidden" name="tab" value={initialTab} /> : null}
            <AutoSubmitSelect
              id="diagnostics-class-filter"
              name="classId"
              aria-label="Filter diagnostics by class"
              defaultValue={diagnostics.selectedClassId ?? ""}
              className="h-9 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">All learners ({diagnostics.enrolledCount})</option>
              {diagnostics.classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name} ({cls.memberCount})
                </option>
              ))}
            </AutoSubmitSelect>
            {diagnostics.selectedClassId ? (
              <Link
                href={`/courses/${encodeURIComponent(diagnostics.course.slug)}/diagnostics`}
                className="text-xs font-medium text-primary hover:underline"
              >
                Reset
              </Link>
            ) : null}
          </form>
        }
      />

      <CourseDiagnosticsPanel
        diagnostics={diagnostics}
        scoreReport={scoreReport}
        initialTab={initialTab}
        initialModuleId={moduleId ?? null}
        chapterSort={chapterSort}
      />
    </div>
  );
}
