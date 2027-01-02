"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, GraduationCap, Search, Users, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ReducedMotionConfig, useMotionTokens } from "@animate-ui/react/utils/motion";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { LocalDate } from "@/components/classes/local-date";
import { NewClassForm } from "@/components/classes/new-class-form";
import { countLabel, organizationClassHref } from "@/lib/organizations";
import { cn } from "@/lib/utils";
import type { ClassCourseRef } from "@/shared/api/classes";
import type { LearnerOrganizationTraining, OrgTrainingClass } from "@/shared/api/learner-org-training";
import type { OrganizationDetail } from "@/shared/api/organizations";
import { StatusSwatch, UnderlineTabBar } from "./company-dashboard-primitives";

type ClassViewTab = "active" | "archived";

function initialsFor(label: string): string {
  const parts = label.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

export function OrganizationClasses({
  detail,
  options,
  orgTraining = null,
}: {
  detail: OrganizationDetail;
  options: ClassCourseRef[];
  orgTraining?: LearnerOrganizationTraining | null;
}) {
  const { transition } = useMotionTokens();
  const isCompany = detail.type === "COMPANY";
  const groupLabel = isCompany ? "team" : "class";
  const groupPlural = isCompany ? "teams" : "classes";
  const groupTitle = isCompany ? "Teams" : "Classes";
  const peopleLabel = isCompany ? "employee" : "learner";
  const canCreate = ["ADMIN", "MENTOR"].includes(detail.viewerRole);
  const isLearner = detail.viewerRole === "LEARNER";

  const [tab, setTab] = useState<ClassViewTab>("active");
  const [search, setSearch] = useState("");

  const enrolledByClassId = useMemo(
    () => new Map((orgTraining?.classes ?? []).map((cls) => [cls.id, cls])),
    [orgTraining],
  );
  const active = useMemo(() => detail.classes.filter((item) => !item.archived), [detail.classes]);
  const archived = useMemo(() => detail.classes.filter((item) => item.archived), [detail.classes]);
  const enrolledActive = useMemo(
    () => (isLearner ? active.filter((item) => enrolledByClassId.has(item.id)) : []),
    [isLearner, active, enrolledByClassId],
  );

  const totalMembers = useMemo(
    () => active.reduce((sum, item) => sum + item.memberCount, 0),
    [active],
  );
  const uniqueAssignedCourses = useMemo(() => {
    const ids = new Set<string>();
    for (const cls of active) {
      for (const course of cls.courses) ids.add(course.id);
    }
    return ids.size;
  }, [active]);

  const sourceList = isLearner ? enrolledActive : tab === "active" ? active : archived;

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sourceList;
    return sourceList.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.teacher.name.toLowerCase().includes(q) ||
        item.courses.some((course) => course.title.toLowerCase().includes(q)),
    );
  }, [sourceList, search]);

  return (
    <ReducedMotionConfig>
      <section aria-label={isCompany ? "Organization teams" : "Organization classes"} className="space-y-6">
        {/* Compact utility header (wraps cleanly when NewClassForm expands) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">{groupTitle}</h2>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground tabular-nums">
              <StatusSwatch tone={active.length > 0 ? "ok" : "neutral"} />
              {isLearner
                ? countLabel(enrolledActive.length, `enrolled ${groupLabel}`, `enrolled ${groupPlural}`)
                : countLabel(active.length, `active ${groupLabel}`, `active ${groupPlural}`)}
            </span>
          </div>
          {canCreate ? (
            <NewClassForm
              options={options}
              startOpen={detail.classes.length === 0}
              organizationId={detail.id}
              groupLabel={groupLabel}
            />
          ) : null}
        </div>

        {/* 4-column hairline summary strip (staff view) */}
        {!isLearner ? (
          <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-4">
            <div className="border-b border-r border-border px-5 py-4 lg:border-b-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <StatusSwatch tone={active.length > 0 ? "ok" : "neutral"} className="size-1.5" /> Active {groupPlural}
              </span>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                {active.length}
              </p>
            </div>
            <div className="border-b border-border px-5 py-4 lg:border-b-0 lg:border-r">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <StatusSwatch tone={totalMembers > 0 ? "cobalt" : "neutral"} className="size-1.5" />{" "}
                {isCompany ? "Team memberships" : "Enrollments"}
              </span>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                {totalMembers}
              </p>
            </div>
            <div className="border-r border-border px-5 py-4">
              <span className="text-xs font-medium text-muted-foreground">Assigned courses</span>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                {uniqueAssignedCourses}
              </p>
            </div>
            <div className="px-5 py-4">
              <span className="text-xs font-medium text-muted-foreground">Archived</span>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                {archived.length}
              </p>
            </div>
          </div>
        ) : null}

        {/* Unified directory workspace card */}
        <section aria-label={`${groupTitle} directory`} className="rounded-xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {isLearner ? `Your enrolled ${groupPlural}` : `${groupTitle} directory`}
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {isLearner
                  ? isCompany
                    ? `Your assigned teams and training programs at ${detail.name}.`
                    : `Your enrolled classes and active cohorts at ${detail.name}.`
                  : isCompany
                    ? "Group employees by department or cohort, assign courses, and monitor progress."
                    : "Organize students into class groups, choose their courses, and manage access."}
              </p>
            </div>
          </div>

          {!isLearner ? (
            <div className="mt-3">
              <UnderlineTabBar
                id="organization-classes-tabs"
                label={`${groupTitle} status`}
                value={tab}
                onChange={setTab}
                options={[
                  { value: "active", label: "Active", count: active.length },
                  { value: "archived", label: "Archived", count: archived.length },
                ]}
              />
            </div>
          ) : null}

          {sourceList.length > 0 ? (
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <input
                  type="text"
                  role="searchbox"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={`Search ${groupLabel}, lead, course...`}
                  aria-label={`Search ${groupPlural}`}
                  className="h-9 w-full rounded-md border border-input bg-background pr-8 pl-8 text-xs text-foreground placeholder:text-muted-foreground outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30"
                />
                {search ? (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                ) : null}
              </div>
              {search.trim() ? (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="inline-flex h-9 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
                >
                  <X className="size-3" aria-hidden />
                  <span>Reset</span>
                </button>
              ) : null}
            </div>
          ) : null}

          <AnimatePresence mode="wait" initial={false}>
            {filteredList.length === 0 ? (
              <motion.div
                key={`empty-${tab}-${search.trim() ? "filtered" : "clean"}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={transition.fade}
                className="mt-4 flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-10 text-center"
              >
                {isCompany ? (
                  <Users className="size-7 text-muted-foreground/70" aria-hidden />
                ) : (
                  <GraduationCap className="size-7 text-muted-foreground/70" aria-hidden />
                )}
                <p className="mt-2.5 text-sm font-semibold text-foreground">
                  {search.trim()
                    ? `No matching ${groupPlural}`
                    : isLearner
                      ? `You are not enrolled in a ${groupLabel} yet`
                      : tab === "archived"
                        ? `No archived ${groupPlural}`
                        : `No active ${groupPlural} yet`}
                </p>
                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                  {search.trim()
                    ? "Try a different search term or clear your search filter."
                    : isLearner
                      ? `Open a ${groupLabel} invite link from your admin or instructor to join your cohort.`
                      : tab === "archived"
                        ? `Archived ${groupPlural} stay readable here whenever you retire an older cohort.`
                        : `Create your first ${groupLabel} above to organize ${peopleLabel}s and assign courses.`}
                </p>
                {search.trim() ? (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="mt-3 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/60"
                  >
                    Clear search
                  </button>
                ) : null}
              </motion.div>
            ) : (
              <motion.ul
                key={`list-${tab}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={transition.fade}
                className={cn(
                  "mt-4 grid gap-4 sm:grid-cols-2",
                  filteredList.length >= 3 && "lg:grid-cols-3",
                )}
              >
                {filteredList.map((item) => (
                  <ClassCard
                    key={item.id}
                    item={item}
                    organizationId={detail.id}
                    groupLabel={groupLabel}
                    peopleLabel={peopleLabel}
                    enrolledClass={enrolledByClassId.get(item.id) ?? null}
                    learnerView={isLearner}
                  />
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </section>
      </section>
    </ReducedMotionConfig>
  );
}

function ClassCard({
  item,
  organizationId,
  groupLabel,
  peopleLabel,
  enrolledClass = null,
  learnerView = false,
}: {
  item: OrganizationDetail["classes"][number];
  organizationId: string;
  groupLabel: string;
  peopleLabel: string;
  enrolledClass?: OrgTrainingClass | null;
  learnerView?: boolean;
}) {
  const primaryCourse = enrolledClass?.courses[0] ?? null;
  const coursePct = primaryCourse ? Math.max(0, Math.min(100, primaryCourse.percentComplete)) : null;

  return (
    <li className="flex flex-col rounded-xl border border-border bg-background/40 p-4 transition-colors hover:border-primary/40 hover:bg-card">
      {/* Header: monogram + title + status */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div
            aria-hidden
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-lg text-xs font-semibold",
              item.archived ? "bg-muted text-muted-foreground" : "bg-secondary text-primary",
            )}
          >
            {initialsFor(item.name)}
          </div>
          <div className="min-w-0">
            <h4 className="truncate text-sm font-semibold text-foreground">{item.name}</h4>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Avatar className="size-4">
                {item.teacher.image ? <AvatarImage src={item.teacher.image} alt={item.teacher.name} /> : null}
                <AvatarFallback className="bg-muted text-[9px] font-semibold text-foreground">
                  {initialsFor(item.teacher.name)}
                </AvatarFallback>
              </Avatar>
              <span className="truncate">{item.teacher.name}</span>
            </div>
          </div>
        </div>

        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium",
            item.archived
              ? "bg-muted text-muted-foreground"
              : enrolledClass
                ? "bg-secondary text-primary"
                : "bg-ok-soft text-ok",
          )}
        >
          <StatusSwatch
            tone={item.archived ? "neutral" : enrolledClass ? "cobalt" : "ok"}
            className="size-1.5"
          />
          {item.archived ? "Archived" : enrolledClass ? "Enrolled" : "Active"}
        </span>
      </div>

      {/* Inline tabular stats */}
      <div className="mt-4 flex items-center gap-4 border-y border-border/70 py-2.5 text-xs">
        {!learnerView ? (
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Users className="size-3.5 text-muted-foreground/80" aria-hidden />
            <span className="font-semibold tabular-nums text-foreground">{item.memberCount}</span>
            <span>{item.memberCount === 1 ? peopleLabel : `${peopleLabel}s`}</span>
          </div>
        ) : null}
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <BookOpen className="size-3.5 text-muted-foreground/80" aria-hidden />
          <span className="font-semibold tabular-nums text-foreground">{item.courses.length}</span>
          <span>{item.courses.length === 1 ? "course" : "courses"}</span>
        </div>
      </div>

      {/* Assigned courses list */}
      <div className="mt-3 min-h-[2.25rem]">
        {item.courses.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {item.courses.slice(0, 2).map((course) => (
              <span
                key={course.id}
                className="max-w-full truncate rounded border border-border bg-card px-2 py-0.5 text-[11px] text-muted-foreground"
              >
                {course.title}
              </span>
            ))}
            {item.courses.length > 2 ? (
              <span className="rounded border border-border bg-muted/50 px-2 py-0.5 text-[11px] tabular-nums text-muted-foreground">
                +{item.courses.length - 2} more
              </span>
            ) : null}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">No courses assigned yet</p>
        )}
      </div>

      {/* Learner progress block */}
      {enrolledClass && coursePct !== null ? (
        <div className="mt-3 space-y-1.5 rounded-lg border border-border bg-card p-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-muted-foreground">Your progress</span>
            <span className="font-semibold tabular-nums text-foreground">{coursePct}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: `${coursePct}%` }} />
          </div>
          {enrolledClass.nextDueAt ? (
            <p className="text-[11px] text-muted-foreground">
              Next due: <LocalDate iso={enrolledClass.nextDueAt} />
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Footer action */}
      <div className="mt-auto pt-4">
        {item.canOpen ? (
          <Link
            href={organizationClassHref(organizationId, item.id)}
            className="inline-flex h-8 w-full items-center justify-between rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-secondary/40 hover:text-primary"
          >
            <span>Open {groupLabel}</span>
            <ArrowRight className="size-3.5 shrink-0" aria-hidden />
          </Link>
        ) : enrolledClass && primaryCourse ? (
          <Link
            href={primaryCourse.resumeHref}
            className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <span>Continue course</span>
            <ArrowRight className="size-3.5 shrink-0" aria-hidden />
          </Link>
        ) : (
          <span className="block text-xs text-muted-foreground">
            {learnerView ? "Ask your admin for a join link" : `Managed by ${item.teacher.name}`}
          </span>
        )}
      </div>
    </li>
  );
}
