import {
  CoursePageHeader,
  CourseStatusPill,
} from "@/components/teach/course-page-header";
import { InviteLearnersDrawer } from "@/components/teach/mentees/invite-learners-drawer";
import type { CourseMenteesView } from "@/shared/api/teach";

export function MenteesHeader({ view }: { view: CourseMenteesView }) {
  const { course } = view;

  return (
    <CoursePageHeader
      breadcrumbs={[
        { label: course.title, href: `/courses/${course.slug}/reports` },
        { label: "Learners" },
        { label: "All learners" },
      ]}
      title="All learners"
      description="Monitor this cohort, respond to learners, and inspect progress or quiz integrity inside each learner's profile."
      meta={<CourseStatusPill status={course.status} />}
      actions={<InviteLearnersDrawer view={view} />}
    />
  );
}
