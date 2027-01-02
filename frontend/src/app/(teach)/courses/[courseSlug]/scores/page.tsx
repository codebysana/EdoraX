import { redirect } from "next/navigation";
import { requireTeachSurface } from "@/server/auth/guards";

/**
 * Legacy `/courses/[slug]/scores` URL redirects to the Learner ratings tab
 * inside Where learners struggle so shared bookmarks keep working cleanly.
 */
export default async function CourseLearnerScoresRedirectPage({
  params,
  searchParams,
}: {
  params: Promise<{ courseSlug: string }>;
  searchParams: Promise<{ chapters?: string }>;
}) {
  const { courseSlug } = await params;
  const { chapters } = await searchParams;
  await requireTeachSurface();
  const suffix = chapters === "worst" ? "&chapters=worst" : "";
  redirect(`/courses/${encodeURIComponent(courseSlug)}/diagnostics?tab=ratings${suffix}`);
}
