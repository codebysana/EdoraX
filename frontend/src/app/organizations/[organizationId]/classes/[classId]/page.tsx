import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Calendar, Users } from "lucide-react";
import type { ClassCourseOptionsView, ClassGradebookView, TeachClassDetail } from "@/shared/api/classes";
import type { MyOrganizationsView, OrganizationDetail } from "@/shared/api/organizations";
import { requireVerifiedUser } from "@/server/auth/guards";
import { signOutAction } from "@/server/auth/actions";
import { ApiError } from "@/lib/api-client";
import { serverApiFetch } from "@/lib/api-server";
import { countLabel, organizationHref } from "@/lib/organizations";
import { buttonVariants } from "@/components/ui/button";
import { OrganizationShell } from "@/components/organizations/organization-shell";
import { ClassTabs } from "@/components/classes/class-tabs";
import { CopyJoinLinkButton } from "@/components/classes/copy-join-link-button";
import { DateRange } from "@/components/classes/local-date";
import { DueDatesPanel } from "@/components/classes/due-dates-panel";
import { GradebookTable } from "@/components/classes/gradebook-table";
import { RosterPanel } from "@/components/classes/roster-panel";
import { SettingsPanel } from "@/components/classes/settings-panel";

export const metadata: Metadata = { title: "Class" };

function initialsFor(label: string): string {
  const parts = label.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

export default async function OrganizationClassPage({
  params,
}: {
  params: Promise<{ organizationId: string; classId: string }>;
}) {
  const { organizationId, classId } = await params;
  const user = await requireVerifiedUser();
  const back = `${organizationHref(organizationId)}?tab=classes`;
  const id = encodeURIComponent(classId);

  let loaded: [
    TeachClassDetail,
    ClassGradebookView,
    ClassCourseOptionsView,
    OrganizationDetail,
    MyOrganizationsView,
  ];
  try {
    loaded = await Promise.all([
      serverApiFetch<TeachClassDetail>(`/api/v1/teach/classes/${id}`),
      serverApiFetch<ClassGradebookView>(`/api/v1/teach/classes/${id}/gradebook`),
      serverApiFetch<ClassCourseOptionsView>(`/api/v1/teach/classes/course-options?organizationId=${encodeURIComponent(organizationId)}`),
      serverApiFetch<OrganizationDetail>(`/api/v1/organizations/${encodeURIComponent(organizationId)}`),
      serverApiFetch<MyOrganizationsView>("/api/v1/organizations"),
    ]);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) {
      return (
        <div className="mx-auto w-full max-w-xl px-4 py-16 text-center sm:px-6">
          <h1 className="text-2xl font-semibold tracking-tight">You cannot open this class</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Only the teacher of a class and the organization admins can open it.
          </p>
          <Link href={back} className={buttonVariants({ className: "mt-6" })}>
            Back to classes
          </Link>
        </div>
      );
    }
    throw error;
  }

  const [detail, gradebook, { courses: options }, orgDetail, { organizations }] = loaded;
  // The class in the URL must belong to the organization in the URL.
  if (detail.organization?.id !== organizationId) {
    return (
      <div className="mx-auto w-full max-w-xl px-4 py-16 text-center sm:px-6">
        <h1 className="text-2xl font-semibold tracking-tight">You cannot open this class</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          This class does not belong to this organization.
        </p>
        <Link href={back} className={buttonVariants({ className: "mt-6" })}>
          Back to classes
        </Link>
      </div>
    );
  }
  const isCompany = orgDetail.type === "COMPANY";
  const groupNoun = isCompany ? "team" : "class";
  const memberNoun = isCompany ? "employee" : "student";
  const memberPlural = isCompany ? "employees" : "students";
  const isAdmin = orgDetail.viewerRole === "ADMIN";
  const isMentor = orgDetail.viewerRole === "MENTOR";

  const sidebarSections = [
    { key: "overview", label: "Overview" },
    ...(isAdmin || isMentor ? [{ key: "monitoring", label: "Monitoring" }] : []),
    ...(isAdmin ? [{ key: "analytics", label: "Analytics" }] : []),
    { key: "classes", label: "Classes" },
    ...(isAdmin || isMentor ? [{ key: "reviews", label: "Reviews" }, { key: "questions", label: "Questions" }] : []),
    { key: "people", label: "People" },
    ...(isAdmin || isMentor ? [{ key: "courses", label: "Courses" }, { key: "reports", label: "Reports" }] : []),
    ...(isAdmin
      ? [
          { key: "enrollments", label: "Enrollments" },
          ...(orgDetail.type === "EDUCATION"
            ? [{ key: "instructors", label: "Instructors" }, { key: "campaigns", label: "Discounts" }]
            : [{ key: "compliance", label: "Compliance" }]),
          { key: "billing", label: "Billing" },
          { key: "approvals", label: "Approvals" },
          { key: "audit", label: "Audit log" },
          { key: "invites", label: "Invites" },
          { key: "settings", label: "Settings" },
        ]
      : []),
  ];

  const learnerIds = new Set(detail.members.map((member) => member.userId));
  const teacher = orgDetail.classes.find((item) => item.id === detail.id)?.teacher;
  const lead = isAdmin && teacher
    ? {
        current: teacher,
        choices: orgDetail.members
          .filter((member) => member.role !== "LEARNER" && !learnerIds.has(member.userId))
          .map((member) => ({ id: member.userId, name: member.name })),
      }
    : undefined;

  // Compute class KPIs from live member/gradebook data
  const memberProgresses = detail.members.flatMap((m) =>
    m.courses.filter((c) => c.state === "active" || c.state === "completed").map((c) => c.percentComplete),
  );
  const avgProgress =
    memberProgresses.length > 0
      ? Math.round(memberProgresses.reduce((sum, v) => sum + v, 0) / memberProgresses.length)
      : 0;
  const totalLate = gradebook.rows.reduce((sum, row) => sum + row.lateCount, 0);

  return (
    <OrganizationShell
      user={user}
      signOutAction={signOutAction}
      organizations={organizations}
      organization={{ id: orgDetail.id, type: orgDetail.type }}
      sections={sidebarSections}
      activeKey="classes"
    >
      <div className="space-y-6">
        {/* Flat enterprise breadcrumb + utility header */}
        <header className="space-y-4 border-b border-border pb-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href={back}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" aria-hidden />
              <span>
                {orgDetail.name} / {isCompany ? "Teams" : "Classes"}
              </span>
            </Link>

            {teacher ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Users className="size-3.5" aria-hidden />
                <span>
                  Lead: <span className="font-medium text-foreground">{teacher.name}</span>
                </span>
              </span>
            ) : null}
          </div>

          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-start gap-3.5">
              <div
                aria-hidden
                className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-sm font-semibold text-primary"
              >
                {initialsFor(detail.name)}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="min-w-0 break-words text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                    {detail.name}
                  </h1>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                      detail.archived
                        ? "bg-muted text-muted-foreground"
                        : "bg-ok-soft text-ok"
                    }`}
                  >
                    <span
                      aria-hidden
                      className={`inline-block size-1.5 rounded-[2px] ${
                        detail.archived ? "bg-muted-foreground/50" : "bg-ok"
                      }`}
                    />
                    {detail.archived ? "Archived" : "Active"}
                  </span>
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                  {detail.courses.length > 0 ? (
                    <span className="truncate">
                      {detail.courses.map((c) => c.title).join(" · ")}
                    </span>
                  ) : (
                    <span>No courses assigned yet</span>
                  )}
                  {detail.startsAt || detail.endsAt ? (
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Calendar className="size-3" aria-hidden />
                      <DateRange startsAt={detail.startsAt} endsAt={detail.endsAt} />
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2.5 self-start rounded-lg border border-border bg-card px-3 py-1.5 lg:self-center">
              <span className="text-xs text-muted-foreground">Join code</span>
              <code className="rounded bg-muted/70 px-1.5 py-0.5 font-mono text-xs font-semibold tracking-wide text-foreground">
                {detail.joinCode}
              </code>
              <CopyJoinLinkButton
                joinUrl={detail.joinUrl}
                size="xs"
                variant="secondary"
                className="h-7 bg-secondary text-primary hover:bg-secondary/80"
              />
            </div>
          </div>
        </header>

        {/* Unified 4-column hairline KPI strip */}
        <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-4">
          <div className="border-b border-r border-border px-5 py-4 lg:border-b-0">
            <dt className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <span aria-hidden className="inline-block size-1.5 rounded-[2px] bg-primary" />
              {isCompany ? "Employees" : "Students"}
            </dt>
            <dd className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                {detail.memberCount}
              </span>
              <span className="text-xs text-muted-foreground">
                {countLabel(detail.memberCount, memberNoun, memberPlural).replace(/^\d+\s+/, "")}
              </span>
            </dd>
          </div>

          <div className="border-b border-border px-5 py-4 lg:border-b-0 lg:border-r">
            <dt className="text-xs font-medium text-muted-foreground">Average progress</dt>
            <dd className="mt-1.5 flex items-center gap-3">
              <span className="text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                {avgProgress}%
              </span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                <div
                  className={`h-full rounded-full ${avgProgress >= 100 ? "bg-ok" : "bg-primary"}`}
                  style={{ width: `${avgProgress}%` }}
                />
              </div>
            </dd>
          </div>

          <div className="border-r border-border px-5 py-4">
            <dt className="text-xs font-medium text-muted-foreground">Assigned courses</dt>
            <dd className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                {detail.courses.length}
              </span>
              <span className="text-xs text-muted-foreground">
                {detail.courses.length === 1 ? "course" : "courses"}
              </span>
            </dd>
          </div>

          <div className="px-5 py-4">
            <dt className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <span
                aria-hidden
                className={`inline-block size-1.5 rounded-[2px] ${
                  totalLate > 0 ? "bg-destructive" : "bg-ok"
                }`}
              />
              Late deadlines
            </dt>
            <dd className="mt-1.5 flex items-baseline gap-1.5">
              <span
                className={`text-2xl font-semibold tabular-nums tracking-tight ${
                  totalLate > 0 ? "text-destructive" : "text-foreground"
                }`}
              >
                {totalLate}
              </span>
              <span className="text-xs text-muted-foreground">
                {totalLate === 0 ? "on track" : "overdue"}
              </span>
            </dd>
          </div>
        </dl>

        <ClassTabs
          label={`${groupNoun} sections`}
          panels={[
            { key: "gradebook", label: "Gradebook", node: <GradebookTable classId={detail.id} gradebook={gradebook} organizationId={orgDetail.id} /> },
            {
              key: "learners",
              label: isCompany ? "Employees" : "Students",
              node: <RosterPanel detail={detail} organizationId={orgDetail.id} />,
            },
            { key: "due-dates", label: "Due dates", node: <DueDatesPanel detail={detail} /> },
            { key: "settings", label: "Settings", node: <SettingsPanel detail={detail} options={options} lead={lead} /> },
          ]}
        />
      </div>
    </OrganizationShell>
  );
}
