export type CourseReturnOrigin =
  | "mentees"
  | "reports"
  | "activity"
  | "diagnostics"
  | "integrity"
  | "learners";

export interface CourseReturnTarget {
  origin: CourseReturnOrigin;
  href: string;
  label: string;
  section: string;
}

const VALID_ORIGINS = new Set<CourseReturnOrigin>([
  "mentees",
  "reports",
  "activity",
  "diagnostics",
  "integrity",
  "learners",
]);

/**
 * Resolves a safe, allowlisted return target for course detail pages (such as a learner
 * evaluation) so back links and breadcrumbs return to the exact section the instructor
 * came from instead of a hardcoded parent.
 */
export function resolveCourseReturnTarget(
  courseSlug: string,
  rawFrom?: string | string[] | null
): CourseReturnTarget {
  const value = Array.isArray(rawFrom) ? rawFrom[0] : rawFrom;
  const normalized =
    typeof value === "string" && VALID_ORIGINS.has(value as CourseReturnOrigin)
      ? (value as CourseReturnOrigin)
      : "mentees";

  const base = `/courses/${encodeURIComponent(courseSlug)}`;

  switch (normalized) {
    case "reports":
      return { origin: "reports", href: `${base}/reports`, label: "Overview", section: "Insights" };
    case "activity":
      return { origin: "activity", href: `${base}/activity`, label: "Daily activity", section: "Insights" };
    case "diagnostics":
      return {
        origin: "diagnostics",
        href: `${base}/diagnostics`,
        label: "Where learners struggle",
        section: "Insights",
      };
    case "integrity":
      return {
        origin: "integrity",
        href: `${base}/mentees`,
        label: "All learners",
        section: "Learners",
      };
    case "learners":
      return { origin: "learners", href: "/learners", label: "All learners", section: "Workspace" };
    case "mentees":
    default:
      return { origin: "mentees", href: `${base}/mentees`, label: "All learners", section: "Learners" };
  }
}

/** Appends a safe `from` query parameter to a learner or detail link. */
export function withCourseReturn(href: string, from: CourseReturnOrigin): string {
  const sep = href.includes("?") ? "&" : "?";
  return `${href}${sep}from=${encodeURIComponent(from)}`;
}
