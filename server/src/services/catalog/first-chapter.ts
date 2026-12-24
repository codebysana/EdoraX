import type { FirstChapterView } from "../../types/first-chapter.js";
import { applyTokens, contentTokenValues } from "../../shared/lib/content-tokens.js";
import { resolveCourseFamily } from "../../shared/lib/course-tracks.js";
import { prisma } from "../../db/prisma.js";
import { NotFoundError } from "../../utils/errors.js";
import { applyModuleVersions, readReleaseContent, variantForRelease, type ReleaseModule } from "../courses/releases.js";

// The first chapter of every published, public course is open to everyone, with no account.
// This file is the only place that decides which chapter that is. Everything else in a course
// still needs an enrollment.

type FirstChapter = { id: string; slug: string; title: string; order: number; estimatedMinutes: number | null; moduleOrder: number };
type ModuleWithChapters = {
  order: number;
  chapters: Array<{ id: string; slug: string; title: string; order: number; estimatedMinutes: number | null; readerMode: string }>;
};
type CourseSource = { id: string; familySlug: string | null; variantFamily: unknown; activeReleaseId: string | null };

/** The first chapter to read. A quiz chapter needs a learner, so it is never the open one. */
export function pickFirstChapter(modules: readonly ModuleWithChapters[]): FirstChapter | null {
  for (const module of modules) {
    const chapter = module.chapters.find((item) => item.readerMode !== "QUIZ");
    if (chapter) {
      const { id, slug, title, order, estimatedMinutes } = chapter;
      return { id, slug, title, order, estimatedMinutes, moduleOrder: module.order };
    }
  }
  return null;
}

/** Pass `releaseModules` when the caller has already read the active release. */
export async function firstChapterOf(course: CourseSource, releaseModules?: ReleaseModule[]): Promise<FirstChapter | null> {
  if (releaseModules) return pickFirstChapter(applyModuleVersions(releaseModules, {}));
  if (course.activeReleaseId) {
    const release = await prisma.courseRelease.findUnique({ where: { id: course.activeReleaseId }, select: { content: true } });
    const variants = release ? readReleaseContent(release.content)?.variants : undefined;
    const modules = variants?.[variantForRelease(resolveCourseFamily(course.familySlug, course.variantFamily), null)] ?? variants?.default;
    if (modules) return pickFirstChapter(applyModuleVersions(modules, {}));
  }
  return pickFirstChapter(
    await prisma.module.findMany({
      where: { courseId: course.id, archivedAt: null },
      orderBy: { order: "asc" },
      select: {
        order: true,
        chapters: {
          where: { archivedAt: null, publishedAt: { not: null } },
          orderBy: { order: "asc" },
          select: { id: true, slug: true, title: true, order: true, estimatedMinutes: true, readerMode: true },
        },
      },
    }),
  );
}

/** True when this chapter is the open one: the course is published and public, and it is its first chapter. */
export async function isOpenFirstChapter(courseId: string, chapterId: string): Promise<boolean> {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, status: true, visibility: true, familySlug: true, variantFamily: true, activeReleaseId: true },
  });
  if (!course || course.status !== "PUBLISHED" || course.visibility !== "PUBLIC") return false;
  return (await firstChapterOf(course))?.id === chapterId;
}

const pad = (n: number) => String(n).padStart(2, "0");

export async function loadFirstChapter(courseSlug: string): Promise<FirstChapterView> {
  const course = await prisma.course.findUnique({
    where: { slug: courseSlug },
    select: { id: true, slug: true, title: true, status: true, visibility: true, pricingType: true, priceCents: true, currency: true, familySlug: true, variantFamily: true, activeReleaseId: true },
  });
  if (!course || course.status !== "PUBLISHED" || course.visibility !== "PUBLIC") throw new NotFoundError("Course not found");
  const first = await firstChapterOf(course);
  const content = first ? await prisma.chapter.findUnique({ where: { id: first.id }, select: { compiled: true, source: true } }) : null;
  if (!first || !content) throw new NotFoundError("Chapter not found");
  return {
    course: { slug: course.slug, title: course.title, pricingType: course.pricingType, priceCents: course.priceCents, currency: course.currency },
    chapter: { slug: first.slug, title: first.title, lessonLabel: `${pad(first.moduleOrder)}.${pad(first.order)}`, estimatedMinutes: first.estimatedMinutes },
    source: applyTokens(content.compiled ?? content.source, contentTokenValues(resolveCourseFamily(course.familySlug, course.variantFamily), null)),
  };
}
