import { redirect } from "next/navigation";
import { requireTeachSurface } from "@/server/auth/guards";

/**
 * Legacy `/courses/[slug]/integrity` URL redirects to All learners, where quiz
 * integrity signals are surfaced inline on each learner and inside their progress.
 */
export default async function CourseIntegrityRedirectPage({
  params,
}: {
  params: Promise<{ courseSlug: string }>;
}) {
  const { courseSlug } = await params;
  await requireTeachSurface();
  redirect(`/courses/${encodeURIComponent(courseSlug)}/mentees`);
}
