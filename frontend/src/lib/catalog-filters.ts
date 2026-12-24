import type { CatalogCourseSummary } from "@/shared/api/catalog";
import { isFreeCourse } from "@/lib/course-facts";
import { matchesKeywords } from "@/lib/home-course-skills";

// Search, filters and order of the public catalog (/catalog). Pure, so it is unit tested.

/**
 * The topics of the Topic filter. Course tags are free text, about 90 of them, with pairs such as
 * "database" and "databases". Each topic gathers the tags, subcategories and titles that mean the
 * same thing, matched on whole words, so a new course lands in the right topics by itself.
 */
export const CATALOG_TOPICS = [
  { id: "ai", label: "AI engineering", keywords: ["ai", "artificial intelligence", "machine learning", "llm", "llms", "rag", "evals", "agentic ai", "agents"] },
  { id: "cloud", label: "Cloud", keywords: ["cloud", "aws", "terraform"] },
  { id: "containers", label: "Containers", keywords: ["containers", "docker", "kubernetes"] },
  { id: "linux", label: "Linux and automation", keywords: ["linux", "bash", "shell", "ansible"] },
  { id: "data", label: "Data and databases", keywords: ["database", "databases", "sql", "data engineering", "data pipelines", "etl"] },
  { id: "system-design", label: "System design", keywords: ["system design", "architecture", "microservices", "distributed systems", "scalability"] },
  { id: "networking", label: "Networking", keywords: ["networking", "computer networking", "internet"] },
  { id: "web", label: "Web development", keywords: ["html", "css", "website", "web development", "full stack", "full stack development", "javascript"] },
  { id: "programming", label: "Programming basics", keywords: ["programming foundations", "software engineering", "code foundations", "html", "css"] },
  { id: "security", label: "Security", keywords: ["security"] },
  { id: "product", label: "Product and design", keywords: ["product", "product design", "ux", "ui"] },
  { id: "communication", label: "Communication and teamwork", keywords: ["communication", "presentations", "business writing", "teamwork", "collaboration", "feedback"] },
  { id: "career", label: "Career and interviews", keywords: ["career development", "interview", "interviews", "resume", "linkedin", "portfolio", "freelancing", "ownership"] },
  { id: "thinking", label: "Thinking and decisions", keywords: ["critical thinking", "problem solving", "logic", "decision making", "judgment"] },
  { id: "habits", label: "Habits and wellbeing", keywords: ["habits", "wellbeing", "productivity", "prioritization", "faith"] },
] as const;

const LEVELS = ["beginner", "medium", "advanced"];

export type CatalogSort = "recommended" | "level" | "short" | "title";

export const CATALOG_SORTS: ReadonlyArray<{ value: CatalogSort; label: string }> = [
  { value: "recommended", label: "Recommended" },
  { value: "level", label: "Easiest first" },
  { value: "short", label: "Shortest first" },
  { value: "title", label: "A to Z" },
];

export type CatalogFilters = {
  query: string;
  price: "free" | "paid" | null;
  level: string | null;
  topic: string | null;
  sort: CatalogSort;
};

type Course = Pick<
  CatalogCourseSummary,
  "title" | "description" | "projectGoal" | "subcategory" | "tags" | "category" | "difficulty" | "estimatedHours" | "pricingType" | "priceCents" | "instructorName" | "ratingAverage" | "ratingCount"
>;

/** The filters in the address. `tag` and `subcategory` are the names older links used. */
export function parseCatalogFilters(params: Record<string, string | undefined>): CatalogFilters {
  const price = params.price?.trim().toLowerCase();
  const level = params.level?.trim().toLowerCase();
  const sort = params.sort as CatalogSort;
  return {
    query: [params.q, params.tag, params.subcategory].map((value) => value?.trim()).filter(Boolean).join(" ").slice(0, 120),
    price: price === "free" || price === "paid" ? price : null,
    level: level && LEVELS.includes(level) ? level : null,
    topic: CATALOG_TOPICS.some((topic) => topic.id === params.topic) ? params.topic! : null,
    sort: CATALOG_SORTS.some((option) => option.value === sort) ? sort : "recommended",
  };
}

export function topicsForCourse(course: Pick<Course, "title" | "subcategory" | "tags">): string[] {
  const texts = [course.title, course.subcategory ?? "", ...(course.tags ?? [])];
  return CATALOG_TOPICS.filter((topic) => matchesKeywords(texts, topic.keywords)).map((topic) => topic.id);
}

/** Lowercase letters and numbers with single spaces: "CI/CD" and "ci-cd" are the same words. */
function plain(value: string): string {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function searchText(course: Course): string {
  const topics = topicsForCourse(course).map((id) => CATALOG_TOPICS.find((topic) => topic.id === id)!.label);
  return [course.title, course.description, course.projectGoal, course.subcategory, course.instructorName, course.difficulty, ...course.tags, ...topics, isFreeCourse(course) ? "free" : ""]
    .filter(Boolean)
    .join(" ");
}

export function filterCourses<T extends Course>(courses: readonly T[], filters: CatalogFilters): T[] {
  const words = plain(filters.query).split(" ").filter(Boolean);
  // "free" is a price, not a word in a description ("free tools"), so it works as the filter.
  const wantsFree = filters.price === "free" || words.includes("free");
  const rest = words.filter((word) => word !== "free");
  if (filters.query && words.length === 0) return [];
  return courses.filter((course) => {
    if (wantsFree && !isFreeCourse(course)) return false;
    if (filters.price === "paid" && isFreeCourse(course)) return false;
    if (filters.level && course.difficulty?.toLowerCase() !== filters.level) return false;
    if (filters.topic && !topicsForCourse(course).includes(filters.topic)) return false;
    if (rest.length === 0) return true;
    const text = ` ${plain(searchText(course))} `;
    // From the start of a word, so "kube" finds Kubernetes. A very short word must match whole:
    // "AI" is not in "containers", and not in "aim" either.
    return rest.every((word) => text.includes(word.length > 2 ? ` ${word}` : ` ${word} `));
  });
}

const levelRank = (course: Course) => {
  const at = LEVELS.indexOf(course.difficulty?.toLowerCase() ?? "");
  return at < 0 ? LEVELS.length : at;
};

/** Recommended: most reviewed first, then the easier course, so a section does not open in alphabetical order. */
export function sortCatalog<T extends Course>(courses: readonly T[], sort: CatalogSort): T[] {
  const byTitle = (a: T, b: T) => a.title.localeCompare(b.title);
  const byLevel = (a: T, b: T) => levelRank(a) - levelRank(b);
  const byHours = (a: T, b: T) => (a.estimatedHours ?? Infinity) - (b.estimatedHours ?? Infinity) || 0;
  const list = [...courses];
  if (sort === "title") return list.sort(byTitle);
  if (sort === "short") return list.sort((a, b) => byHours(a, b) || byTitle(a, b));
  if (sort === "level") return list.sort((a, b) => byLevel(a, b) || byHours(a, b) || byTitle(a, b));
  return list.sort((a, b) => b.ratingCount - a.ratingCount || (b.ratingAverage ?? 0) - (a.ratingAverage ?? 0) || byLevel(a, b) || byTitle(a, b));
}
