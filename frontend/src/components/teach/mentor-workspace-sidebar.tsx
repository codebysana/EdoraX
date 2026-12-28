"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { TeachIcon, type TeachIconName } from "@/components/teach/teach-icons";
import { WorkspaceAccountMenu } from "@/components/workspace/workspace-account-menu";
import { RoleSwitcher, WorkspaceSwitcher } from "@/components/workspace/workspace-switcher";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { CourseSwitcherDialog, courseCoverSrc } from "@/components/teach/course-switcher-dialog";
import { helpUiCopy } from "@/shared/lib/help-ui-copy";
import type { InstructorAccessView } from "@/shared/lib/instructor-access";
import type { MyOrganization } from "@/shared/api/organizations";

export type MentorSidebarCourse = {
  id: string;
  slug: string;
  title: string;
  coverUrl?: string | null;
  status: string;
  organizationId?: string | null;
  organizationOwned?: boolean;
  chapterCount: number;
  learnerCount: number;
  pendingReviews: number;
  openHelpRequests: number;
  openFeedback?: number;
};

type NavItem = {
  label: string;
  href: string;
  icon: TeachIconName;
  active: boolean;
  count?: number;
  /** Never fetch ahead: the target changes state when opened. */
  noPrefetch?: boolean;
  /** Marks a link that leaves course mode to open a workspace-level queue filtered to this course. */
  leavesCourse?: boolean;
};

/** Course sub-pages that exist on every course and can be kept when switching courses. */
const SAFE_COURSE_SUBPAGES = new Set([
  "edit",
  "preview",
  "reports",
  "diagnostics",
  "activity",
  "scores",
  "integrity",
  "mentees",
  "announce",
  "settings",
]);

function statusLabel(status: string): string {
  const upper = status.toUpperCase();
  if (upper === "PUBLISHED") return "Published";
  if (upper === "ARCHIVED") return "Archived";
  return "Draft";
}

function targetCourseHref(pathname: string, fromSlug: string | null, toSlug: string): string {
  if (!fromSlug) return `/courses/${toSlug}/edit`;
  const prefix = `/courses/${fromSlug}/`;
  if (!pathname.startsWith(prefix)) return `/courses/${toSlug}/edit`;
  const rest = pathname.slice(prefix.length).split("/").filter(Boolean);
  const section = rest[0];
  if (section && rest.length === 1 && SAFE_COURSE_SUBPAGES.has(section)) {
    return `/courses/${toSlug}/${section}`;
  }
  if (section === "mentees") {
    return `/courses/${toSlug}/mentees`;
  }
  return `/courses/${toSlug}/edit`;
}

export function MentorWorkspaceSidebar({
  courses,
  organizationCourses = [],
  user,
  instructorAccess,
  organizations = [],
  signOutAction,
}: {
  courses: MentorSidebarCourse[];
  organizationCourses?: MentorSidebarCourse[];
  user: { name?: string | null; email?: string | null; role?: string };
  instructorAccess: InstructorAccessView;
  organizations?: MyOrganization[];
  signOutAction: () => Promise<void>;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const allKnownCourses = useMemo(
    () => [...courses, ...organizationCourses],
    [courses, organizationCourses]
  );
  const routeCourseSlug = courseSlugFromPath(pathname, allKnownCourses);
  const activeCourse = useMemo(
    () => (routeCourseSlug ? allKnownCourses.find((course) => course.slug === routeCourseSlug) ?? null : null),
    [allKnownCourses, routeCourseSlug]
  );
  const activeOrgId = activeCourse?.organizationId ?? null;
  const activeOrganization = useMemo(
    () => (activeOrgId ? organizations.find((org) => org.id === activeOrgId) ?? null : null),
    [activeOrgId, organizations]
  );
  const switcherCourses = useMemo(
    () => (activeOrgId ? organizationCourses.filter((course) => course.organizationId === activeOrgId) : courses),
    [activeOrgId, courses, organizationCourses]
  );
  const inCourseMode = Boolean(activeCourse);
  const courseBase = activeCourse ? `/courses/${activeCourse.slug}` : null;
  const backHref = activeOrgId ? `/organizations/${encodeURIComponent(activeOrgId)}?tab=courses` : "/courses";
  const backLabel = activeOrgId
    ? activeOrganization?.name ?? "Organization"
    : "Courses";
  const homeHref = activeOrgId ? `/organizations/${encodeURIComponent(activeOrgId)}` : "/workspace";

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSwitcherOpen((prev) => !prev);
      } else if (event.key === "Escape" && mobileNavOpen) {
        event.preventDefault();
        setMobileNavOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileNavOpen]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileNavOpen]);

  const handleSelectCourse = useCallback(
    (course: MentorSidebarCourse) => {
      router.push(targetCourseHref(pathname, routeCourseSlug, course.slug));
    },
    [pathname, routeCourseSlug, router]
  );

  const handleViewAllCourses = useCallback(() => {
    router.push(activeOrgId ? `/organizations/${encodeURIComponent(activeOrgId)}?tab=courses` : "/courses");
  }, [activeOrgId, router]);

  const ownsCourses = courses.length === 0 || courses.some((course) => !course.organizationOwned);

  const total = (pick: (course: MentorSidebarCourse) => number | undefined) =>
    courses.reduce((sum, course) => sum + (pick(course) ?? 0), 0);

  // Mode 1: Workspace navigation (when outside a course)
  const workspaceItems: NavItem[] = [
    {
      label: "Dashboard",
      href: "/workspace",
      icon: "dashboard",
      active: pathname === "/workspace",
    },
    {
      label: "My courses",
      href: "/courses",
      icon: "courses",
      active: pathname === "/courses",
      count: courses.length,
    },
    {
      label: "Courses overview",
      href: "/courses-overview",
      icon: "coursesOverview",
      active: pathname.startsWith("/courses-overview"),
    },
    {
      label: "Audiobooks",
      href: "/workspace/audiobooks",
      icon: "audiobooks",
      active: pathname.startsWith("/workspace/audiobooks"),
    },
    ...(ownsCourses
      ? [
          {
            label: "Wallet & Payouts",
            href: "/wallet",
            icon: "wallet" as const,
            active: pathname.startsWith("/wallet"),
          },
          {
            label: "Campaigns",
            href: "/campaigns",
            icon: "campaigns" as const,
            active: pathname.startsWith("/campaigns"),
          },
        ]
      : []),
  ];

  const teachingItems: NavItem[] = [
    {
      label: "Learners",
      href: "/learners",
      icon: "learners",
      active: pathname.startsWith("/learners"),
      count: total((course) => course.learnerCount),
    },
    {
      label: "Classes",
      href: "/classes",
      icon: "classes",
      active: pathname.startsWith("/classes"),
    },
    {
      label: "Answers to check",
      href: "/review",
      icon: "reviews",
      active: pathname.startsWith("/review"),
      count: total((course) => course.pendingReviews),
    },
    {
      label: helpUiCopy.mentorNav,
      href: "/help",
      icon: "help",
      active: pathname.startsWith("/help"),
      count: total((course) => course.openHelpRequests),
    },
    {
      label: "Feedback",
      href: "/feedback",
      icon: "feedback",
      active: pathname.startsWith("/feedback"),
      count: total((course) => course.openFeedback ?? 0),
    },
    {
      label: "AI grading",
      href: "/ai-grading",
      icon: "aiGrading",
      active: pathname.startsWith("/ai-grading"),
    },
    {
      label: "Organisations",
      href: "/open-organizations",
      noPrefetch: true,
      icon: "organizations",
      active: pathname.startsWith("/organizations"),
    },
  ];

  // Mode 2: Course navigation (when inside /courses/[slug]/*)
  // Organized into 4 intent-led groups so every section is 1 click away with zero duplicate top bars.
  const courseTeachItems: NavItem[] = courseBase
    ? [
        {
          label: "Curriculum",
          href: `${courseBase}/edit`,
          icon: "curriculum",
          active: pathname.endsWith("/edit") || pathname.includes("/chapters/"),
          count: activeCourse?.chapterCount,
        },
        {
          label: "Announcements",
          href: `${courseBase}/announce`,
          icon: "announcements",
          active: pathname.endsWith("/announce"),
        },
        {
          label: "Preview",
          href: `${courseBase}/preview`,
          icon: "preview",
          active: pathname.endsWith("/preview"),
        },
      ]
    : [];

  const courseLearnerItems: NavItem[] =
    courseBase && activeCourse
      ? [
          {
            label: "All learners",
            href: `${courseBase}/mentees`,
            icon: "learners",
            active: pathname.includes("/mentees") || pathname.includes("/integrity"),
            count: activeCourse.learnerCount,
          },
          {
            label: "Answers to check",
            href: activeOrgId
              ? `/organizations/${encodeURIComponent(activeOrgId)}?tab=reviews`
              : `/review?courseId=${encodeURIComponent(activeCourse.id)}`,
            icon: "reviews",
            active: false,
            count: activeCourse.pendingReviews,
            leavesCourse: true,
          },
          {
            label: helpUiCopy.mentorNav,
            href: activeOrgId
              ? `/organizations/${encodeURIComponent(activeOrgId)}?tab=questions`
              : `/help?courseId=${encodeURIComponent(activeCourse.id)}`,
            icon: "help",
            active: false,
            count: activeCourse.openHelpRequests,
            leavesCourse: true,
          },
        ]
      : [];

  const courseInsightItems: NavItem[] = courseBase
    ? [
        {
          label: "Overview",
          href: `${courseBase}/reports`,
          icon: "overview",
          active: pathname.includes("/reports"),
        },
        {
          label: "Where learners struggle",
          href: `${courseBase}/diagnostics`,
          icon: "diagnostics",
          active: pathname.includes("/diagnostics"),
        },
        {
          label: "Learner scores",
          href: `${courseBase}/scores`,
          icon: "scores",
          active: pathname.includes("/scores"),
        },
        {
          label: "Daily activity",
          href: `${courseBase}/activity`,
          icon: "activity",
          active: pathname.includes("/activity"),
        },
      ]
    : [];

  const courseSettingsItems: NavItem[] = courseBase
    ? [
        {
          label: "Course settings",
          href: `${courseBase}/settings`,
          icon: "settings",
          active: pathname.endsWith("/settings"),
        },
      ]
    : [];

  const renderContextBlock = (onNavigate?: () => void) =>
    inCourseMode && activeCourse ? (
      <div className="space-y-2">
        <Link
          href={backHref}
          onClick={onNavigate}
          className="inline-flex max-w-full items-center gap-1.5 rounded-md px-1 py-0.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <TeachIcon name="arrowLeft" className="size-3.5" />
          <span className="truncate">{backLabel}</span>
        </Link>
        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            setSwitcherOpen(true);
          }}
          className="group flex w-full items-center gap-2.5 rounded-lg border border-border bg-background p-2 text-left outline-none transition-colors duration-150 hover:border-foreground/25 hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`Switch course, current course ${activeCourse.title}`}
        >
          <span className="relative size-8 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
            <Image
              unoptimized
              src={courseCoverSrc(activeCourse)}
              alt=""
              fill
              sizes="32px"
              className="object-cover"
            />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold leading-tight text-foreground">
              {activeCourse.title}
            </span>
            <span className="mt-0.5 block truncate text-[11px] leading-tight text-muted-foreground">
              {statusLabel(activeCourse.status)} · {activeCourse.learnerCount}{" "}
              {activeCourse.learnerCount === 1 ? "learner" : "learners"}
            </span>
          </span>
          <TeachIcon name="switcher" className="size-3.5 text-muted-foreground transition-colors group-hover:text-foreground" />
        </button>
      </div>
    ) : (
      <button
        type="button"
        onClick={() => {
          onNavigate?.();
          setSwitcherOpen(true);
        }}
        className="flex w-full items-center gap-2 rounded-lg border border-border bg-background px-2.5 py-2 text-left text-sm text-muted-foreground outline-none transition-colors duration-150 hover:border-foreground/25 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Jump to a course"
      >
        {courses.length > 0 ? (
          <span className="flex shrink-0 -space-x-1.5" aria-hidden>
            {courses.slice(0, 3).map((course) => (
              <span
                key={course.id}
                className="relative size-5 overflow-hidden rounded border border-background bg-muted ring-1 ring-border"
              >
                <Image
                  unoptimized
                  src={courseCoverSrc(course)}
                  alt=""
                  fill
                  sizes="20px"
                  className="object-cover"
                />
              </span>
            ))}
          </span>
        ) : (
          <TeachIcon name="search" className="size-3.5" />
        )}
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium">Jump to course...</span>
        <kbd className="rounded border border-border bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
          ⌘K
        </kbd>
      </button>
    );

  const renderNavGroups = (touch?: boolean, onNavigate?: () => void) =>
    inCourseMode ? (
      <>
        <SidebarGroup label="Teach" items={courseTeachItems} touch={touch} onNavigate={onNavigate} />
        <SidebarGroup label="Learners" items={courseLearnerItems} touch={touch} onNavigate={onNavigate} />
        <SidebarGroup label="Insights" items={courseInsightItems} touch={touch} onNavigate={onNavigate} />
        <SidebarGroup label="Settings" items={courseSettingsItems} touch={touch} onNavigate={onNavigate} />
      </>
    ) : (
      <>
        <SidebarGroup label="Workspace" items={workspaceItems} touch={touch} onNavigate={onNavigate} />
        <SidebarGroup label="Teaching" items={teachingItems} touch={touch} onNavigate={onNavigate} />
      </>
    );

  return (
    <>
      {/* Mobile top bar */}
      <div className="sticky top-0 z-40 flex h-14 items-center justify-between gap-2 border-b border-border bg-background/95 px-3 backdrop-blur sm:px-4 lg:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="grid size-10 shrink-0 place-items-center rounded-lg border border-border bg-card text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={inCourseMode ? "Open course navigation" : "Open instructor navigation"}
            aria-expanded={mobileNavOpen}
            aria-controls="mobile-teach-drawer"
          >
            <TeachIcon name="menu" className="size-5" />
          </button>
          {activeCourse ? (
            <button
              type="button"
              onClick={() => setSwitcherOpen(true)}
              className="inline-flex h-10 min-w-0 max-w-[12.5rem] items-center gap-2 rounded-lg border border-border bg-card px-2 text-left text-xs font-medium text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Switch course"
            >
              <span className="relative size-5 shrink-0 overflow-hidden rounded border border-border bg-muted">
                <Image
                  unoptimized
                  src={courseCoverSrc(activeCourse)}
                  alt=""
                  fill
                  sizes="20px"
                  className="object-cover"
                />
              </span>
              <span className="truncate font-semibold">{activeCourse.title}</span>
              <TeachIcon name="switcher" className="size-3.5 text-muted-foreground" />
            </button>
          ) : (
            <Link href={homeHref} className="inline-flex shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Logo size="sm" />
            </Link>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <NotificationBell />
          <WorkspaceSwitcher organizations={organizations} activeOrganizationId={activeOrgId} compact />
          <RoleSwitcher
            current="teach"
            userRole={user.role}
            instructorAccess={instructorAccess}
            organization={activeOrganization}
            compact
          />
          <WorkspaceAccountMenu current="teach" user={user} signOutAction={signOutAction} compact />
        </div>
      </div>

      {/* Mobile slide-over navigation drawer (mirrors desktop groups 1:1 with 44px touch targets) */}
      {mobileNavOpen ? (
        <div
          id="mobile-teach-drawer"
          role="dialog"
          aria-modal="true"
          aria-label={inCourseMode ? "Course navigation" : "Instructor workspace navigation"}
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            className="fixed inset-0 bg-foreground/30 transition-opacity"
            aria-hidden
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 flex h-full w-[min(19rem,calc(100vw-2.5rem))] flex-col border-r border-border bg-card">
            <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
              <Link
                href={homeHref}
                onClick={() => setMobileNavOpen(false)}
                className="inline-flex outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Logo size="sm" />
              </Link>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="grid size-10 place-items-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Close navigation"
              >
                <TeachIcon name="close" className="size-5" />
              </button>
            </div>

            <div className="shrink-0 border-b border-border p-3">
              {renderContextBlock(() => setMobileNavOpen(false))}
            </div>

            <nav
              aria-label={inCourseMode ? "Course navigation" : "Instructor workspace"}
              className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3"
            >
              {renderNavGroups(true, () => setMobileNavOpen(false))}
              {user.role === "ADMIN" ? (
                <div className="border-t border-border pt-3">
                  <Link
                    href="/admin"
                    onClick={() => setMobileNavOpen(false)}
                    className="flex min-h-11 items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <TeachIcon name="admin" className="size-4" />
                    <span className="min-w-0 flex-1 truncate">Admin console</span>
                  </Link>
                </div>
              ) : null}
            </nav>
          </div>
        </div>
      ) : null}

      {/* Desktop persistent left sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 border-r border-border bg-card lg:flex lg:flex-col">
        <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-4">
          <Link href={homeHref} className="inline-flex outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Logo size="sm" />
          </Link>
          <NotificationBell />
        </div>

        {!inCourseMode || organizations.length > 0 ? (
          <div className="shrink-0 border-b border-border px-3 py-2.5">
            <WorkspaceSwitcher organizations={organizations} activeOrganizationId={activeOrgId} />
          </div>
        ) : null}

        <div className="shrink-0 border-b border-border p-3">{renderContextBlock()}</div>

        <nav
          aria-label={inCourseMode ? "Course navigation" : "Instructor workspace"}
          className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-3"
        >
          {renderNavGroups(false)}
        </nav>

        <div className="shrink-0 space-y-1 border-t border-border p-2">
          <RoleSwitcher
            current="teach"
            userRole={user.role}
            instructorAccess={instructorAccess}
            organization={activeOrganization}
          />
          <WorkspaceAccountMenu current="teach" user={user} signOutAction={signOutAction} />
        </div>
      </aside>

      <CourseSwitcherDialog
        open={switcherOpen}
        onClose={() => setSwitcherOpen(false)}
        courses={switcherCourses}
        activeCourseSlug={routeCourseSlug}
        onSelectCourse={handleSelectCourse}
        onViewAllCourses={handleViewAllCourses}
        allCoursesLabel={activeOrgId ? `Manage organization courses (${switcherCourses.length})` : undefined}
      />
    </>
  );
}

function SidebarGroup({
  label,
  items,
  touch = false,
  onNavigate,
}: {
  label: string;
  items: NavItem[];
  touch?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <div>
      <p className="px-2.5 text-xs font-medium text-muted-foreground">{label}</p>
      <div className="mt-1 space-y-0.5">
        {items.map((item) => (
          <Link
            key={item.href + item.label}
            href={item.href}
            prefetch={item.noPrefetch ? false : undefined}
            aria-current={item.active ? "page" : undefined}
            onClick={onNavigate}
            className={cn(
              "group flex items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring",
              touch ? "min-h-11 py-2" : "min-h-8 py-1.5",
              item.active
                ? "bg-primary/10 font-semibold text-primary"
                : "font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground"
            )}
          >
            <TeachIcon
              name={item.icon}
              className={cn(
                "size-[17px] transition-colors",
                item.active ? "text-primary" : "text-muted-foreground/85 group-hover:text-foreground"
              )}
            />
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            {item.count !== undefined && item.count > 0 ? (
              <span
                className={cn(
                  "min-w-5 rounded-full px-1.5 py-0.5 text-center text-[11px] leading-none tabular-nums",
                  item.active
                    ? "bg-primary/15 font-semibold text-primary"
                    : "bg-muted font-medium text-muted-foreground"
                )}
              >
                {item.count > 99 ? "99+" : item.count}
              </span>
            ) : item.leavesCourse ? (
              <TeachIcon
                name="arrowUpRight"
                className="size-3.5 text-muted-foreground/60 opacity-0 transition-opacity group-hover:opacity-100"
              />
            ) : null}
          </Link>
        ))}
      </div>
    </div>
  );
}

function courseSlugFromPath(pathname: string, courses: MentorSidebarCourse[]): string | null {
  const match = pathname.match(/^\/courses\/([^/]+)(?:\/|$)/);
  const slug = match?.[1];
  return slug && courses.some((course) => course.slug === slug) ? slug : null;
}
