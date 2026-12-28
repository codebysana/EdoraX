import type { ReactNode } from "react";
import Link from "next/link";
import { TeachIcon } from "@/components/teach/teach-icons";
import { cn } from "@/lib/utils";

export interface CourseBreadcrumbItem {
  label: string;
  href?: string;
}

/**
 * Calm, flat status pill for Operate-mode instructor screens.
 * Replaces loud solid Cobalt badges with low-ink semantic status pills.
 */
export function CourseStatusPill({ status }: { status: string }) {
  const normalized = status.toUpperCase();
  const label =
    normalized === "PUBLISHED"
      ? "Published"
      : normalized === "ARCHIVED"
        ? "Archived"
        : "Draft";
  const tone =
    normalized === "PUBLISHED"
      ? "bg-ok-soft text-ok"
      : normalized === "ARCHIVED"
        ? "bg-amber-500/12 text-amber-800 dark:text-amber-300"
        : "bg-muted text-muted-foreground";
  const dot =
    normalized === "PUBLISHED"
      ? "bg-ok"
      : normalized === "ARCHIVED"
        ? "bg-amber-500"
        : "bg-muted-foreground/60";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium",
        tone
      )}
    >
      <span className={cn("size-1.5 shrink-0 rounded-full", dot)} aria-hidden />
      {label}
    </span>
  );
}

/**
 * Compact 36px Operate-mode button classes with 1px hairline borders.
 * Keeps instructor workspace actions crisp instead of inheriting 48px marketing CTA slabs.
 */
export function teachActionClass(
  variant: "primary" | "secondary" | "danger" = "secondary",
  className?: string
) {
  return cn(
    "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3.5 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
    variant === "primary" && "bg-primary text-primary-foreground hover:bg-primary/90",
    variant === "secondary" &&
      "border border-border bg-card text-foreground hover:bg-muted/60",
    variant === "danger" &&
      "border border-destructive/35 bg-card text-destructive hover:bg-destructive/10",
    className
  );
}

/**
 * Unified top header for every course page inside the instructor workspace.
 * Replaces inconsistent back-links, duplicate top nav bars, and all-caps eyebrows
 * with a clean breadcrumb trail, page title, one-line purpose, and page-only actions.
 */
export function CoursePageHeader({
  breadcrumbs,
  title,
  description,
  meta,
  actions,
  children,
  className,
}: {
  breadcrumbs: CourseBreadcrumbItem[];
  title: string;
  description?: string;
  /** Optional inline metadata next to or directly below the title (e.g., course status, price). */
  meta?: ReactNode;
  /** Page-specific primary actions only (never duplicate sidebar navigation links). */
  actions?: ReactNode;
  /** Optional status notices or alerts shown below the header row. */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("space-y-4 border-b border-border pb-5", className)}>
      {breadcrumbs.length > 0 ? (
        <nav aria-label="Breadcrumb" className="min-w-0">
          <ol className="flex flex-wrap items-center gap-1 text-xs font-medium text-muted-foreground">
            {breadcrumbs.map((crumb, index) => {
              const isLast = index === breadcrumbs.length - 1;
              return (
                <li key={`${crumb.label}-${index}`} className="inline-flex min-w-0 items-center gap-1">
                  {index > 0 ? (
                    <TeachIcon name="chevronRight" className="size-3 text-muted-foreground/60" />
                  ) : null}
                  {crumb.href && !isLast ? (
                    <Link
                      href={crumb.href}
                      className="max-w-[16rem] truncate rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span
                      aria-current={isLast ? "page" : undefined}
                      className={cn(
                        "max-w-[18rem] truncate",
                        isLast ? "text-foreground" : "text-muted-foreground"
                      )}
                    >
                      {crumb.label}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      ) : null}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-[1.75rem] sm:leading-tight">
              {title}
            </h1>
            {meta ? <div className="flex flex-wrap items-center gap-2">{meta}</div> : null}
          </div>
          {description ? (
            <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">{actions}</div>
        ) : null}
      </div>

      {children}
    </header>
  );
}
