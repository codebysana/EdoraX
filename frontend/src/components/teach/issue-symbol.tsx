"use client";

import { TeachIcon, type TeachIconName } from "@/components/teach/teach-icons";
import { cn } from "@/lib/utils";

/**
 * One canonical symbol set for instructor-facing issues across Overview, Diagnostics,
 * All learners, and LearnerProgressDrawer. Same filled icon + semantic color everywhere.
 */
export type IssueKind = "at-risk" | "integrity" | "pending-review" | "stuck" | "open-question";

const ISSUE_META: Record<
  IssueKind,
  {
    icon: TeachIconName;
    shortLabel: string;
    fullLabel: string;
    badgeClass: string;
    iconClass: string;
  }
> = {
  "at-risk": {
    icon: "clock",
    shortLabel: "At risk",
    fullLabel: "At risk (inactive 7+ days or falling behind)",
    badgeClass: "bg-red-600 text-white dark:bg-red-500",
    iconClass: "text-red-600 dark:text-red-400",
  },
  integrity: {
    icon: "integrity",
    shortLabel: "Integrity flag",
    fullLabel: "Unreviewed quiz integrity signals",
    badgeClass: "bg-amber-600 text-white dark:bg-amber-500 dark:text-amber-950",
    iconClass: "text-amber-600 dark:text-amber-400",
  },
  "pending-review": {
    icon: "reviews",
    shortLabel: "Needs review",
    fullLabel: "Submitted answer waiting for mentor review",
    badgeClass: "bg-amber-600 text-white dark:bg-amber-500 dark:text-amber-950",
    iconClass: "text-amber-600 dark:text-amber-400",
  },
  stuck: {
    icon: "warning",
    shortLabel: "Struggling",
    fullLabel: "Weak chapter or repeated struggle signals",
    badgeClass: "bg-red-600 text-white dark:bg-red-500",
    iconClass: "text-red-600 dark:text-red-400",
  },
  "open-question": {
    icon: "help",
    shortLabel: "Question",
    fullLabel: "Unanswered learner question",
    badgeClass: "bg-primary text-primary-foreground",
    iconClass: "text-primary",
  },
};

export function IssueSymbol({
  kind,
  label,
  compact = false,
  subtle = false,
  className,
}: {
  kind: IssueKind;
  /** Optional custom short label (e.g. "2 reviews", "1 weak chapter"). */
  label?: string;
  /** Icon-only mode with hover title and aria-label. */
  compact?: boolean;
  /** Quiet inline text + colored icon instead of solid pill. */
  subtle?: boolean;
  className?: string;
}) {
  const meta = ISSUE_META[kind];
  const text = label ?? meta.shortLabel;

  if (compact) {
    return (
      <span
        title={label ? `${meta.fullLabel}: ${label}` : meta.fullLabel}
        aria-label={label ? `${meta.shortLabel}: ${label}` : meta.fullLabel}
        className={cn("inline-flex items-center justify-center", meta.iconClass, className)}
      >
        <TeachIcon name={meta.icon} className="size-4" />
      </span>
    );
  }

  if (subtle) {
    return (
      <span
        title={meta.fullLabel}
        className={cn(
          "inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-foreground",
          className
        )}
      >
        <TeachIcon name={meta.icon} className={cn("size-3.5", meta.iconClass)} />
        <span>{text}</span>
      </span>
    );
  }

  return (
    <span
      title={meta.fullLabel}
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold",
        meta.badgeClass,
        className
      )}
    >
      <TeachIcon name={meta.icon} className="size-3" />
      <span>{text}</span>
    </span>
  );
}
