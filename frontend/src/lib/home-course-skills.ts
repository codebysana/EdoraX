import type { CatalogCourseSummary } from "@/shared/api/catalog";
import type { CourseCategory } from "@/shared/domain/enums";

/**
 * The skill filter chips on the home page's Explore courses section.
 *
 * The backend only has three broad categories (`category`), so the chips are derived from the
 * course's own data instead of from a hardcoded list of slugs: the free-text `subcategory` an
 * instructor sets in course settings (for example "AI" or "Full Stack"), the `tags`, and, for
 * the broad categories that map to one chip, the `category` itself. A new course lands in the
 * right chips as soon as it is published with a matching subcategory, tag or category, with no
 * frontend change. A course can belong to several chips.
 *
 * `keywords` are lowercase words or phrases, matched on whole words only ("ai" matches the
 * subcategory "AI engineering" but not "Maintainability"). `categories` lists broad categories
 * that always belong to the chip. A chip with no course is not shown.
 */
export type HomeSkill = { label: string; keywords: readonly string[]; categories?: readonly CourseCategory[] };

export const HOME_SKILLS: readonly HomeSkill[] = [
  { label: "AI Engineering", keywords: ["ai", "artificial intelligence", "llm", "llms", "rag", "machine learning", "ml", "evals", "agents"] },
  { label: "Cloud & DevOps", keywords: ["cloud", "devops", "aws", "azure", "gcp", "docker", "kubernetes", "terraform", "ansible", "linux", "ci cd"], categories: ["CLOUD_DEVOPS"] },
  { label: "System Design", keywords: ["system design", "software architecture", "architecture", "database", "databases", "software engineering", "scalability"] },
  { label: "Networking", keywords: ["networking", "network", "networks", "tcp", "dns"] },
  { label: "Web Development", keywords: ["web", "web development", "full stack", "fullstack", "frontend", "front end", "backend", "html", "css", "javascript", "react", "website", "portfolio"] },
  // One chip for every course about working with people, careers and yourself.
  { label: "People & Career", keywords: ["soft skills", "people skills", "communication", "collaboration", "leadership", "career"], categories: ["SOFT_SKILLS"] },
];

/** Lowercase, punctuation to single spaces, padded so a keyword can be matched as whole words. */
function padded(value: string) {
  return ` ${value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
}

/** True when any of the texts holds one of the keywords as a whole word or phrase. */
export function matchesKeywords(texts: readonly string[], keywords: readonly string[]): boolean {
  const words = texts.filter(Boolean).map(padded);
  return keywords.some((keyword) => words.some((text) => text.includes(padded(keyword))));
}

/** Every chip a course belongs to. Empty when it only shows under All. */
export function skillsForCourse(course: Pick<CatalogCourseSummary, "subcategory" | "tags" | "category"> & { title?: string }): string[] {
  const texts = [course.title ?? "", course.subcategory ?? "", ...(course.tags ?? [])];
  return HOME_SKILLS.filter((skill) => skill.categories?.includes(course.category) || matchesKeywords(texts, skill.keywords)).map((skill) => skill.label);
}

/**
 * Technical courses first, then the people and career courses. Inside each group: most reviewed
 * first, then best rated, then alphabetical so the order never jumps between loads.
 */
export function sortHomeCourses<T extends Pick<CatalogCourseSummary, "title" | "ratingAverage" | "ratingCount"> & { category?: CourseCategory }>(courses: readonly T[]): T[] {
  return [...courses].sort(
    (a, b) =>
      Number(a.category === "SOFT_SKILLS") - Number(b.category === "SOFT_SKILLS") ||
      b.ratingCount - a.ratingCount ||
      (b.ratingAverage ?? 0) - (a.ratingAverage ?? 0) ||
      a.title.localeCompare(b.title),
  );
}
