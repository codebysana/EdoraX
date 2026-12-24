import type { Metadata } from "next";
import Link from "next/link";
import type { CatalogCourseWithFirstChapter as CatalogCourseDetail } from "@/lib/first-chapter";
import { getSessionUser } from "@/server/auth/guards";
import { cn } from "@/lib/utils";
import { SITE_SHARE_IMAGE, SITE_URL } from "@/lib/site";
import { fitDescription } from "@/lib/seo";
import { serverApiFetch, serverApiFetchOrNotFound } from "@/lib/api-server";
import { selfEnrollInCourseAction } from "@/server/actions/enroll";
import { CourseCover } from "@/components/learn/course-cover";
import { aiKeyNote, courseAuthor, coursePrice, descriptionWithoutAuthor, enrollLabel as enrollLabelFor, isFreeCourse, prerequisites } from "@/lib/course-facts";
import { legalPath, publishedLegalPages } from "@/lib/legal";
import { buttonVariants } from "@/components/ui/button";
import { PendingSubmitButton } from "@/components/ui/pending-submit-button";
import { CourseProjectShowcase } from "@/components/learn/course-project-showcase";
import { CourseRoadmap } from "@/components/learn/course-roadmap";
import { CourseReviews, type CourseReviewsView } from "@/components/learn/course-reviews";
import { StarRating } from "@/components/learn/star-rating";

async function loadCourse(courseSlug: string) {
  return serverApiFetchOrNotFound<CatalogCourseDetail>(`/api/v1/catalog/${encodeURIComponent(courseSlug)}`);
}

async function loadReviews(courseSlug: string): Promise<CourseReviewsView | null> {
  try {
    return await serverApiFetch<CourseReviewsView>(
      `/api/v1/catalog/${encodeURIComponent(courseSlug)}/reviews?page=1&pageSize=4`
    );
  } catch {
    return null;
  }
}

/** A 120 to 160 character description from the course data, for search results and share previews. */
function courseMetaDescription(course: CatalogCourseDetail): string {
  const size = course.estimatedHours ? `${course.chapterCount} short chapters, about ${course.estimatedHours} hours.` : `${course.chapterCount} short chapters.`;
  const price = !isFreeCourse(course) ? "Read, play, listen and prove it on Edorax." : "Free on Edorax: read, play, listen and prove it.";
  return fitDescription(course.description ?? course.projectGoal, [size, price, "Built for phones and slow connections."]);
}

export async function generateMetadata({ params }: { params: Promise<{ courseSlug: string }> }): Promise<Metadata> {
  const { courseSlug } = await params;
  const course = await loadCourse(courseSlug);
  const description = courseMetaDescription(course);
  return {
    title: course.title,
    description,
    alternates: { canonical: `/catalog/${course.slug}` },
    openGraph: { type: "website", title: course.title, description, url: `/catalog/${course.slug}`, images: [course.coverUrl ?? SITE_SHARE_IMAGE] },
  };
}

// Inline JSON must not contain a raw "<" (it could close the script tag); JSON accepts the escaped form.
const LT_ESCAPE = String.fromCharCode(92) + "u003c";

/** Google's Course + BreadcrumbList markup with rating and educational level metadata when present. */
function courseJsonLd(course: CatalogCourseDetail) {
  const courseUrl = `${SITE_URL}/catalog/${encodeURIComponent(course.slug)}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Course",
        name: course.title,
        description: course.description ?? course.title,
        url: courseUrl,
        provider: { "@type": "Organization", name: "Edorax", sameAs: SITE_URL },
        ...(course.difficulty ? { educationalLevel: course.difficulty } : {}),
        ...(course.ratingCount > 0 && course.ratingAverage !== null
          ? {
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: Number(course.ratingAverage.toFixed(1)),
                reviewCount: course.ratingCount,
                bestRating: 5,
                worstRating: 1,
              },
            }
          : {}),
        offers: {
          "@type": "Offer",
          category: course.pricingType === "PAID" ? "Paid" : "Free",
          price: course.pricingType === "PAID" ? course.priceCents / 100 : 0,
          priceCurrency: course.currency.toUpperCase(),
        },
        hasCourseInstance: { "@type": "CourseInstance", courseMode: "Online", courseWorkload: course.estimatedHours ? `PT${course.estimatedHours}H` : undefined },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "Courses", item: `${SITE_URL}/catalog` },
          { "@type": "ListItem", position: 3, name: course.title, item: courseUrl },
        ],
      },
    ],
  };
}

export default async function CatalogCoursePage({
  params,
}: {
  params: Promise<{ courseSlug: string }>;
}) {
  const { courseSlug } = await params;
  const user = await getSessionUser();
  const course = await loadCourse(courseSlug);
  const reviews = await loadReviews(course.slug);
  const hasAccess = course.access === "active";
  const needsPayment = course.access === "payment_required";
  // Visitors sign up first and land straight in the course (see app/enroll); learners enroll in one
  // click and open the first lesson.
  const free = isFreeCourse(course);
  const enrollPath = free ? `/enroll/${course.slug}` : `/courses/${course.slug}/checkout`;
  const price = coursePrice(course);
  const enrollLabel = enrollLabelFor(course);
  const knowFirst = prerequisites(course.description);
  const author = courseAuthor(course);
  const keyNote = aiKeyNote(course.description);
  const legal = publishedLegalPages();
  const facts = [
    { label: "Price", value: free ? "Free" : `${price}, paid once` },
    ...(course.difficulty ? [{ label: "Level", value: course.difficulty }] : []),
    ...(course.estimatedHours ? [{ label: "Length", value: `About ${course.estimatedHours} hours` }] : []),
    { label: "Included", value: `${course.chapterCount} chapters in ${course.moduleCount} modules, with quizzes and a certificate` },
  ];

  const enrollActions = (
    <>
      {hasAccess ? (
        <Link href={`/courses/${course.slug}?start=1`} className={buttonVariants({ size: "lg" })}>
          Go to course
        </Link>
      ) : needsPayment ? (
        <Link href={`/courses/${course.slug}/checkout`} className={buttonVariants({ size: "lg" })}>Continue enrollment</Link>
      ) : !free ? !user ? (
        <Link href={`/signup?redirectTo=${encodeURIComponent(enrollPath)}`} className={buttonVariants({ size: "lg" })}>{enrollLabel}</Link>
      ) : (
        <Link href={enrollPath} className={buttonVariants({ size: "lg" })}>{enrollLabel}</Link>
      ) : !user ? (
        <Link href={`/signup?redirectTo=${encodeURIComponent(enrollPath)}`} className={buttonVariants({ size: "lg" })}>
          {enrollLabel}
        </Link>
      ) : (
        <form action={selfEnrollInCourseAction}>
          <input type="hidden" name="courseId" value={course.id} />
          <input type="hidden" name="courseSlug" value={course.slug} />
          <input type="hidden" name="returnTo" value={`/courses/${course.slug}?start=1`} />
          <PendingSubmitButton size="lg" pendingLabel="Enrolling…" className="h-10 px-4">
            {enrollLabel}
          </PendingSubmitButton>
        </form>
      )}
    </>
  );

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-7 sm:px-6 sm:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(courseJsonLd(course)).replace(/</g, LT_ESCAPE) }} />
      <Link href="/catalog" className="text-sm text-muted-foreground hover:text-foreground">
        ← Catalog
      </Link>

      {/* The facts people choose a course by sit beside the title, and the cover stays small. */}
      <header className="mt-4 grid gap-6 rounded-2xl border bg-card p-5 sm:p-8 md:grid-cols-[minmax(0,1fr)_minmax(0,19rem)] md:gap-10">
        <div className="min-w-0">
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight sm:text-4xl">{course.title}</h1>
          <p className="mt-2 text-base text-muted-foreground">{author ? `By ${author}${course.instructorName && course.instructorName !== author ? `, ${course.instructorName}` : ""}` : "Instructor-led course"}</p>
          {course.ratingCount > 0 && course.ratingAverage != null ? (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <StarRating value={course.ratingAverage} size={16} />
              <span className="font-medium text-foreground">{course.ratingAverage.toFixed(1)}</span>
              <span>
                ({course.ratingCount} rating{course.ratingCount === 1 ? "" : "s"})
              </span>
            </div>
          ) : null}

          <dl className="mt-5 grid gap-x-6 gap-y-3 text-base sm:grid-cols-2">
            {facts.map((fact) => (
              <div key={fact.label} className={fact.label === "Included" ? "sm:col-span-2" : undefined}>
                <dt className="text-sm font-bold text-muted-foreground">{fact.label}</dt>
                <dd className={fact.label === "Price" ? "text-2xl font-bold" : undefined}>{fact.value}</dd>
              </div>
            ))}
            {knowFirst ? (
              <div className="sm:col-span-2">
                <dt className="text-sm font-bold text-muted-foreground">Before you start</dt>
                <dd>{knowFirst}</dd>
              </div>
            ) : null}
            {keyNote ? (
              <div className="border-l-4 border-brand-yellow bg-muted/50 px-4 py-3 sm:col-span-2" data-testid="course-ai-key">
                <dt className="text-sm font-bold">You need for one part</dt>
                <dd>{keyNote}</dd>
              </div>
            ) : null}
          </dl>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="hidden sm:block">{enrollActions}</div>
            {course.firstChapter && !hasAccess ? (
              <Link href={`/catalog/${course.slug}/first-chapter`} className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>
                Read chapter 1 free
              </Link>
            ) : null}
          </div>
          {!user ? (
            <p className="mt-4 text-sm text-muted-foreground">
              Have an account?{" "}
              <Link href={`/login?redirectTo=${encodeURIComponent(enrollPath)}`} className="font-bold text-primary underline underline-offset-4">
                {free ? "Sign in to start" : "Sign in to enroll"}
              </Link>
            </p>
          ) : null}
          {legal.length > 0 && !free ? (
            <p className="mt-2 flex flex-wrap gap-x-4 text-sm text-muted-foreground">
              {legal.map((page) => (
                <Link key={page.slug} href={legalPath(page.slug)} className="underline underline-offset-4">
                  {page.name}
                </Link>
              ))}
            </p>
          ) : null}
        </div>
        <CourseCover coverUrl={course.coverUrl} title={course.title} aspect="video" className="order-first self-start rounded-lg max-md:hidden md:order-none" />
      </header>

      {course.description ? (
        <section aria-labelledby="course-about" className="mt-6 rounded-2xl border bg-card p-5 sm:p-8">
          <h2 id="course-about" className="text-xl font-semibold tracking-tight">
            About this course
          </h2>
          <p className="mt-2 max-w-3xl text-base leading-7 text-muted-foreground">{descriptionWithoutAuthor(course.description)}</p>
        </section>
      ) : null}

      <div className="mt-6">
        <CourseProjectShowcase courseSlug={course.slug} />
      </div>

      {course.slug === "multi-vendor-marketplace" ? <div className="mt-6"><CourseRoadmap modules={course.modules} /></div> : null}

      {course.slug !== "multi-vendor-marketplace" && course.modules.some((module) => module.chapters.length > 0) ? (
        <section className="mt-6 overflow-hidden rounded-2xl border bg-card">
          <div className="p-5 sm:p-7">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Explore the syllabus</p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight">Course curriculum</h2>
            <p className="mt-1 text-sm text-muted-foreground">{course.moduleCount} modules · {course.chapterCount} lessons. Open a module to see its lesson list.</p>
          </div>
          <div className="border-t">
            {course.modules.map((module) => module.chapters.length === 0 ? null : (
              <details key={module.id} className="group border-b last:border-b-0">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 hover:bg-muted/25 sm:px-7 [&::-webkit-details-marker]:hidden">
                  <span className="flex min-w-0 items-center gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-lg border bg-muted/30 font-mono text-xs text-muted-foreground">{String(module.order).padStart(2, "0")}</span><span className="min-w-0"><span className="block text-base font-semibold leading-snug">{module.title}</span><span className="mt-0.5 block text-xs text-muted-foreground">{module.chapters.length} lessons</span></span></span>
                  <span className="text-xs text-muted-foreground group-open:hidden">View lessons</span><span className="hidden text-xs text-muted-foreground group-open:inline">Hide lessons</span>
                </summary>
                <ol className="divide-y border-t bg-muted/10 px-5 sm:px-7">
                  {module.chapters.map((chapter) => <li key={chapter.id} className="flex items-center justify-between gap-3 py-3 text-sm"><span className="min-w-0"><span className="mr-2 font-mono text-xs text-muted-foreground">{String(module.order).padStart(2, "0")}.{String(chapter.order).padStart(2, "0")}</span>{!hasAccess && chapter.id === course.firstChapter?.id ? <Link href={`/catalog/${course.slug}/first-chapter`} className="font-bold text-primary underline underline-offset-4">{chapter.title} (free to read)</Link> : chapter.title}</span>{chapter.estimatedMinutes ? <span className="shrink-0 text-xs text-muted-foreground">{chapter.estimatedMinutes} min</span> : null}</li>)}
                </ol>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      {course.projectGoal ? (
        <section className="mt-6 rounded-xl border bg-muted/20 p-4 text-sm">
          <p className="font-medium text-foreground">What you&apos;ll build</p>
          <p className="mt-1 text-muted-foreground">{course.projectGoal}</p>
        </section>
      ) : null}

      {/* Last block of the page. Four preview cards come from the server; the pop-up loads the rest from the API. */}
      <CourseReviews courseSlug={course.slug} initial={reviews} />

      {/* On phones one slim row stays in reach: the price and the button. Signed-in learners have the tab bar (4rem plus the safe area) under it. */}
      <div
        className={cn(
          "sticky z-10 -mx-4 mt-8 flex items-center justify-between gap-3 border-t bg-card px-4 py-2 sm:hidden",
          user ? "bottom-[calc(4rem+env(safe-area-inset-bottom))]" : "bottom-0 pb-[calc(0.5rem+env(safe-area-inset-bottom))]"
        )}
      >
        <p className="min-w-0 text-lg font-bold">{hasAccess ? "You are enrolled" : price}</p>
        <div className="shrink-0">{enrollActions}</div>
      </div>
    </div>
  );
}
