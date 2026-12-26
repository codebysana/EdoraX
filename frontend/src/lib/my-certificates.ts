import "server-only";
import { serverApiFetch } from "@/lib/api-server";
import type { MenteeDashboardViewModel } from "@/shared/api/learner";
import type { MyCertificateListItem, MyCertificateState } from "@/shared/lib/certificates";

/** Courses the learner has finished, archived ones too. A course that gained lessons later still counts. */
async function finishedCourseSlugs(): Promise<string[]> {
  const { courses, archivedCourses = [] } = await serverApiFetch<MenteeDashboardViewModel>("/api/v1/learner/dashboard");
  return [...courses, ...archivedCourses]
    .filter((course) => course.percentComplete >= 100 || course.enrollmentStatus === "COMPLETED")
    .map((course) => course.slug);
}

/**
 * The learner's certificates, newest first. Someone who finished a course before it offered a
 * certificate has earned one that does not exist yet. The API creates it when asked for that course's
 * certificate, without an email for an old completion, so ask once for each finished course without one.
 */
export async function loadMyCertificates(): Promise<MyCertificateListItem[]> {
  const [{ certificates }, finished] = await Promise.all([
    serverApiFetch<{ certificates: MyCertificateListItem[] }>("/api/v1/certificates/mine"),
    finishedCourseSlugs().catch(() => []),
  ]);
  const listed = new Set(certificates.map((certificate) => certificate.courseSlug));
  const created = await Promise.all(
    finished
      .filter((slug) => !listed.has(slug))
      .map((slug) =>
        serverApiFetch<MyCertificateState>(`/api/v1/courses/${encodeURIComponent(slug)}/certificate`)
          .then(({ certificate }) => (certificate ? [{ ...certificate, courseSlug: slug }] : []))
          .catch(() => []),
      ),
  );
  // Use these answers instead of asking for the list again: Next.js answers a repeated GET in the
  // same render from memory, so a second request would return the old list.
  return [...created.flat(), ...certificates];
}
