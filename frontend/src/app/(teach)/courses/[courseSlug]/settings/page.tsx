import type { CourseSettingsView, CourseTeamView, CourseTransferOptions } from "@/shared/api/teach";
import { requireTeachSurface } from "@/server/auth/guards";
import { serverApiFetchCourse } from "@/lib/course-fetch";
import { CoursePageHeader, CourseStatusPill } from "@/components/teach/course-page-header";
import { CourseSettingsTabs } from "@/components/teach/course-cms/course-settings-tabs";
import { CourseTransferPanel } from "@/components/teach/course-cms/course-transfer-panel";
import { CourseTeamPanel } from "@/components/teach/course-cms/course-team-panel";
import { CourseCouponsPanel } from "@/components/teach/course-cms/course-coupons-panel";
import type { CourseCouponRow } from "@/server/actions/course-coupons";
import { CourseCertificatePanel } from "@/components/teach/course-cms/course-certificate-panel";
import { CourseIntegritySettings } from "@/components/teach/course-cms/course-integrity-settings";
import { CourseManagementMenu } from "@/components/teach/course-cms/course-management-menu";
import { CourseZipUpdate } from "@/components/teach/course-cms/course-zip-update";

export default async function CourseSettingsPage({
  params,
}: {
  params: Promise<{ courseSlug: string }>;
}) {
  const { courseSlug } = await params;
  await requireTeachSurface();
  const [course, team] = await Promise.all([
    serverApiFetchCourse<CourseSettingsView>(
      `/api/v1/teach/courses/${encodeURIComponent(courseSlug)}/settings`
    ),
    serverApiFetchCourse<CourseTeamView>(
      `/api/v1/teach/courses/${encodeURIComponent(courseSlug)}/team`
    ),
  ]);
  const transfer = course.organizationId
    ? null
    : await serverApiFetchCourse<CourseTransferOptions>(
        `/api/v1/teach/courses/${encodeURIComponent(course.id)}/transfer`
      );

  // Discounts on an organization's course are run by its admins in the organization workspace.
  const coupons = course.organizationId
    ? []
    : await serverApiFetchCourse<CourseCouponRow[]>(
        `/api/v1/teach/courses/${encodeURIComponent(courseSlug)}/coupons`
      );

  const showTransferPanel = Boolean(
    transfer &&
      (transfer.canTransfer ||
        transfer.blockedReason?.startsWith("This course has earnings") ||
        transfer.pending.length > 0)
  );

  return (
    <div className="max-w-5xl space-y-7 pb-16">
      <CoursePageHeader
        breadcrumbs={[
          { label: course.title, href: `/courses/${course.slug}/reports` },
          { label: "Settings" },
          { label: "Course settings" },
        ]}
        title="Course settings"
        description="Manage how this course appears to learners, how they move through it, assessment rules, pricing, and team access."
        meta={<CourseStatusPill status={course.status} />}
      />

      <CourseSettingsTabs
        course={course}
        certificate={
          <CourseCertificatePanel courseId={course.id} template={course.certificateTemplate} />
        }
        integrity={
          <CourseIntegritySettings
            courseId={course.id}
            courseSlug={course.slug}
            integritySnapshots={course.integritySnapshots}
            integrityMode={course.integrityMode}
          />
        }
        coupons={
          course.pricingType === "PAID" && !course.organizationId ? (
            <CourseCouponsPanel courseId={course.id} courseSlug={course.slug} coupons={coupons} />
          ) : null
        }
        team={
          <div id="course-team" className="scroll-mt-24">
            <CourseTeamPanel courseId={course.id} courseSlug={course.slug} team={team} />
          </div>
        }
        transfer={
          showTransferPanel && transfer ? (
            <CourseTransferPanel
              courseId={course.id}
              courseSlug={course.slug}
              options={transfer}
            />
          ) : null
        }
        zipUpdate={
          course.zipImportEnabled ? (
            <CourseZipUpdate courseId={course.id} courseTitle={course.title} />
          ) : null
        }
        lifecycle={
          <CourseManagementMenu
            course={{
              id: course.id,
              title: course.title,
              status: course.status,
              enrollmentCount: course.enrollmentCount,
            }}
            chapterCount={course.chapterCount}
          />
        }
      />
    </div>
  );
}
