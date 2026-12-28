import type { CourseDiagnosticsView } from "@/shared/api/teach-diagnostics";
import { requireTeachSurface } from "@/server/auth/guards";
import { serverApiFetchCourse } from "@/lib/course-fetch";
import { CoursePageHeader } from "@/components/teach/course-page-header";
import { CourseDiagnosticsPanel } from "@/components/teach/diagnostics/course-diagnostics-panel";

export default async function CourseDiagnosticsPage({
  params,
  searchParams,
}: {
  params: Promise<{ courseSlug: string }>;
  searchParams: Promise<{ classId?: string }>;
}) {
  const { courseSlug } = await params;
  const { classId } = await searchParams;
  await requireTeachSurface();

  const query = classId ? `?classId=${encodeURIComponent(classId)}` : "";
  const diagnostics = await serverApiFetchCourse<CourseDiagnosticsView>(
    `/api/v1/teach/courses/${encodeURIComponent(courseSlug)}/diagnostics${query}`
  );

  return (
    <div className="space-y-7 pb-12">
      <CoursePageHeader
        breadcrumbs={[
          { label: diagnostics.course.title, href: `/courses/${diagnostics.course.slug}/reports` },
          { label: "Insights" },
          { label: "Where learners struggle" },
        ]}
        title="Where learners struggle"
        description="Pinpoint which lessons and exercises cause drop-offs, repeated attempts, and help requests."
      />

      <CourseDiagnosticsPanel diagnostics={diagnostics} />
    </div>
  );
}
