import { EnrollmentBadge } from "@buildment/learning-ui/components/learn/enrollment-badge";
import Link from "next/link";
import { CourseCover } from "@/components/learn/course-cover";
import { StarRating } from "@/components/learn/star-rating";
import { coursePrice, enrollLabel, isFreeCourse } from "@/lib/course-facts";

export type CatalogCourseCardProps = {
  slug: string;
  title: string;
  description: string | null;
  coverUrl: string | null;
  difficulty: string | null;
  estimatedHours: number | null;
  pricingType: string;
  priceCents: number | null;
  currency: string | null;
  instructorName?: string | null;
  enrolledLabel?: string | null;
  subcategory?: string | null;
  ratingAverage?: number | null;
  ratingCount?: number;
};

/**
 * The title is the only link, so a screen reader hears the course name and not the whole card. Its
 * click area covers the card, so it is still a big target on a phone.
 */
export function CatalogCourseCard({
  slug,
  title,
  description,
  coverUrl,
  difficulty,
  estimatedHours,
  pricingType,
  priceCents,
  currency,
  instructorName,
  enrolledLabel,
  subcategory,
  ratingAverage = null,
  ratingCount = 0,
}: CatalogCourseCardProps) {
  const meta = [difficulty ? difficulty.toLowerCase() : null, estimatedHours ? `${estimatedHours} hours` : null]
    .filter(Boolean)
    .join(" · ");
  const priced = { pricingType: pricingType as "FREE" | "PAID", priceCents: priceCents ?? 0, currency: currency ?? "USD" };
  const free = isFreeCourse(priced);
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card text-card-foreground transition-colors hover:border-primary has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-focus">
      <div className="relative">
        <CourseCover coverUrl={coverUrl} title={title} aspect="video" className="rounded-none" />
        <span className={`absolute right-3 top-3 rounded-sm px-2.5 py-1 text-sm font-bold ${free ? "bg-brand-yellow text-[#0a0f2c]" : "bg-[#0a0f2c] text-white"}`}>
          {coursePrice(priced)}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        {meta ? <p className="text-sm capitalize text-muted-foreground">{meta}</p> : null}
        {subcategory ? <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-primary">{subcategory}</p> : null}
        <h3 className="mt-2 text-lg leading-snug tracking-[-0.02em]">
          <Link href={`/catalog/${slug}`} className="outline-none after:absolute after:inset-0 after:content-['']">
            {title}
          </Link>
        </h3>
        {ratingCount > 0 && ratingAverage != null ? (
          <div className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            <StarRating value={ratingAverage} size={12} />
            <span className="font-medium text-foreground">{ratingAverage.toFixed(1)}</span>
            <span>({ratingCount})</span>
          </div>
        ) : null}
        {instructorName ? <p className="mt-1 text-sm text-muted-foreground">With {instructorName}</p> : null}
        {description ? (
          <p className="mt-2 line-clamp-2 text-base leading-6 text-muted-foreground">{description}</p>
        ) : null}
        <div className="flex-1" />
        {enrolledLabel ? <div className="mt-4"><EnrollmentBadge label={enrolledLabel} /></div> : null}
        <span aria-hidden="true" className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-lg bg-primary px-4 text-center text-sm font-semibold text-primary-foreground transition-colors group-hover:bg-primary/90">
          {enrolledLabel === "Enrolled" ? "Continue learning" : enrolledLabel === "Payment due" ? "Complete purchase" : enrollLabel(priced)}
        </span>
      </div>
    </article>
  );
}
