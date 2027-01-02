"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  BarChart3,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Plus,
  Search,
  Settings2,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ReducedMotionConfig, useMotionTokens } from "@animate-ui/react/utils/motion";
import { apiFetch } from "@/lib/api-client";
import { organizationErrorText } from "@/lib/organizations";
import { cn } from "@/lib/utils";
import { ClassThumb } from "@/components/organizations/class-filter-dropdown";
import { OrganizationCourseCreate } from "@/components/organizations/organization-course-create";
import { OrganizationEarnings } from "@/components/organizations/organization-earnings";
import { OrganizationSharing } from "@/components/organizations/organization-sharing";
import { OrganizationSeatManager } from "@/components/organizations/organization-seat-manager";
import { Field, MoneyInput, Segmented } from "@/components/organizations/organization-ui";
import { Button } from "@/components/ui/button";
import type { OrganizationDetail } from "@/shared/api/organizations";
import { StatusSwatch, UnderlineTabBar } from "./company-dashboard-primitives";

type CourseSubTab = "catalog" | "sharing" | "earnings";
type StatusFilter = "ALL" | "PUBLISHED" | "DRAFT";
type OrgCourse = OrganizationDetail["courses"][number];

function priceLabel(type: "FREE" | "PAID", cents: number | null, currency: string) {
  return type === "PAID" ? `${currency} ${((cents ?? 0) / 100).toFixed(2)}` : "Free";
}

function summarizePricing(course: OrgCourse, internalOnly: boolean): string {
  if (internalOnly) {
    const type = course.internalPricingType ?? course.pricingType;
    const cents = course.internalPricingType ? course.internalPriceCents : course.priceCents;
    return `Internal: ${priceLabel(type, cents, course.currency)}`;
  }
  if (course.visibility === "PUBLIC") {
    const memberType = course.internalPricingType ?? course.pricingType;
    const memberCents = course.internalPricingType ? course.internalPriceCents : course.priceCents;
    const memberPrice = priceLabel(memberType, memberCents, course.currency);
    const publicPrice = priceLabel(course.pricingType, course.priceCents, course.currency);
    return memberPrice === publicPrice
      ? `${memberPrice} (Members & Public)`
      : `Members: ${memberPrice} · Public: ${publicPrice}`;
  }
  return `Members: ${priceLabel(course.pricingType, course.priceCents, course.currency)}`;
}

export function OrganizationCourses({ detail }: { detail: OrganizationDetail }) {
  const { spring, transition } = useMotionTokens();
  const isCompany = detail.type === "COMPANY";
  const groupSingular = isCompany ? "team" : "class";
  const groupPlural = isCompany ? "teams" : "classes";
  const isAdmin = detail.viewerRole === "ADMIN";
  const canCreate = isAdmin || detail.viewerRole === "MENTOR";

  const [subTab, setSubTab] = useState<CourseSubTab>("catalog");
  const [showCreate, setShowCreate] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [expandedCourseId, setExpandedCourseId] = useState<string | null>(null);

  const ownedIds = useMemo(() => new Set(detail.courses.map((course) => course.id)), [detail.courses]);

  const classNamesByCourseId = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const classroom of detail.classes) {
      if (classroom.archived) continue;
      for (const course of classroom.courses) {
        const list = map.get(course.id) ?? [];
        list.push(classroom.name);
        map.set(course.id, list);
      }
    }
    return map;
  }, [detail.classes]);

  const externalCourses = useMemo(() => {
    const map = new Map<
      string,
      { course: OrganizationDetail["classes"][number]["courses"][number]; classes: string[] }
    >();
    for (const classroom of detail.classes) {
      for (const course of classroom.courses) {
        if (ownedIds.has(course.id)) continue;
        const current = map.get(course.id) ?? { course, classes: [] };
        current.classes.push(classroom.name);
        map.set(course.id, current);
      }
    }
    return [...map.values()].sort((a, b) => a.course.title.localeCompare(b.course.title));
  }, [detail.classes, ownedIds]);

  const totalPublished = useMemo(
    () => detail.courses.filter((c) => c.status === "PUBLISHED").length,
    [detail.courses],
  );
  const totalDrafts = useMemo(
    () => detail.courses.filter((c) => c.status === "DRAFT").length,
    [detail.courses],
  );

  const statusCounts = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const matched = detail.courses.filter((c) => !needle || c.title.toLowerCase().includes(needle));
    return {
      ALL: matched.length,
      PUBLISHED: matched.filter((c) => c.status === "PUBLISHED").length,
      DRAFT: matched.filter((c) => c.status === "DRAFT").length,
    };
  }, [detail.courses, search]);

  const visibleCourses = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return detail.courses.filter((course) => {
      if (needle && !course.title.toLowerCase().includes(needle)) return false;
      if (statusFilter !== "ALL" && course.status !== statusFilter) return false;
      return true;
    });
  }, [detail.courses, search, statusFilter]);

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const allVisibleSelected =
    visibleCourses.length > 0 && visibleCourses.every((course) => selected.has(course.id));
  const hasFilters = Boolean(search.trim() || statusFilter !== "ALL");

  const subTabs: Array<{ value: CourseSubTab; label: string; count?: number }> = [
    { value: "catalog", label: "Catalog", count: detail.courses.length },
    ...(isAdmin ? [{ value: "sharing" as const, label: "Seats & sharing" }] : []),
    ...(isAdmin && detail.type === "EDUCATION" ? [{ value: "earnings" as const, label: "Earnings" }] : []),
  ];

  return (
    <ReducedMotionConfig>
      <section aria-label="Organization courses" className="space-y-6">
        {/* Compact utility header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">Courses</h2>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground tabular-nums">
              <StatusSwatch tone={totalPublished > 0 ? "ok" : "neutral"} />
              {totalPublished} published · {externalCourses.length} catalog{" "}
              {externalCourses.length === 1 ? "course" : "courses"} in {groupPlural}
            </span>
          </div>

          {canCreate ? (
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setSubTab("catalog");
                setShowCreate((prev) => !prev);
              }}
              className="h-8 shrink-0 px-3 text-xs"
            >
              <Plus className="size-3.5" aria-hidden />
              <span>{showCreate ? "Hide form" : "New course"}</span>
            </Button>
          ) : null}
        </div>

        {/* 4-column hairline summary strip */}
        <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-4">
          <div className="border-b border-r border-border px-5 py-4 lg:border-b-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <StatusSwatch tone={detail.courses.length > 0 ? "cobalt" : "neutral"} className="size-1.5" /> Org courses
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {detail.courses.length}
            </p>
          </div>
          <div className="border-b border-border px-5 py-4 lg:border-b-0 lg:border-r">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <StatusSwatch tone={totalPublished > 0 ? "ok" : "neutral"} className="size-1.5" /> Published
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {totalPublished}
            </p>
          </div>
          <div className="border-r border-border px-5 py-4">
            <span className="text-xs font-medium text-muted-foreground">Drafts</span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {totalDrafts}
            </p>
          </div>
          <div className="px-5 py-4">
            <span className="text-xs font-medium text-muted-foreground">External in {groupPlural}</span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {externalCourses.length}
            </p>
          </div>
        </div>

        {subTabs.length > 1 ? (
          <UnderlineTabBar
            id="organization-courses-tabs"
            label="Course sections"
            value={subTab}
            onChange={setSubTab}
            options={subTabs}
          />
        ) : null}

        <AnimatePresence mode="wait" initial={false}>
          {subTab === "catalog" ? (
            <motion.div
              key="catalog"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={transition.fade}
              className="space-y-6"
            >
              {showCreate && canCreate ? (
                <OrganizationCourseCreate
                  organizationId={detail.id}
                  onClose={() => setShowCreate(false)}
                />
              ) : null}

              {/* Organization courses card */}
              <section aria-label="Organization curriculum" className="rounded-xl border border-border bg-card p-5">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Organization courses</h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {isAdmin
                      ? isCompany
                        ? "Manage private curriculum and internal employee access."
                        : "Manage curriculum, member pricing, shared seats, and public catalog visibility."
                      : `Create draft courses and manage curriculum for ${groupPlural} you lead.`}
                  </p>
                </div>

                {detail.courses.length > 0 ? (
                  <div className="mt-4 flex flex-wrap items-center gap-2.5">
                    <div
                      role="group"
                      aria-label="Course status filter"
                      className="inline-flex h-9 shrink-0 items-center gap-0.5 rounded-md border border-border bg-background p-1"
                    >
                      {(
                        [
                          { key: "ALL", label: "All" },
                          { key: "PUBLISHED", label: "Published" },
                          { key: "DRAFT", label: "Drafts" },
                        ] as const
                      ).map((pill) => {
                        const active = statusFilter === pill.key;
                        return (
                          <button
                            key={pill.key}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setStatusFilter(pill.key)}
                            className={cn(
                              "relative inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                              active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                            )}
                          >
                            {active ? (
                              <motion.span
                                layoutId="courses-status-pill"
                                transition={spring.selection}
                                className="absolute inset-0 rounded bg-secondary"
                              />
                            ) : null}
                            <span className="relative z-10">{pill.label}</span>
                            <span className="relative z-10 tabular-nums opacity-75">{statusCounts[pill.key]}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
                      <Search
                        className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
                        aria-hidden
                      />
                      <input
                        type="text"
                        role="searchbox"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search courses..."
                        aria-label="Search courses"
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

                    {isAdmin && visibleCourses.length > 1 ? (
                      <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted/50">
                        <input
                          type="checkbox"
                          checked={allVisibleSelected}
                          onChange={() =>
                            setSelected(
                              allVisibleSelected ? new Set() : new Set(visibleCourses.map((course) => course.id)),
                            )
                          }
                          className="size-3.5 accent-primary"
                        />
                        <span>Select all</span>
                      </label>
                    ) : null}

                    {hasFilters ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSearch("");
                          setStatusFilter("ALL");
                        }}
                        className="inline-flex h-9 shrink-0 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
                      >
                        <X className="size-3" aria-hidden />
                        <span>Reset</span>
                      </button>
                    ) : null}
                  </div>
                ) : null}

                {isAdmin && selected.size > 0 ? (
                  <div className="mt-4">
                    <BulkAccessBar
                      organizationId={detail.id}
                      internalOnly={isCompany}
                      courseIds={[...selected]}
                      onClear={() => setSelected(new Set())}
                    />
                  </div>
                ) : null}

                {detail.courses.length === 0 ? (
                  <div className="mt-4 flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-10 text-center">
                    <BookOpen className="size-7 text-muted-foreground/70" aria-hidden />
                    <p className="mt-2.5 text-sm font-semibold text-foreground">No organization courses yet</p>
                    <p className="mt-1 max-w-md text-xs text-muted-foreground">
                      {isAdmin
                        ? "Click New course above to build private curriculum, or assign external catalog courses to your teams."
                        : `Click New course above to create a draft course for your ${groupPlural}.`}
                    </p>
                  </div>
                ) : visibleCourses.length === 0 ? (
                  <div className="mt-4 flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-10 text-center">
                    <BookOpen className="size-7 text-muted-foreground/70" aria-hidden />
                    <p className="mt-2.5 text-sm font-semibold text-foreground">No matching courses</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Try clearing your search or switching the status filter.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearch("");
                        setStatusFilter("ALL");
                      }}
                      className="mt-3 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted/60"
                    >
                      Clear filters
                    </button>
                  </div>
                ) : (
                  <ul className="mt-4 divide-y divide-border overflow-hidden rounded-lg border border-border">
                    {visibleCourses.map((course) => {
                      const usedIn = classNamesByCourseId.get(course.id) ?? [];
                      const expanded = expandedCourseId === course.id;
                      const isSelected = selected.has(course.id);

                      return (
                        <li
                          key={course.id}
                          className={cn(
                            "bg-card transition-colors",
                            isSelected && "bg-secondary/20",
                          )}
                        >
                          <div className="flex flex-col gap-3 p-4 xl:flex-row xl:items-center xl:justify-between">
                            <div className="flex min-w-0 flex-1 items-start gap-3">
                              {isAdmin ? (
                                <input
                                  type="checkbox"
                                  aria-label={`Select ${course.title}`}
                                  checked={isSelected}
                                  onChange={() => toggle(course.id)}
                                  className="mt-2.5 size-4 shrink-0 accent-primary"
                                />
                              ) : null}

                              <ClassThumb name={course.title} coverUrl={course.coverUrl ?? null} size="lg" />

                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h4 className="truncate text-sm font-semibold text-foreground">{course.title}</h4>
                                  <span
                                    className={cn(
                                      "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium",
                                      course.status === "PUBLISHED"
                                        ? "bg-ok-soft text-ok"
                                        : "bg-muted text-muted-foreground",
                                    )}
                                  >
                                    <StatusSwatch
                                      tone={course.status === "PUBLISHED" ? "ok" : "neutral"}
                                      className="size-1.5"
                                    />
                                    {course.status === "PUBLISHED"
                                      ? "Published"
                                      : course.status === "DRAFT"
                                        ? "Draft"
                                        : "Archived"}
                                  </span>
                                  <span className="rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                    {course.visibility === "PUBLIC" && !isCompany ? "Internal & Public" : "Internal only"}
                                  </span>
                                </div>

                                <p className="text-xs text-muted-foreground">
                                  <span className="font-medium text-foreground">
                                    {summarizePricing(course, isCompany)}
                                  </span>
                                  <span className="mx-1.5">·</span>
                                  {usedIn.length > 0
                                    ? `Used in ${usedIn.join(", ")}`
                                    : `Not assigned to any ${groupSingular} yet`}
                                </p>
                              </div>
                            </div>

                            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                              {isAdmin ? (
                                <button
                                  type="button"
                                  aria-expanded={expanded}
                                  onClick={() => setExpandedCourseId(expanded ? null : course.id)}
                                  className={cn(
                                    "inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors",
                                    expanded
                                      ? "border-primary/40 bg-secondary text-primary"
                                      : "border-border bg-background text-foreground hover:bg-muted/60",
                                  )}
                                >
                                  <SlidersHorizontal className="size-3.5" aria-hidden />
                                  <span>Access &amp; pricing</span>
                                  {expanded ? (
                                    <ChevronUp className="size-3.5" aria-hidden />
                                  ) : (
                                    <ChevronDown className="size-3.5" aria-hidden />
                                  )}
                                </button>
                              ) : null}

                              <Link
                                href={`/courses/${encodeURIComponent(course.slug)}/edit`}
                                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/60"
                              >
                                <BookOpen className="size-3.5 text-muted-foreground" aria-hidden />
                                <span>Curriculum</span>
                              </Link>
                              <Link
                                href={`/courses/${encodeURIComponent(course.slug)}/reports`}
                                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/60"
                              >
                                <BarChart3 className="size-3.5 text-muted-foreground" aria-hidden />
                                <span>Reports</span>
                              </Link>
                              <Link
                                href={`/courses/${encodeURIComponent(course.slug)}/settings`}
                                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/60"
                              >
                                <Settings2 className="size-3.5 text-muted-foreground" aria-hidden />
                                <span>Settings</span>
                              </Link>
                            </div>
                          </div>

                          {isAdmin && expanded ? (
                            <CourseAccessControl
                              organizationId={detail.id}
                              internalOnly={isCompany}
                              course={course}
                            />
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              {/* External courses used by teams/classes */}
              {externalCourses.length > 0 ? (
                <section
                  aria-label={`External courses used by ${groupPlural}`}
                  className="rounded-xl border border-border bg-card p-5"
                >
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">
                      Catalog courses assigned to {groupPlural}
                    </h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Public or partner courses currently assigned to your active {groupPlural}.
                    </p>
                  </div>
                  <ul className="mt-4 divide-y divide-border overflow-hidden rounded-lg border border-border">
                    {externalCourses.map(({ course, classes }) => (
                      <li
                        key={course.id}
                        className="flex flex-wrap items-center justify-between gap-3 bg-card px-4 py-3 transition-colors hover:bg-muted/25"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <ClassThumb name={course.title} coverUrl={course.coverUrl ?? null} size="md" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-foreground">{course.title}</p>
                            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                              Assigned to {classes.join(", ")}
                            </p>
                          </div>
                        </div>
                        <Link
                          href={`/courses/${encodeURIComponent(course.slug)}`}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-secondary/40 hover:text-primary"
                        >
                          <span>View course</span>
                          <ArrowUpRight className="size-3.5" aria-hidden />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </motion.div>
          ) : subTab === "sharing" && isAdmin ? (
            <motion.div
              key="sharing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={transition.fade}
              className="space-y-6"
            >
              <OrganizationSeatManager detail={detail} />
              <OrganizationSharing detail={detail} />
            </motion.div>
          ) : subTab === "earnings" && isAdmin && detail.type === "EDUCATION" ? (
            <motion.div
              key="earnings"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={transition.fade}
            >
              <OrganizationEarnings detail={detail} />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </section>
    </ReducedMotionConfig>
  );
}

function PriceRow({
  title,
  hint,
  course,
  type,
  price,
  currency,
  onType,
  onPrice,
  onCurrency,
}: {
  title: string;
  hint: string;
  course: string;
  type: "FREE" | "PAID";
  price: string;
  currency: string;
  onType: (value: "FREE" | "PAID") => void;
  onPrice: (value: string) => void;
  onCurrency?: (value: string) => void;
}) {
  return (
    <Field label={title} hint={hint}>
      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          label={`${title} for ${course}`}
          value={type}
          onChange={onType}
          options={[
            { value: "FREE", label: "Free" },
            { value: "PAID", label: "Paid" },
          ]}
        />
        <MoneyInput
          label={`${title} amount for ${course}`}
          value={type === "PAID" ? price : ""}
          currency={currency}
          onChange={onPrice}
          onCurrency={onCurrency}
          disabled={type === "FREE"}
        />
      </div>
    </Field>
  );
}

function CourseAccessControl({
  organizationId,
  internalOnly,
  course,
}: {
  organizationId: string;
  internalOnly: boolean;
  course: OrgCourse;
}) {
  const router = useRouter();
  const storedSetting: "PUBLIC" | "ORGANIZATION" | "DRAFT" =
    course.status === "DRAFT" ? "DRAFT" : course.visibility;
  const currentSetting = internalOnly && storedSetting === "PUBLIC" ? "ORGANIZATION" : storedSetting;
  const initialInternalType = course.internalPricingType ?? course.pricingType;
  const initialInternalCents = course.internalPricingType
    ? course.internalPriceCents ?? 0
    : course.priceCents ?? 0;
  const initialPriceType = internalOnly ? initialInternalType : course.pricingType;
  const initialPriceCents = internalOnly ? initialInternalCents : course.priceCents ?? 0;

  const [setting, setSetting] = useState<"PUBLIC" | "ORGANIZATION" | "DRAFT">(currentSetting);
  const [pricingType, setPricingType] = useState<"FREE" | "PAID">(initialPriceType);
  const [price, setPrice] = useState(initialPriceCents ? (initialPriceCents / 100).toFixed(2) : "");
  const [internalType, setInternalType] = useState<"FREE" | "PAID">(initialInternalType);
  const [internalPrice, setInternalPrice] = useState(
    initialInternalCents ? (initialInternalCents / 100).toFixed(2) : "",
  );
  const [currency, setCurrency] = useState(course.currency ?? "USD");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const audience = setting === "DRAFT" ? (internalOnly ? "ORGANIZATION" : course.visibility) : setting;
  const both = !internalOnly && audience === "PUBLIC";
  const cents = (value: string) => Math.round(Number(value || "0") * 100);
  const validPrice = (type: "FREE" | "PAID", value: string) =>
    type === "FREE" || (Number.isFinite(Number(value)) && Number(value) > 0);

  const save = async () => {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await apiFetch(
        `/api/v1/organizations/${encodeURIComponent(organizationId)}/courses/${encodeURIComponent(course.id)}/access`,
        {
          method: "PATCH",
          json: {
            setting,
            pricingType,
            priceCents: pricingType === "PAID" ? cents(price) : 0,
            currency,
            ...(both
              ? {
                  internalPricingType: internalType,
                  internalPriceCents: internalType === "PAID" ? cents(internalPrice) : 0,
                }
              : {}),
          },
        },
      );
      setSaved(true);
      router.refresh();
    } catch (reason) {
      setError(organizationErrorText(reason));
    } finally {
      setBusy(false);
    }
  };

  const priceChanged =
    pricingType !== initialPriceType ||
    (pricingType === "PAID" && cents(price) !== initialPriceCents) ||
    currency.toUpperCase() !== (course.currency ?? "USD") ||
    (both &&
      (internalType !== initialInternalType ||
        (internalType === "PAID" && cents(internalPrice) !== initialInternalCents)));

  const valid =
    validPrice(pricingType, price) && (!both || validPrice(internalType, internalPrice)) && currency.length === 3;
  const dirty = (internalOnly && storedSetting === "PUBLIC") || setting !== currentSetting || priceChanged;

  const audienceOptions: Array<{ value: "ORGANIZATION" | "PUBLIC" | "DRAFT"; label: string }> = [
    { value: "ORGANIZATION", label: "Internal only" },
    ...(!internalOnly ? [{ value: "PUBLIC" as const, label: "Internal & Public" }] : []),
    { value: "DRAFT", label: "Draft" },
  ];

  return (
    <div className="space-y-4 border-t border-border bg-muted/25 p-4">
      <Field label="Who is this course for?">
        <Segmented
          label={`Audience for ${course.title}`}
          value={setting}
          onChange={(value) => {
            setSetting(value);
            setSaved(false);
          }}
          options={audienceOptions}
        />
      </Field>

      {setting !== "DRAFT" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {both ? (
            <>
              <PriceRow
                title="Members price"
                hint="What your org members pay."
                course={course.title}
                type={internalType}
                price={internalPrice}
                currency={currency}
                onType={(value) => {
                  setInternalType(value);
                  setSaved(false);
                }}
                onPrice={(value) => {
                  setInternalPrice(value);
                  setSaved(false);
                }}
              />
              <PriceRow
                title="Public price"
                hint="What outside learners pay."
                course={course.title}
                type={pricingType}
                price={price}
                currency={currency}
                onType={(value) => {
                  setPricingType(value);
                  setSaved(false);
                }}
                onPrice={(value) => {
                  setPrice(value);
                  setSaved(false);
                }}
                onCurrency={(value) => {
                  setCurrency(value);
                  setSaved(false);
                }}
              />
            </>
          ) : (
            <PriceRow
              title="Members price"
              hint="One price for your organization members."
              course={course.title}
              type={pricingType}
              price={price}
              currency={currency}
              onType={(value) => {
                setPricingType(value);
                setSaved(false);
              }}
              onPrice={(value) => {
                setPrice(value);
                setSaved(false);
              }}
              onCurrency={(value) => {
                setCurrency(value);
                setSaved(false);
              }}
            />
          )}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-3">
        {error ? (
          <span role="alert" className="mr-auto text-xs text-destructive">
            {error}
          </span>
        ) : saved && !dirty ? (
          <span role="status" className="mr-auto text-xs font-medium text-ok">
            Saved
          </span>
        ) : null}
        <Button type="button" size="sm" disabled={busy || !dirty || !valid} loading={busy} onClick={() => void save()}>
          Save changes
        </Button>
      </div>
    </div>
  );
}

type BulkResult = { updated: string[]; failed: Array<{ courseId: string; message: string }> };

function BulkAccessBar({
  organizationId,
  internalOnly,
  courseIds,
  onClear,
}: {
  organizationId: string;
  internalOnly: boolean;
  courseIds: string[];
  onClear: () => void;
}) {
  const router = useRouter();
  const [setting, setSetting] = useState<"PUBLIC" | "ORGANIZATION" | "DRAFT">("ORGANIZATION");
  const [pricingType, setPricingType] = useState<"FREE" | "PAID">("FREE");
  const [price, setPrice] = useState("");
  const [internalType, setInternalType] = useState<"FREE" | "PAID">("FREE");
  const [internalPrice, setInternalPrice] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failed, setFailed] = useState<BulkResult["failed"]>([]);

  const both = setting === "PUBLIC";
  const draft = setting === "DRAFT";
  const cents = (value: string) => Math.round(Number(value || "0") * 100);
  const ok = (type: "FREE" | "PAID", value: string) =>
    type === "FREE" || (Number.isFinite(Number(value)) && Number(value) > 0);
  const valid =
    draft || (ok(pricingType, price) && (!both || ok(internalType, internalPrice)) && currency.length === 3);

  const apply = async () => {
    setBusy(true);
    setError(null);
    setFailed([]);
    try {
      const result = await apiFetch<BulkResult>(
        `/api/v1/organizations/${encodeURIComponent(organizationId)}/courses/access`,
        {
          method: "PATCH",
          json: {
            courseIds,
            setting,
            ...(draft
              ? {}
              : {
                  pricingType,
                  priceCents: pricingType === "PAID" ? cents(price) : 0,
                  currency,
                  ...(both
                    ? {
                        internalPricingType: internalType,
                        internalPriceCents: internalType === "PAID" ? cents(internalPrice) : 0,
                      }
                    : {}),
                }),
          },
        },
      );
      setFailed(result.failed);
      router.refresh();
      if (!result.failed.length) onClear();
    } catch (reason) {
      setError(organizationErrorText(reason));
    } finally {
      setBusy(false);
    }
  };

  const audienceOptions: Array<{ value: "ORGANIZATION" | "PUBLIC" | "DRAFT"; label: string }> = [
    { value: "ORGANIZATION", label: "Internal only" },
    ...(!internalOnly ? [{ value: "PUBLIC" as const, label: "Internal & Public" }] : []),
    { value: "DRAFT", label: "Draft" },
  ];

  return (
    <div role="region" aria-label="Bulk course settings" className="space-y-4 rounded-lg border border-primary/40 bg-secondary/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold text-foreground">
          {courseIds.length} {courseIds.length === 1 ? "course" : "courses"} selected
        </p>
        <Button type="button" size="xs" variant="ghost" onClick={onClear}>
          Clear selection
        </Button>
      </div>

      <Field label="Set audience for selected courses">
        <Segmented
          label="Audience for selected courses"
          value={setting}
          onChange={setSetting}
          options={audienceOptions}
        />
      </Field>

      {draft ? (
        <p className="text-xs text-muted-foreground">Selected courses close for enrollment. Prices stay unchanged.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {both ? (
            <>
              <PriceRow
                title="Members price"
                hint="What your org members pay."
                course="selected courses"
                type={internalType}
                price={internalPrice}
                currency={currency}
                onType={setInternalType}
                onPrice={setInternalPrice}
              />
              <PriceRow
                title="Public price"
                hint="What outside learners pay."
                course="selected courses"
                type={pricingType}
                price={price}
                currency={currency}
                onType={setPricingType}
                onPrice={setPrice}
                onCurrency={setCurrency}
              />
            </>
          ) : (
            <PriceRow
              title="Members price"
              hint="One price for your organization members."
              course="selected courses"
              type={pricingType}
              price={price}
              currency={currency}
              onType={setPricingType}
              onPrice={setPrice}
              onCurrency={setCurrency}
            />
          )}
        </div>
      )}

      {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
      {failed.length ? (
        <div role="alert" className="space-y-1 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs">
          <p className="font-medium text-destructive">
            {failed.length} {failed.length === 1 ? "course" : "courses"} could not be updated.
          </p>
          <ul className="list-disc pl-5 text-muted-foreground">
            {failed.map((item) => (
              <li key={item.courseId}>{item.message}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex justify-end">
        <Button type="button" size="sm" disabled={busy || !valid} loading={busy} onClick={() => void apply()}>
          Apply to {courseIds.length} {courseIds.length === 1 ? "course" : "courses"}
        </Button>
      </div>
    </div>
  );
}
