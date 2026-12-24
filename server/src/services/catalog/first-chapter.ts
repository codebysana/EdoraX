import type { FirstChapterView } from "../../types/first-chapter.js";
import { applyTokens, contentTokenValues } from "../../shared/lib/content-tokens.js";
import { resolveCourseFamily } from "../../shared/lib/course-tracks.js";
import { prisma } from "../../db/prisma.js";
import { publicChapterSource } from "./public-source.js";
import { applyModuleVersions, readReleaseContent, resolveVariantInRelease } from "../courses/releases.js";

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

/** From the active release, the way a new learner gets it; from the live rows while a course has none. */
export async function firstChapterOf(course: CourseSource): Promise<FirstChapter | null> {
  const release = course.activeReleaseId
    ? await prisma.courseRelease.findUnique({ where: { id: course.activeReleaseId }, select: { content: true } })
    : null;
  const content = release ? readReleaseContent(release.content) : null;
  if (content?.variants && Object.keys(content.variants).length > 0) {
    const variant = resolveVariantInRelease(content, resolveCourseFamily(course.familySlug, course.variantFamily), null);
    return pickFirstChapter(applyModuleVersions(content.variants[variant]!, {}));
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

/**
 * Null when there is nothing open to read: no such course, a draft, a course inside an organization,
 * or a chapter that was taken down. The website keeps this answer for a few minutes, and a null
 * replaces a chapter it kept earlier. An error would not.
 */
export async function loadFirstChapter(courseSlug: string): Promise<FirstChapterView | null> {
  const course = await prisma.course.findUnique({
    where: { slug: courseSlug },
    select: { id: true, slug: true, title: true, status: true, visibility: true, pricingType: true, priceCents: true, currency: true, familySlug: true, variantFamily: true, activeReleaseId: true },
  });
  if (!course || course.status !== "PUBLISHED" || course.visibility !== "PUBLIC") return null;
  const first = await firstChapterOf(course);
  const content = first
    ? await prisma.chapter.findFirst({ where: { id: first.id, archivedAt: null, publishedAt: { not: null } }, select: { compiled: true, source: true } })
    : null;
  const source = content ? publicChapterSource(content.compiled ?? content.source) : null;
  if (!first || source === null) return null;
  return {
    course: { slug: course.slug, title: course.title, pricingType: course.pricingType, priceCents: course.priceCents, currency: course.currency },
    chapter: { slug: first.slug, title: first.title, lessonLabel: `${pad(first.moduleOrder)}.${pad(first.order)}`, estimatedMinutes: first.estimatedMinutes },
    source: applyTokens(source, contentTokenValues(resolveCourseFamily(course.familySlug, course.variantFamily), null)),
  };
}

/** True when the open first chapter of the course shows this uploaded picture. */
export async function openChapterShows(courseId: string, filename: string): Promise<boolean> {
  const course = await prisma.course.findUnique({ where: { id: courseId }, select: { slug: true } });
  const view = course ? await loadFirstChapter(course.slug) : null;
  return Boolean(view?.source.includes(`/media/courses/${courseId}/content/${filename}`));
}
