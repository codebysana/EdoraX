import { enrollmentLabel } from "@buildment/learning-ui/components/learn/enrollment-badge";
import type { Metadata } from "next";
import { SITE_SHARE_IMAGE } from "@/lib/site";
import type { CatalogCourseSummary } from "@/shared/api/catalog";
import { COURSE_CATEGORIES, type CourseCategory } from "@/shared/domain/enums";
import { getSessionUser } from "@/server/auth/guards";
import { serverApiFetch } from "@/lib/api-server";
import { COURSE_CATEGORY_INFO, categoryFromParam } from "@/lib/course-categories";
import { withoutGuidedTracks } from "@/lib/guided-labs";
import { CatalogCourseCard } from "@/components/learn/catalog-course-card";
import { CatalogCategoryTiles } from "@/components/learn/catalog-category-tiles";
import { CatalogFilterForm } from "@/components/learn/catalog-filters";
import { CATALOG_TOPICS, filterCourses, parseCatalogFilters, sortCatalog, topicsForCourse } from "@/lib/catalog-filters";
import { courseAuthor, descriptionWithoutAuthor } from "@/lib/course-facts";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Dot } from "@/components/brand/dot";
import { CatalogWelcome } from "@/components/learn/catalog-welcome";
import { FIELD_OPTIONS, LEVEL_OPTIONS, OCCUPATION_OPTIONS, parseWelcome, recommendCourses, recommendationReason } from "@/lib/first-run";

function CourseGrid({ courses }: { courses: CatalogCourseSummary[] }) {
  return (
    <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {courses.map((course) => {
        const enrolledLabel = enrollmentLabel(course.enrollmentLifecycle);

        return (
          <li key={course.id}>
            <CatalogCourseCard
              slug={course.slug}
              title={course.title}
              description={course.description ? descriptionWithoutAuthor(course.description) : null}
              coverUrl={course.coverUrl}
              difficulty={course.difficulty}
              estimatedHours={course.estimatedHours}
              pricingType={course.pricingType}
              priceCents={course.priceCents}
              currency={course.currency}
              subcategory={course.subcategory}
              instructorName={courseAuthor(course)}
              enrolledLabel={enrolledLabel}
              ratingAverage={course.ratingAverage}
              ratingCount={course.ratingCount}
            />
          </li>
        );
      })}
    </ul>
  );
}

export const metadata: Metadata = {
  title: "Explore courses",
  description: "Explore courses in tech, soft skills, and cloud and DevOps: networking, system design, product sense, communication and more.",
  alternates: { canonical: "/catalog" },
  openGraph: { title: "Courses on Edorax", url: "/catalog", images: [SITE_SHARE_IMAGE] },
};

type CatalogSearch = {
  category?: string;
  q?: string;
  price?: string;
  level?: string;
  topic?: string;
  sort?: string;
  /** Older links used these two. They search for the same words. */
  subcategory?: string;
  tag?: string;
  /** Set by the first-visit questions: show the clean view ranked from the answers below. */
  welcome?: string;
  occupation?: string;
  field?: string;
};

export default async function CatalogPage({ searchParams }: { searchParams: Promise<CatalogSearch> }) {
  const user = await getSessionUser();
  const catalog = await serverApiFetch<{ courses: CatalogCourseSummary[] }>("/api/v1/catalog");
  // Every published course, the free Dev Weekends levels included. They also open from Guided labs.
  const courses = catalog.courses;
  const params = await searchParams;
  const active = categoryFromParam(params.category);
  const filters = parseCatalogFilters(params);
  const matching = sortCatalog(filterCourses(courses, filters), filters.sort);
  const shown = matching.filter((course) => active === null || course.category === active);
  const filtering = Boolean(filters.query || filters.price || filters.level || filters.topic);

  if (params.welcome === "1" && user && courses.length > 0) {
    const answers = parseWelcome(params, active);
    // The levels are a path of their own, so the first recommendation is always a normal course.
    const { main, ranked, area } = recommendCourses(withoutGuidedTracks(courses), answers);
    if (main) {
      const areaLabel = COURSE_CATEGORY_INFO.find((info) => info.value === area)?.label ?? null;
      const rest = ranked.filter((course) => course.id !== main.id).slice(0, 6);
      const summaryChips = [
        OCCUPATION_OPTIONS.find((item) => item.value === answers.occupation)?.label,
        FIELD_OPTIONS.find((item) => item.value === answers.field)?.label,
        areaLabel,
        LEVEL_OPTIONS.find((item) => item.value === answers.level)?.label,
      ].filter((value): value is string => Boolean(value));
      return (
        <CatalogWelcome
          firstName={user.name?.split(" ")[0] ?? null}
          reason={recommendationReason(answers, areaLabel, Boolean(main.projectGoal))}
          main={main}
          more={rest.length}
          areaLabel={areaLabel}
          summaryChips={summaryChips}
        >
          <CourseGrid courses={rest} />
        </CatalogWelcome>
      );
    }
  }

  // The numbers on the category buttons are the courses behind them with the filters in use.
  const counts = Object.fromEntries(COURSE_CATEGORIES.map((category) => [category, 0])) as Record<CourseCategory, number>;
  for (const course of matching) counts[course.category] += 1;

  // "All" shows every category as its own section; filters narrow each section.
  const sections = COURSE_CATEGORY_INFO.filter((category) => active === null || category.value === active)
    .map((category) => ({ ...category, courses: shown.filter((course) => course.category === category.value) }))
    .filter((section) => section.courses.length > 0);
  const levels = ["Beginner", "Medium", "Advanced"].filter((level) => courses.some((course) => course.difficulty === level));
  const topics = CATALOG_TOPICS.filter((topic) => courses.some((course) => topicsForCourse(course).includes(topic.id))).map(({ id, label }) => ({ id, label }));
  const elsewhere = active !== null ? matching.length : 0;
  // With nothing to show, three courses to look at instead: from the chosen category when there is one.
  const suggestions = sortCatalog(courses.filter((course) => active === null || course.category === active), "recommended").slice(0, 3);
  const { category: _category, welcome: _welcome, occupation: _occupation, field: _field, ...kept } = params;
  const everywhereHref = `/catalog?${new URLSearchParams(Object.entries(kept).filter((entry): entry is [string, string] => Boolean(entry[1])))}`;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
      <header>
        <h1 className="text-[32px] leading-tight tracking-[-0.035em] sm:text-[40px]">Explore courses</h1>
        <p className="mt-2 max-w-2xl text-lg text-muted-foreground">
          {user ? "Explore the catalog and find the next course for your learning goals." : "See what is inside any course. You need a free account to start one."}
        </p>
        {courses.length > 0 ? (
          <CatalogFilterForm key={JSON.stringify([params.category, filters])} category={params.category} filters={filters} topics={topics} levels={levels} clearHref={active && params.category ? `/catalog?category=${encodeURIComponent(params.category)}` : "/catalog"} />
        ) : null}
        {courses.length > 0 ? <CatalogCategoryTiles counts={counts} total={matching.length} active={active} query={kept} /> : null}
        {filtering ? (
          <p role="status" className="mt-5 text-base font-bold">
            {shown.length === 1 ? "1 course matches" : `${shown.length} courses match`}
            {filters.query ? ` “${filters.query}”` : " your filters"}
          </p>
        ) : null}
      </header>

      {courses.length === 0 ? (
        <div className="mt-10 flex flex-col items-center border border-border bg-card px-6 py-14 text-center">
          <Dot mood="sleep" size={112} />
          <h2 className="mt-4 text-xl tracking-[-0.02em]">No courses yet</h2>
          <p className="mt-2 max-w-sm text-base text-muted-foreground">New courses show up here when they are published.</p>
        </div>
      ) : shown.length === 0 ? (
        <>
          <div className="mt-5 flex flex-col items-center border border-border bg-card px-6 py-10 text-center" data-testid="catalog-no-match">
            <Dot mood="think" size={96} />
            <h2 className="mt-4 text-xl tracking-[-0.02em]">{filtering ? "No courses match" : "No courses in this category yet"}</h2>
            <p className="mt-2 max-w-md text-base text-muted-foreground">
              {elsewhere > 0
                ? `${elsewhere} ${elsewhere === 1 ? "course matches" : "courses match"} in the other categories.`
                : "Check the spelling, try a wider word such as AI or cloud, or use fewer filters."}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {elsewhere > 0 ? (
                <Link href={everywhereHref} className={buttonVariants()}>
                  Search all categories
                </Link>
              ) : null}
              <Link href="/catalog" className={cn(buttonVariants({ variant: elsewhere > 0 ? "outline" : "default" }))}>
                Clear and show all courses
              </Link>
            </div>
          </div>
          {suggestions.length > 0 ? (
            <section aria-labelledby="catalog-suggestions" className="mt-10">
              <h2 id="catalog-suggestions" className="text-2xl tracking-[-0.02em]">
                You could start with one of these
              </h2>
              <CourseGrid courses={suggestions} />
            </section>
          ) : null}
        </>
      ) : (
        sections.map((section) => (
          <section key={section.value} aria-labelledby={`catalog-${section.param}`} className="mt-10">
            <h2 id={`catalog-${section.param}`} className="text-2xl tracking-[-0.02em]">
              {section.label}
            </h2>
            <p className="mt-1 text-base text-muted-foreground">{section.description}</p>
            <CourseGrid courses={section.courses} />
          </section>
        ))
      )}
    </div>
  );
}
