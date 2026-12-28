import type { CourseSettingsView } from "@/shared/api/teach";
import type { AnnouncementSummary } from "@/shared/api/course-announcements";
import { requireTeachSurface } from "@/server/auth/guards";
import { serverApiFetch } from "@/lib/api-server";
import { serverApiFetchCourse } from "@/lib/course-fetch";
import { CoursePageHeader, CourseStatusPill } from "@/components/teach/course-page-header";
import { AnnouncementComposer } from "@/components/teach/announcements/announcement-composer";
import { SentAnnouncements } from "@/components/teach/announcements/sent-announcements";

export default async function CourseAnnouncePage({
  params,
}: {
  params: Promise<{ courseSlug: string }>;
}) {
  const { courseSlug } = await params;
  await requireTeachSurface();
  // The settings view is the instructor's view of the course: it answers 404 or 403 like the other course pages.
  const course = await serverApiFetchCourse<CourseSettingsView>(
    `/api/v1/teach/courses/${encodeURIComponent(courseSlug)}/settings`
  );
  const announcements = await serverApiFetch<AnnouncementSummary[]>(
    `/api/v1/teach/courses/${encodeURIComponent(course.id)}/announcements`
  );

  return (
    <div className="space-y-7 pb-16">
      <CoursePageHeader
        breadcrumbs={[
          { label: course.title, href: `/courses/${course.slug}/reports` },
          { label: "Teach" },
          { label: "Announcements" },
        ]}
        title="Announcements"
        description="Tell everyone enrolled in this course about a change. They get it in the bell and by email. Learners who turned off Courses emails get only the bell notice."
        meta={<CourseStatusPill status={course.status} />}
      />

      <div className="max-w-4xl space-y-7">
        <AnnouncementComposer
          course={{
            id: course.id,
            slug: course.slug,
            title: course.title,
            status: course.status,
          }}
        />

        <SentAnnouncements announcements={announcements} />
      </div>
    </div>
  );
}
