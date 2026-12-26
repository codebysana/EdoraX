import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Headphones } from "lucide-react";
import { VideoComponent } from "@/blocks/video/Component";
import { READER_ARTICLE } from "@/components/learn/reader-article";
import { VisitorChapterProvider } from "@/components/learn/visitor-chapter";
import { buttonVariants } from "@/components/ui/button";
import { serverApiFetch, serverApiFetchOrNotFound } from "@/lib/api-server";
import { enrollLabel, isFreeCourse } from "@/lib/course-facts";
import type { CatalogCourseWithFirstChapter, FirstChapterView } from "@/lib/first-chapter";
import { loadChapterNarration } from "@/lib/narration";
import { formatListenMinutes, formatMegabytes } from "@/lib/narration-format";
import { fitDescription } from "@/lib/seo";
import { SITE_SHARE_IMAGE } from "@/lib/site";
import { ChapterMdx } from "@/mdx/compile";
import { extractLeadChapterVideo } from "@/mdx/extract-lead-video";
import { getSessionUser } from "@/server/auth/guards";

// The first chapter of a course, open to everyone with no account. The API serves only that
// chapter here, so no address of this page can open another one. Answers are checked, not saved.

type Params = Promise<{ courseSlug: string }>;

const loadChapter = cache(async (slug: string) => {
  const view = await serverApiFetch<FirstChapterView | null>(`/api/v1/catalog/${encodeURIComponent(slug)}/first-chapter`, { token: null, revalidate: 300 });
  // Null: no such course, or its first chapter is not open (any more).
  return view ?? notFound();
});

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { course, chapter } = await loadChapter((await params).courseSlug);
  const path = `/catalog/${course.slug}/first-chapter`;
  const title = `${chapter.title} · ${course.title.split(":")[0]!.trim()}`;
  const description = fitDescription(`Read the first chapter of ${course.title} free, with no account.`, ["Read it, play with it and check your answers.", "Built for phones and slow connections."]);
  return { title, description, alternates: { canonical: path }, openGraph: { title, description, url: path, images: [SITE_SHARE_IMAGE] } };
}

export default async function FirstChapterPage({ params }: { params: Params }) {
  const { courseSlug } = await params;
  const [{ course, chapter, source }, user] = await Promise.all([loadChapter(courseSlug), getSessionUser()]);
  if (user) {
    // Somebody who has the course reads it in the course, where the answers count. The course page
    // knows their own version of the first module, so they go there and not to this chapter.
    const mine = await serverApiFetchOrNotFound<CatalogCourseWithFirstChapter>(`/api/v1/catalog/${encodeURIComponent(course.slug)}`);
    if (mine.access === "active") redirect(`/courses/${course.slug}`);
  }

  const free = isFreeCourse(course);
  const target = free ? `/enroll/${course.slug}` : `/courses/${course.slug}/checkout`;
  const enrollHref = user ? target : `/signup?redirectTo=${encodeURIComponent(target)}`;
  const label = enrollLabel(course);
  const { leadVideo, bodySource } = extractLeadChapterVideo(source);
  const narration = await loadChapterNarration(course.slug, chapter.slug);

  return (
    <div className="mx-auto w-full max-w-[44rem] px-4 py-7 sm:px-6 sm:py-10">
      <Link href={`/catalog/${course.slug}`} className="inline-flex min-h-11 items-center text-base text-muted-foreground outline-none hover:text-foreground focus-visible:outline-3 focus-visible:outline-focus">
        ← {course.title}
      </Link>
      <header className="mt-2">
        <p className="text-sm font-bold uppercase tracking-wide text-primary">Chapter 1, free to read</p>
        <h1 className="mt-2 text-[32px] leading-tight tracking-[-0.035em] sm:text-[40px]">{chapter.title}</h1>
        <p className="mt-3 text-base text-muted-foreground">
          {chapter.estimatedMinutes ? `About ${chapter.estimatedMinutes} minutes. ` : ""}No account needed. We check your answers but do not save them.
        </p>
      </header>

      {leadVideo ? (
        <div className="mt-8">
          <VideoComponent {...leadVideo} variant="hero" />
        </div>
      ) : null}

      {narration ? (
        <div className="mt-8 border border-border bg-card p-4">
          <p className="flex items-center gap-2 text-base font-bold">
            <Headphones aria-hidden className="size-5 text-primary" />
            Listen to this chapter
            <span className="text-sm font-normal text-muted-foreground">
              {formatListenMinutes(narration.minutes)}, {formatMegabytes(narration.bytes)}
            </span>
          </p>
          {/* Nothing is downloaded until someone presses play. */}
          <audio controls preload="none" src={narration.src} className="mt-3 w-full" aria-label={`Listen to ${chapter.title}`} />
        </div>
      ) : null}

      <VisitorChapterProvider enrollHref={enrollHref} enrollLabel={label}>
        <article className={`${READER_ARTICLE} mt-10`}>
          <ChapterMdx source={bodySource} courseLabMode />
        </article>
      </VisitorChapterProvider>

      <section aria-labelledby="keep-going" className="mt-14 border-2 border-primary bg-card p-6 sm:p-8">
        <h2 id="keep-going" className="text-2xl tracking-[-0.02em]">
          Want the next chapter?
        </h2>
        <p className="mt-2 text-base text-muted-foreground">
          {free ? "The whole course is free. You need an account, so we can save your place and your answers." : "You pay once for the whole course, with no subscription. Your place and your answers are saved."}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href={enrollHref} className={buttonVariants({ size: "lg" })}>
            {label}
          </Link>
          <Link href={`/catalog/${course.slug}`} className="inline-flex min-h-14 items-center px-2 text-base font-bold text-primary underline underline-offset-4 outline-none focus-visible:outline-3 focus-visible:outline-focus">
            See the whole course
          </Link>
        </div>
      </section>
    </div>
  );
}
