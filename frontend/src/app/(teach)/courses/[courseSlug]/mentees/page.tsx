import type { CourseMenteesView } from "@/shared/api/teach";
import { requireTeachSurface } from "@/server/auth/guards";
import { nowMs } from "@/server/time";
import { serverApiFetchCourse } from "@/lib/course-fetch";
import { TeachIcon } from "@/components/teach/teach-icons";
import { MenteesHeader } from "@/components/teach/mentees/mentees-header";
import { CohortSummary } from "@/components/teach/mentees/cohort-summary";
import { LearnerList } from "@/components/teach/mentees/learner-list";
import { LearnerListToolbar } from "@/components/teach/mentees/learner-list-toolbar";
import { listSearch, type ListParams } from "@/components/teach/mentees/list-href";
import { readListParams } from "@/components/teach/mentees/read-list-params";

type Search = Record<string, string | string[] | undefined>;

export default async function CourseMenteesPage({
  params,
  searchParams,
}: {
  params: Promise<{ courseSlug: string }>;
  searchParams: Promise<Search>;
}) {
  const { courseSlug } = await params;
  const query = await searchParams;
  await requireTeachSurface();

  const requested = readListParams(query);
  const basePath = `/courses/${encodeURIComponent(courseSlug)}/mentees`;

  const view = await serverApiFetchCourse<CourseMenteesView>(
    `/api/v1/teach/courses/${encodeURIComponent(courseSlug)}/mentees?${listSearch({ ...requested, courseId: null })}`
  );

  const list = view.list;
  const listParams: ListParams = list ? list.query : requested;

  return (
    <div className="w-full space-y-6 pb-16">
      <MenteesHeader view={view} />
      <CohortSummary summary={view.summary} facets={list?.facets} />
      {view.summary.total === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed bg-card/50 px-6 py-16 text-center">
          <span className="grid size-12 place-items-center rounded-xl border bg-background text-muted-foreground">
            <TeachIcon name="learners" className="size-5" />
          </span>
          <h2 className="mt-4 text-base font-semibold">No learners enrolled</h2>
          <p className="mt-1 max-w-sm text-sm leading-6 text-muted-foreground">
            {view.course.status === "PUBLISHED"
              ? "Click Invite learners above to assign accounts or share an enrollment link."
              : "Publish this course before inviting learners."}
          </p>
        </div>
      ) : list ? (
        <section aria-label="Learner roster" className="space-y-3">
          <LearnerListToolbar basePath={basePath} params={listParams} facets={list.facets} />
          <LearnerList
            key={listSearch(listParams)}
            list={list}
            basePath={basePath}
            params={listParams}
            now={nowMs()}
            showCourse={false}
            fallbackCourse={view.course.title}
            courseSlug={courseSlug}
          />
        </section>
      ) : (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          The learner list needs the latest API. Reload in a minute.
        </p>
      )}
    </div>
  );
}
