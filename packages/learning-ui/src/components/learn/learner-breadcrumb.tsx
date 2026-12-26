import { ArrowLeft } from "lucide-react";
import { CourseLink as Link } from "./course-navigation";

export function LearnerBreadcrumb({
  courseSlug,
  courseTitle,
  chapterTitle,
}: {
  courseSlug?: string;
  courseTitle?: string;
  chapterTitle?: string;
}) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
      {/* A course page has no menu on a phone, so this is the way out: 44px tall for a thumb, with no extra space around it. */}
      <Link href="/my-courses" className="-my-3 inline-flex min-h-11 items-center gap-1.5 font-medium transition-colors hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        My learning
      </Link>
      {courseTitle ? (
        <>
          <span aria-hidden>/</span>
          {courseSlug && chapterTitle ? (
            <Link href={`/courses/${courseSlug}`} className="transition-colors hover:text-foreground">
              {courseTitle}
            </Link>
          ) : (
            <span className="text-foreground">{courseTitle}</span>
          )}
        </>
      ) : null}
      {chapterTitle ? (
        <>
          <span aria-hidden>/</span>
          <span className="text-foreground">{chapterTitle}</span>
        </>
      ) : null}
    </nav>
  );
}
