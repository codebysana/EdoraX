import Link from "next/link";
import type { CourseCategory } from "@/shared/domain/enums";
import { COURSE_CATEGORY_INFO } from "@/lib/course-categories";
import { cn } from "@/lib/utils";

/**
 * Category filters above the catalog grid. Each one is a link, so filtering works without JavaScript.
 * The other filters stay in the address, and the counts are the courses that match them.
 */
export function CatalogCategoryTiles({
  counts,
  total,
  active,
  query = {},
}: {
  counts: Record<CourseCategory, number>;
  total: number;
  active: CourseCategory | null;
  /** The other filters in use, kept when the category changes. */
  query?: Record<string, string | undefined>;
}) {
  const hrefFor = (category?: string) => {
    const params = new URLSearchParams(Object.entries({ category, ...query }).filter((entry): entry is [string, string] => Boolean(entry[1])));
    return params.size > 0 ? `/catalog?${params}` : "/catalog";
  };
  const chips = [
    { href: hrefFor(), label: "All", count: total, active: active === null },
    ...COURSE_CATEGORY_INFO.map((category) => ({
      href: hrefFor(category.param),
      label: category.label,
      count: counts[category.value],
      active: active === category.value,
    })),
  ];

  return (
    <nav aria-label="Course categories" className="mt-5">
      <ul className="flex flex-wrap gap-2">
        {chips.map((chip) => (
          <li key={chip.href}>
            <Link
              href={chip.href}
              aria-current={chip.active ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center gap-2 rounded-md border-2 px-4 text-[15px] font-bold outline-none transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus",
                chip.active ? "border-foreground bg-foreground text-background" : "border-input bg-card text-foreground hover:border-foreground"
              )}
            >
              {chip.label}
              <span className="tabular-nums opacity-70">{chip.count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
