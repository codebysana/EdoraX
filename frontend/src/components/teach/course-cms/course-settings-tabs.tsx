"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { TeachIcon } from "@/components/teach/teach-icons";
import type { CourseSettingsView } from "@/shared/api/teach";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  SETTINGS_GROUPS,
  groupLabelFor,
  resolveSettingsGroup,
  searchSettingsIndex,
  type SettingsGroupId,
  type SettingsIndexEntry,
} from "@/lib/course-settings-index";
import {
  CourseAiGradingSummary,
  CourseSettings,
  type CourseSettingsDirty,
} from "./course-settings";

const subscribeToHash = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

function DisabledSplitRow({
  id,
  title,
  description,
  reason,
  actionHref,
  actionLabel,
}: {
  id?: string;
  title: string;
  description: string;
  reason: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-24 grid items-start gap-4 border-t border-border pt-7 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8"
    >
      <div className="min-w-0 space-y-1.5">
        <h2 className="text-[15px] font-semibold tracking-tight text-foreground">{title}</h2>
        <p className="text-[13px] leading-relaxed text-muted-foreground">{description}</p>
        {actionHref && actionLabel ? (
          <Link
            href={actionHref}
            className="inline-flex items-center gap-1 pt-1 text-[13px] font-medium text-primary hover:underline"
          >
            <span>{actionLabel}</span>
            <TeachIcon name="arrowRight" className="size-3.5" />
          </Link>
        ) : null}
      </div>
      <div className="rounded-xl border border-border bg-card px-5 py-4">
        <div className="flex items-start gap-2.5 text-[13px] leading-relaxed text-muted-foreground">
          <TeachIcon name="lock" className="mt-0.5 size-4 text-muted-foreground/80" />
          <p className="m-0">{reason}</p>
        </div>
      </div>
    </section>
  );
}

export function CourseSettingsTabs({
  course,
  certificate,
  integrity,
  coupons,
  team,
  transfer,
  zipUpdate,
  lifecycle,
}: {
  course: CourseSettingsView;
  certificate: ReactNode;
  integrity: ReactNode;
  coupons: ReactNode;
  team: ReactNode;
  transfer: ReactNode;
  zipUpdate: ReactNode;
  lifecycle: ReactNode;
}) {
  const hash = useSyncExternalStore(
    subscribeToHash,
    () => window.location.hash.slice(1),
    () => ""
  );
  const [, setClicks] = useState(0);
  const [query, setQuery] = useState("");
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const [dirty, setDirty] = useState<CourseSettingsDirty>({
    details: false,
    learning: false,
    pricing: false,
  });
  const onDirtyChange = useCallback((next: CourseSettingsDirty) => setDirty(next), []);

  const active: SettingsGroupId = resolveSettingsGroup(hash);
  const searchResults = useMemo(() => searchSettingsIndex(query), [query]);
  const isSearching = query.trim().length > 0;

  useEffect(() => {
    const activeTab = document.getElementById(`settings-tab-${active}`);
    activeTab?.scrollIntoView({ behavior: "instant", inline: "nearest", block: "nearest" });
  }, [active]);

  useEffect(() => {
    if (!isSearching) return;
    const onPointerDown = (event: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target as Node)) {
        setQuery("");
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setQuery("");
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isSearching]);

  function choose(id: SettingsGroupId, anchorId?: string) {
    window.history.replaceState(null, "", `#${id}`);
    setClicks((count) => count + 1);
    if (anchorId) {
      requestAnimationFrame(() => {
        document.getElementById(anchorId)?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }

  function openSearchResult(entry: SettingsIndexEntry) {
    setQuery("");
    choose(entry.group, entry.anchorId);
  }

  const formSection =
    active === "details"
      ? "details"
      : active === "experience"
        ? "learning"
        : active === "pricing" && !course.pricingManagedByOrganization
          ? "pricing"
          : null;

  const isGroupDirty = (id: SettingsGroupId) =>
    (id === "details" && dirty.details) ||
    (id === "experience" && dirty.learning) ||
    (id === "pricing" && dirty.pricing);

  const isGroupOrgManaged = (id: SettingsGroupId) =>
    id === "pricing" && course.pricingManagedByOrganization;

  return (
    <div className="max-w-5xl space-y-7">
      {/* Single clean top settings bar: 5 fixed groups + inline search popover */}
      <div className="flex flex-col gap-3 border-b border-border pb-3 lg:flex-row lg:items-center lg:justify-between lg:pb-0">
        <div
          role="tablist"
          aria-label="Course settings groups"
          className="flex min-w-0 gap-1 overflow-x-auto [scrollbar-width:none] lg:gap-5"
        >
          {SETTINGS_GROUPS.map((group) => {
            const selected = active === group.id;
            const unsaved = isGroupDirty(group.id);
            const locked = isGroupOrgManaged(group.id);
            return (
              <button
                key={group.id}
                type="button"
                role="tab"
                id={`settings-tab-${group.id}`}
                aria-selected={selected}
                aria-controls={`settings-panel-${group.id}`}
                onClick={() => choose(group.id)}
                className={cn(
                  "relative -mb-px inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-2 text-sm outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring lg:px-0.5",
                  selected
                    ? "border-primary font-semibold text-primary"
                    : "border-transparent font-medium text-muted-foreground hover:text-foreground"
                )}
              >
                <span>{group.label}</span>
                {unsaved ? (
                  <span
                    className="size-1.5 shrink-0 rounded-full bg-amber-500"
                    aria-label="unsaved changes"
                  />
                ) : null}
                {locked ? (
                  <TeachIcon
                    name="lock"
                    className="size-3.5 text-muted-foreground"
                    aria-label="Managed by organization"
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        <div ref={searchBoxRef} className="relative shrink-0 lg:mb-2 lg:w-60">
          <TeachIcon
            name="search"
            className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="text"
            role="searchbox"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find a setting..."
            aria-label="Find a course setting"
            className="h-9 rounded-lg border-border bg-card pl-8.5 pr-8 text-[13px]"
          />
          {isSearching ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear settings search"
              className="absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <TeachIcon name="close" className="size-3.5" />
            </button>
          ) : null}

          {isSearching ? (
            <div
              role="region"
              aria-label="Matching settings"
              className="absolute right-0 top-[calc(100%+6px)] z-30 w-full min-w-[18rem] overflow-hidden rounded-xl border border-border bg-card shadow-lg sm:w-80"
            >
              {searchResults.length > 0 ? (
                <ul className="max-h-80 divide-y divide-border overflow-y-auto">
                  {searchResults.map((entry) => (
                    <li key={entry.id}>
                      <button
                        type="button"
                        onClick={() => openSearchResult(entry)}
                        className="flex w-full flex-col gap-0.5 px-3.5 py-2.5 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:bg-muted/60"
                      >
                        <span className="flex items-center justify-between gap-2 text-[13px] font-medium text-foreground">
                          <span className="truncate">{entry.label}</span>
                          <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {groupLabelFor(entry.group)}
                          </span>
                        </span>
                        <span className="text-xs leading-snug text-muted-foreground">
                          {entry.description}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-3.5 py-4 text-xs text-muted-foreground">
                  No setting matches &ldquo;{query.trim()}&rdquo;. Try coupon, camera, certificate,
                  transfer, ZIP, or delete.
                </p>
              )}
            </div>
          ) : null}
        </div>
      </div>

      {/* Shared form stays mounted so unsaved edits survive tab switches */}
      <div
        role="tabpanel"
        id={`settings-panel-${active}`}
        aria-labelledby={`settings-tab-${active}`}
        hidden={formSection === null}
      >
        <CourseSettings
          key={course.id}
          course={course}
          section={formSection}
          onDirtyChange={onDirtyChange}
        />
      </div>

      {/* Group 1 extra rows: ZIP updates + Course lifecycle */}
      <div hidden={active !== "details"} className="space-y-7">
        {zipUpdate ? (
          <section
            id="course-zip-update"
            aria-labelledby="course-zip-heading"
            className="scroll-mt-24 grid items-start gap-4 border-t border-border pt-7 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8"
          >
            <div className="min-w-0 space-y-1.5">
              <h2 id="course-zip-heading" className="text-[15px] font-semibold tracking-tight text-foreground">
                Update course from ZIP
              </h2>
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                Upload a newer course package to preview module changes and publish updates.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card px-5 py-4">
              <p className="m-0 text-[13px] text-muted-foreground">
                Import updated Markdown chapters and media from a ZIP archive.
              </p>
              <div className="shrink-0">{zipUpdate}</div>
            </div>
          </section>
        ) : (
          <DisabledSplitRow
            id="course-zip-update"
            title="Update course from ZIP"
            description="Bulk-update modules and chapters from a packaged archive."
            reason="ZIP package updates are not enabled on your account. Edit modules and chapters directly in Curriculum."
          />
        )}

        <section
          id="course-lifecycle"
          aria-labelledby="course-lifecycle-heading"
          className="scroll-mt-24 grid items-start gap-4 border-t border-border pt-7 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8"
        >
          <div className="min-w-0 space-y-1.5">
            <h2 id="course-lifecycle-heading" className="text-[15px] font-semibold tracking-tight text-foreground">
              Archive or delete course
            </h2>
            <p className="text-[13px] leading-relaxed text-muted-foreground">
              Close new enrollments by archiving, return an empty course to draft, or permanently
              remove all content and learner records.
            </p>
          </div>
          <div className="rounded-xl border border-destructive/25 bg-card px-5 py-4">
            {lifecycle}
          </div>
        </section>
      </div>

      {/* Group 2 extra row: Certificate */}
      <div hidden={active !== "experience"} className="border-t border-border pt-7">
        <div className="grid items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8">
          <div className="min-w-0 space-y-1.5">
            <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
              Certificate design
            </h2>
            <p className="text-[13px] leading-relaxed text-muted-foreground">
              Choose the certificate layout learners earn when they finish this course.
            </p>
          </div>
          <div className="min-w-0">{certificate}</div>
        </div>
      </div>

      {/* Group 3: Assessment & integrity */}
      <div
        role="tabpanel"
        id="settings-panel-assessment"
        aria-labelledby="settings-tab-assessment"
        hidden={active !== "assessment"}
        className="space-y-7"
      >
        {integrity}

        <div id="ai-grading-section" className="scroll-mt-24 border-t border-border pt-7">
          {course.aiGrading ? (
            <CourseAiGradingSummary course={course} />
          ) : (
            <section className="grid items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8">
              <div className="min-w-0 space-y-1.5">
                <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
                  AI grading
                </h2>
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  Workspace defaults applied to open-ended questions and first-pass review drafts.
                </p>
                <Link
                  href="/ai-grading"
                  className="inline-flex items-center gap-1 pt-1 text-[13px] font-medium text-primary hover:underline"
                >
                  <span>Open AI grading</span>
                  <TeachIcon name="arrowRight" className="size-3.5" />
                </Link>
              </div>
              <div className="rounded-xl border border-border bg-card px-5 py-4">
                <div className="flex items-start gap-2.5 text-[13px] leading-relaxed text-muted-foreground">
                  <TeachIcon name="lock" className="mt-0.5 size-4 text-muted-foreground/80" />
                  <p className="m-0">
                    Workspace AI grading is not active on this course. Configure defaults in AI
                    grading, or enable learner-key auto-grading under Learner experience.
                  </p>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Group 4 extra rows: Pricing (org-managed fallback + coupons) */}
      <div hidden={active !== "pricing"} className="space-y-7">
        {course.pricingManagedByOrganization ? (
          <section
            id="pricing"
            className="scroll-mt-24 grid items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8"
          >
            <div className="min-w-0 space-y-1.5">
              <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
                Pricing & coupons
              </h2>
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                Enrollment price, currency, and promo codes for learners.
              </p>
              {course.organizationId ? (
                <Link
                  href={`/organizations/${encodeURIComponent(course.organizationId)}?tab=courses`}
                  className="inline-flex items-center gap-1 pt-1 text-[13px] font-medium text-primary hover:underline"
                >
                  <span>Open organization courses</span>
                  <TeachIcon name="arrowRight" className="size-3.5" />
                </Link>
              ) : null}
            </div>
            <div className="rounded-xl border border-border bg-card px-5 py-4">
              <div className="flex items-start gap-2.5 text-[13px] leading-relaxed text-muted-foreground">
                <TeachIcon name="lock" className="mt-0.5 size-4 text-muted-foreground/80" />
                <p className="m-0">
                  Pricing and discount coupons for organization courses are managed by your
                  organization admins so catalog and internal seat billing stay consistent.
                </p>
              </div>
            </div>
          </section>
        ) : (
          <div id="course-coupons-section" className="scroll-mt-24">
            {coupons ? (
              <div className="grid items-start gap-4 border-t border-border pt-7 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8">
                <div className="min-w-0 space-y-1.5">
                  <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
                    Discount coupons
                  </h2>
                  <p className="text-[13px] leading-relaxed text-muted-foreground">
                    Create percentage-off promo codes for paid enrollments in this course.
                  </p>
                </div>
                <div className="min-w-0">{coupons}</div>
              </div>
            ) : (
              <DisabledSplitRow
                title="Discount coupons"
                description="Create percentage-off promo codes for paid enrollments."
                reason="This course is currently free. Switch enrollment type to Paid above and save changes to create discount coupons."
              />
            )}
          </div>
        )}
      </div>

      {/* Group 5: People & access */}
      <div
        role="tabpanel"
        id="settings-panel-people"
        aria-labelledby="settings-tab-people"
        hidden={active !== "people"}
        className="space-y-7"
      >
        <div className="grid items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8">
          <div className="min-w-0 space-y-1.5">
            <h2 className="text-[15px] font-semibold tracking-tight text-foreground">Course team</h2>
            <p className="text-[13px] leading-relaxed text-muted-foreground">
              Invite mentors and co-instructors who can edit lessons, answer questions, and review
              learner work.
            </p>
          </div>
          <div className="min-w-0">{team}</div>
        </div>

        <div id="course-transfer-section" className="scroll-mt-24">
          {transfer ? (
            <div className="grid items-start gap-4 border-t border-border pt-7 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8">
              <div className="min-w-0 space-y-1.5">
                <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
                  Hand over course
                </h2>
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  Move this course into an organization workspace or transfer ownership to another
                  mentor.
                </p>
              </div>
              <div className="min-w-0">{transfer}</div>
            </div>
          ) : (
            <DisabledSplitRow
              title="Hand over course"
              description="Move this course into an organization or transfer ownership to another mentor."
              reason={
                course.organizationId
                  ? "This course belongs to an organization. Ownership transfers are only available for personal courses."
                  : "Ownership transfer is not currently available for this course."
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}
