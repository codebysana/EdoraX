// The wire contract of the open first chapter. The API and the website each keep a copy (server/src/types
// and frontend/src/lib): a change in src/shared would publish a new desktop app, which does not use this.

import type { CatalogCourseDetail } from "../shared/api/catalog.js";

/** The chapter anyone can read without an account. Null for a course inside an organization, or with no chapter to read. */
export type FirstChapterLink = { id: string; slug: string; title: string; estimatedMinutes: number | null } | null;

/** GET /api/v1/catalog/:courseSlug, which names the open chapter as well. */
export type CatalogCourseWithFirstChapter = CatalogCourseDetail & { firstChapter: FirstChapterLink };

/** GET /api/v1/catalog/:courseSlug/first-chapter: the open chapter, for a visitor with no account. */
export type FirstChapterView = {
  course: Pick<CatalogCourseDetail, "slug" | "title" | "pricingType" | "priceCents" | "currency">;
  chapter: { slug: string; title: string; lessonLabel: string; estimatedMinutes: number | null };
  /** Raw MDX (compiled when available). The web app renders it. */
  source: string;
};
