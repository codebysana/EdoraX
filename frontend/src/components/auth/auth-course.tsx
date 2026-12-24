import { getHomeCatalog } from "@/lib/home-catalog";
import { coursePrice, courseSlugFromPath, isFreeCourse } from "@/lib/course-facts";

/** On the sign-up and login pages: the course the person is joining, its price, and what comes next. */
export async function AuthCourse({ redirectTo, action }: { redirectTo?: string | null; action: "signup" | "login" }) {
  const slug = courseSlugFromPath(redirectTo);
  if (!slug) return null;
  const course = (await getHomeCatalog()).find((item) => item.slug === slug);
  if (!course) return null;
  const free = isFreeCourse(course);
  const joining = /^\/(enroll|courses)\//.test(redirectTo ?? "");
  const first = action === "signup" ? "Create your account" : "Sign in";
  return (
    <section aria-label="Your course" className="mb-6 border-2 border-border bg-card px-4 py-3" data-testid="auth-course">
      <div className="flex items-start justify-between gap-4">
        <p className="min-w-0 text-base font-bold leading-snug">{course.title}</p>
        <p className="shrink-0 text-base font-bold">{coursePrice(course)}</p>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        {!joining
          ? `Next: ${first.toLowerCase()}, and you come back to this course.`
          : free
            ? `Next: ${first.toLowerCase()}, then start the first chapter. Nothing to pay.`
            : action === "signup"
              ? `Next: create your account, then pay ${coursePrice(course)} once. You pay nothing on this page.`
              : `Next: sign in. If you do not have this course yet, you pay ${coursePrice(course)} once.`}
      </p>
    </section>
  );
}
