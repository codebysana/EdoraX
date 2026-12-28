import type { AllMenteesView, MenteeEvaluation } from "@/shared/api/teach";
import { requireTeachSurface } from "@/server/auth/guards";
import { serverApiFetch } from "@/lib/api-server";
import { serverApiFetchCourse } from "@/lib/course-fetch";
import { resolveCourseReturnTarget } from "@/lib/course-return-link";
import { EvaluationHeader } from "@/components/teach/evaluation/evaluation-header";
import { EvaluationWorkspace } from "@/components/teach/evaluation/evaluation-workspace";

export default async function MenteeEvaluationPage({
  params,
  searchParams,
}: {
  params: Promise<{ courseSlug: string; enrollmentId: string }>;
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  const { courseSlug, enrollmentId } = await params;
  const { from } = await searchParams;
  await requireTeachSurface();

  const evaluation = await serverApiFetchCourse<MenteeEvaluation>(
    `/api/v1/teach/courses/${encodeURIComponent(courseSlug)}/mentees/${encodeURIComponent(enrollmentId)}`
  );

  // The learner's other courses, for the switcher. A failure only hides the switcher.
  const others = await serverApiFetch<AllMenteesView>(
    `/api/v1/teach/mentees?learnerId=${encodeURIComponent(evaluation.mentee.id)}`
  )
    .then((view) => view.mentees.filter((item) => item.id !== enrollmentId))
    .catch(() => []);

  const returnTo = resolveCourseReturnTarget(courseSlug, from);

  return (
    <div className="space-y-6 pb-12">
      <EvaluationHeader
        evaluation={evaluation}
        returnTo={returnTo}
        otherCourses={others.map((item) => ({
          title: item.course?.title ?? "Course",
          href: item.evaluationHref,
          percent: item.percentComplete,
        }))}
      />
      <EvaluationWorkspace evaluation={evaluation} />
    </div>
  );
}
