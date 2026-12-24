import type { CatalogCourseSummary } from "@/shared/api/catalog";

// Small facts about a course that several public pages show, so the wording and the price are the
// same in the catalog, on the course page, on the home page and at sign-up.

type Priced = Pick<CatalogCourseSummary, "pricingType" | "priceCents" | "currency">;

export function isFreeCourse(course: Pick<Priced, "pricingType" | "priceCents">): boolean {
  return course.pricingType === "FREE" || course.priceCents === 0;
}

/** "$10" for a whole amount, "$9.50" otherwise. */
export function shortPrice(cents: number, currency = "USD"): string {
  const amount = cents / 100;
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: Number.isInteger(amount) ? 0 : 2 }).format(amount);
  } catch {
    return `${Number.isInteger(amount) ? amount : amount.toFixed(2)} ${currency}`;
  }
}

/** "Free" or "$10". */
export function coursePrice(course: Priced): string {
  return isFreeCourse(course) ? "Free" : shortPrice(course.priceCents, course.currency);
}

/** What the enroll button says. The price is on the button, so nobody meets it later. */
export function enrollLabel(course: Priced): string {
  return isFreeCourse(course) ? "Start free" : `Enroll for ${shortPrice(course.priceCents, course.currency)}`;
}

/**
 * What a learner should know first, taken from the course's own description: authors write it as
 * "Before you start you should ..." or "You need no earlier course: ...". Null when it says nothing.
 */
export function prerequisites(description: string | null | undefined): string | null {
  if (!description) return null;
  const before = /\bBefore you start,? you should ([^.]+)\./i.exec(description)?.[1];
  // Authors often add "; chapter 1 checks this" after the requirement itself.
  const text = before?.split(";")[0] ?? /\b(You need no earlier course[^.]*)\./i.exec(description)?.[1];
  if (!text) return null;
  const clean = text.trim();
  return `${clean.charAt(0).toUpperCase()}${clean.slice(1)}.`;
}

/** The person who wrote the course. Many descriptions open with "By Name." while the course itself is owned by a team. */
export function courseAuthor(course: { description: string | null; instructorName: string | null }): string | null {
  return /^\s*By ([^.,]{3,60})[.,]/.exec(course.description ?? "")?.[1].trim() ?? course.instructorName;
}

/** The description without that opening name, for a page that already shows the author. */
export function descriptionWithoutAuthor(description: string): string {
  return description.replace(/^\s*By [^.,]{3,60}\.\s*/, "");
}

/** Courses whose practice interviews run on the learner's own AI key say so in their description. */
export function aiKeyNote(description: string | null | undefined): string | null {
  if (!description || !/\bAI interviewer on your own key\b/i.test(description)) return null;
  return /\bwritten exercise\b/i.test(description)
    ? "The AI practice interview needs your own AI key. A written exercise does the same step without one."
    : "The AI practice interview needs your own AI key.";
}

/** The course a sign-up or sign-in is for, read from where the person goes next. */
export function courseSlugFromPath(path: string | null | undefined): string | null {
  return /^\/(?:enroll|courses|catalog)\/([a-z0-9-]+)(?:[/?#]|$)/.exec(path ?? "")?.[1] ?? null;
}
