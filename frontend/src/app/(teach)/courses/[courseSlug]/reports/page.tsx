import Link from "next/link";
import type { CourseReportView } from "@/shared/api/teach";
import type { CourseDiagnosticsView } from "@/shared/api/teach-diagnostics";
import type { IntegrityOverview } from "@/shared/api/integrity";
import { nowMs } from "@/server/time";
import { requireTeachSurface } from "@/server/auth/guards";
import { serverApiFetchCourse } from "@/lib/course-fetch";
import { aggregateModuleDiagnostics } from "@/lib/module-analytics";
import { TeachIcon } from "@/components/teach/teach-icons";
import { CoursePageHeader, teachActionClass } from "@/components/teach/course-page-header";
import {
  CourseOverviewBoard,
  type OverviewIntegrityFlag,
} from "@/components/teach/insights/course-overview-board";

export default async function CourseReportsPage({
  params,
}: {
  params: Promise<{ courseSlug: string }>;
}) {
  const { courseSlug } = await params;
  await requireTeachSurface();

  const [report, diagnostics, integrity] = await Promise.all([
    serverApiFetchCourse<CourseReportView>(
      `/api/v1/teach/courses/${encodeURIComponent(courseSlug)}/reports`
    ),
    serverApiFetchCourse<CourseDiagnosticsView>(
      `/api/v1/teach/courses/${encodeURIComponent(courseSlug)}/diagnostics`
    ).catch(() => null),
    serverApiFetchCourse<IntegrityOverview>(
      `/api/v1/teach/courses/${encodeURIComponent(courseSlug)}/integrity/overview`
    ).catch(() => null),
  ]);

  const { course, summary } = report;
  const moduleRows = diagnostics ? aggregateModuleDiagnostics(diagnostics.chapters) : [];
  const dailyTrend = diagnostics?.dailyTrend ?? [];

  const integrityFlags: OverviewIntegrityFlag[] = [];
  if (integrity) {
    const byEnrollment = new Map<string, number>();
    const seen = new Set<string>();
    for (const attempt of [...integrity.flagged, ...integrity.live]) {
      if (seen.has(attempt.id)) continue;
      seen.add(attempt.id);
      if (attempt.flagCount > 0 && !attempt.review) {
        const prev = byEnrollment.get(attempt.enrollmentId) ?? 0;
        byEnrollment.set(attempt.enrollmentId, Math.max(prev, attempt.flagCount));
      }
    }
    for (const [enrollmentId, flagCount] of byEnrollment.entries()) {
      integrityFlags.push({ enrollmentId, flagCount });
    }
  }

  return (
    <div className="w-full space-y-6 pb-16">
      <CoursePageHeader
        breadcrumbs={[
          { label: course.title, href: `/courses/${course.slug}/edit` },
          { label: "Insights" },
          { label: "Overview" },
        ]}
        title="Overview"
        description="Cohort engagement, module health, and learners who need follow-up."
        actions={
          summary.enrolled > 0 ? (
            // Served by the API through the /api/v1 proxy; the session cookie travels with it.
            <a
              href={`/api/v1/teach/courses/${encodeURIComponent(course.slug)}/reports/export`}
              className={teachActionClass("secondary")}
            >
              <TeachIcon name="download" /> Export CSV
            </a>
          ) : null
        }
      />

      {summary.enrolled === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed bg-card/50 px-6 py-16 text-center">
          <span className="grid size-12 place-items-center rounded-xl border bg-background text-muted-foreground">
            <TeachIcon name="overview" className="size-5" />
          </span>
          <h2 className="mt-4 text-base font-semibold">No learner data yet</h2>
          <p className="mt-1 max-w-sm text-sm leading-6 text-muted-foreground">
            Invite learners to this course. Activity trends, module health, and follow-up signals will appear here.
          </p>
          <Link
            href={`/courses/${encodeURIComponent(course.slug)}/mentees`}
            className={teachActionClass("primary", "mt-5")}
          >
            Invite learners
          </Link>
        </div>
      ) : (
        <CourseOverviewBoard
          report={report}
          dailyTrend={dailyTrend}
          moduleRows={moduleRows}
          integrityFlags={integrityFlags}
          nowMsValue={nowMs()}
        />
      )}
    </div>
  );
}
