"use client";

import { Fragment, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LineChart,
  LogOut,
  MoreHorizontal,
  Search,
  ShieldCheck,
  Trash2,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { ReducedMotionConfig } from "@animate-ui/react/utils/motion";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { apiFetch } from "@/lib/api-client";
import {
  APPROVAL_SENT_MESSAGE,
  isHeldForApproval,
  organizationErrorText,
  organizationRoleLabel,
} from "@/lib/organizations";
import { cn } from "@/lib/utils";
import { LocalDate } from "@/components/classes/local-date";
import { ClassOnlyStudents, filterClassOnlyStudents } from "@/components/organizations/class-only-students";
import type { OrganizationDetail, OrganizationMemberRow, OrganizationRole } from "@/shared/api/organizations";
import { FilterDropdown, StatusSwatch, UnderlineTabBar } from "./company-dashboard-primitives";

type Pending = { kind: "remove" | "role" | "leave"; userId: string; role?: OrganizationRole };

const PAGE_SIZES = [10, 25, 50] as const;

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

export function OrganizationPeople({ detail, viewerId }: { detail: OrganizationDetail; viewerId: string }) {
  const router = useRouter();
  const isCompany = detail.type === "COMPANY";
  const isAdmin = detail.viewerRole === "ADMIN";
  const canInspectLearners = isAdmin || detail.viewerRole === "MENTOR";

  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<OrganizationRole | "ALL">("LEARNER");
  const [classFilter, setClassFilter] = useState<string>("ALL");
  const [classSearch, setClassSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const base = `/api/v1/organizations/${encodeURIComponent(detail.id)}/members`;
  const activeClasses = useMemo(() => detail.classes.filter((c) => !c.archived), [detail.classes]);
  const filteredClasses = useMemo(() => {
    const q = classSearch.trim().toLowerCase();
    if (!q) return activeClasses;
    return activeClasses.filter(
      (c) => c.name.toLowerCase().includes(q) || c.teacher.name.toLowerCase().includes(q),
    );
  }, [activeClasses, classSearch]);
  const classNameMap = useMemo(
    () => new Map(detail.classes.map((c) => [c.id, c.name])),
    [detail.classes],
  );
  const openClassIds = useMemo(
    () => new Set(detail.classes.filter((c) => c.canOpen).map((c) => c.id)),
    [detail.classes],
  );

  const classOnly = useMemo(() => detail.classOnlyStudents ?? [], [detail.classOnlyStudents]);
  const roleCounts = useMemo(() => {
    const counts: Record<OrganizationRole | "ALL", number> = {
      ALL: detail.members.length + classOnly.length,
      LEARNER: classOnly.length,
      MENTOR: 0,
      ADMIN: 0,
    };
    for (const m of detail.members) counts[m.role] += 1;
    return counts;
  }, [detail.members, classOnly.length]);

  const memberLabel = isCompany ? "Employee" : "Student";
  const memberPlural = isCompany ? "Employees" : "Students";
  const mentorPlural = isCompany ? "Instructors" : "Mentors";
  const groupLabel = isCompany ? "Teams" : "Classes";
  const groupSingular = isCompany ? "team" : "class";

  const visibleMembers = useMemo(
    () =>
      detail.members.filter((member) => {
        const needle = search.trim().toLowerCase();
        const matchesSearch =
          !needle ||
          member.name.toLowerCase().includes(needle) ||
          member.email?.toLowerCase().includes(needle);
        const matchesRole = roleFilter === "ALL" || member.role === roleFilter;
        const memberClassIds = member.classIds ?? [];
        const matchesClass =
          classFilter === "ALL"
            ? true
            : classFilter === "UNASSIGNED"
              ? memberClassIds.length === 0
              : memberClassIds.includes(classFilter);
        return matchesSearch && matchesRole && matchesClass;
      }),
    [detail.members, search, roleFilter, classFilter],
  );

  const totalPages = Math.max(1, Math.ceil(visibleMembers.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedMembers = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return visibleMembers.slice(start, start + pageSize);
  }, [visibleMembers, safePage, pageSize]);

  const hasActiveFilters = search.trim().length > 0 || classFilter !== "ALL";
  const visibleClassOnly = useMemo(
    () =>
      roleFilter === "LEARNER" || roleFilter === "ALL"
        ? filterClassOnlyStudents(classOnly, search, classFilter)
        : [],
    [classOnly, roleFilter, search, classFilter],
  );

  const assignedCount = useMemo(
    () => detail.members.filter((m) => (m.classIds?.length ?? 0) > 0).length,
    [detail.members],
  );

  const run = async (work: () => Promise<void>, after?: () => void) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await work();
      setPending(null);
      if (after) after();
      else router.refresh();
    } catch (e) {
      setError(organizationErrorText(e));
      setPending(null);
    } finally {
      setBusy(false);
    }
  };

  const confirmText = (member: OrganizationMemberRow, item: Pending): string => {
    if (item.kind === "leave") {
      return `Leave this organisation? You will lose access to its ${groupLabel.toLowerCase()}. An admin can invite you again.`;
    }
    if (item.kind === "role") {
      return `Change ${member.name}'s role to ${organizationRoleLabel(item.role ?? member.role, detail.type)}?`;
    }
    return `Remove ${member.name} from this organisation? Their ${groupLabel.toLowerCase()} stay in the organisation and you can still open them.`;
  };

  const confirmed = (member: OrganizationMemberRow, item: Pending) => {
    const url = `${base}/${encodeURIComponent(member.userId)}`;
    const report = (data: unknown) => {
      if (isHeldForApproval(data)) setNotice(APPROVAL_SENT_MESSAGE);
    };
    if (item.kind === "role") {
      return run(() => apiFetch<unknown>(url, { method: "PATCH", json: { role: item.role } }).then(report));
    }
    if (item.kind === "leave") {
      return run(() => apiFetch<void>(url, { method: "DELETE" }), () => router.push("/organizations"));
    }
    return run(() => apiFetch<unknown>(url, { method: "DELETE" }).then(report));
  };

  return (
    <ReducedMotionConfig>
      <section aria-label="People" className="space-y-6">
        {/* Compact utility header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">People</h2>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground tabular-nums">
              <StatusSwatch tone={detail.pendingJoinRequests.length > 0 ? "cobalt" : "ok"} />
              {roleCounts.ALL} {roleCounts.ALL === 1 ? "person" : "people"}
              {detail.pendingJoinRequests.length > 0
                ? ` · ${detail.pendingJoinRequests.length} pending request${detail.pendingJoinRequests.length === 1 ? "" : "s"}`
                : ""}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Manage roles, {groupSingular} assignments, and member access across {detail.name}.
          </p>
        </div>

        {/* Unified 4-column hairline summary strip */}
        <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-4">
          <div className="border-b border-r border-border px-5 py-4 lg:border-b-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <StatusSwatch tone={roleCounts.LEARNER > 0 ? "cobalt" : "neutral"} className="size-1.5" /> {memberPlural}
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {roleCounts.LEARNER}
            </p>
          </div>
          <div className="border-b border-border px-5 py-4 lg:border-b-0 lg:border-r">
            <span className="text-xs font-medium text-muted-foreground">{mentorPlural}</span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {roleCounts.MENTOR}
            </p>
          </div>
          <div className="border-r border-border px-5 py-4">
            <span className="text-xs font-medium text-muted-foreground">Admins</span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {roleCounts.ADMIN}
            </p>
          </div>
          <div className="px-5 py-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <StatusSwatch
                tone={detail.pendingJoinRequests.length > 0 ? "cobalt" : "ok"}
                className="size-1.5"
              />
              {detail.pendingJoinRequests.length > 0 ? "Join requests" : `In active ${groupLabel.toLowerCase()}`}
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {detail.pendingJoinRequests.length > 0 ? detail.pendingJoinRequests.length : assignedCount}
            </p>
          </div>
        </div>

        {/* Pending join requests (when present) */}
        {isAdmin && detail.pendingJoinRequests.length > 0 ? (
          <section aria-label="Pending join requests" className="rounded-xl border border-primary/30 bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <StatusSwatch tone="cobalt" className="size-1.5" />
                  Join requests ({detail.pendingJoinRequests.length})
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Approve verified people from your configured email domain.
                </p>
              </div>
            </div>
            <ul className="mt-3 divide-y divide-border overflow-hidden rounded-lg border border-border">
              {detail.pendingJoinRequests.map((request) => (
                <li
                  key={request.id}
                  className="flex flex-wrap items-center justify-between gap-3 bg-background/40 px-4 py-3"
                >
                  <div>
                    <p className="text-xs font-semibold text-foreground">{request.name}</p>
                    <p className="text-[11px] text-muted-foreground">{request.email}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      disabled={busy}
                      onClick={() =>
                        void run(() =>
                          apiFetch(
                            `/api/v1/organizations/${encodeURIComponent(detail.id)}/join-requests/${encodeURIComponent(request.id)}`,
                            { method: "PATCH", json: { approved: false } },
                          ).then(() => undefined),
                        )
                      }
                    >
                      Reject
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      disabled={busy}
                      onClick={() =>
                        void run(() =>
                          apiFetch(
                            `/api/v1/organizations/${encodeURIComponent(detail.id)}/join-requests/${encodeURIComponent(request.id)}`,
                            { method: "PATCH", json: { approved: true } },
                          ).then(() => undefined),
                        )
                      }
                    >
                      Approve
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {error ? (
          <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        ) : null}
        {notice ? (
          <div role="status" className="rounded-lg border border-ok/30 bg-ok-soft/60 px-4 py-2.5 text-xs font-medium text-ok">
            {notice}
          </div>
        ) : null}

        {/* Unified directory workspace card */}
        <section aria-label="Member directory" className="rounded-xl border border-border bg-card p-5">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              {isCompany ? "Employees & staff" : "Students & staff"}
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {detail.members.length} {detail.members.length === 1 ? "member" : "members"}
              {classOnly.length > 0 ? ` · ${classOnly.length} in a ${groupSingular} only` : ""} · filter by role,{" "}
              {groupSingular}, or search by name and email.
            </p>
          </div>

          <div className="mt-3">
            <UnderlineTabBar
              id="organization-people-roles"
              label="Member groups"
              value={roleFilter}
              onChange={(next) => {
                setRoleFilter(next);
                setPage(1);
              }}
              options={[
                { value: "LEARNER", label: memberPlural, count: roleCounts.LEARNER },
                { value: "MENTOR", label: mentorPlural, count: roleCounts.MENTOR },
                { value: "ADMIN", label: "Admins", count: roleCounts.ADMIN },
                { value: "ALL", label: "All", count: roleCounts.ALL },
              ]}
            />
          </div>

          {/* Aligned 36px search + team dropdown toolbar */}
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <input
                type="text"
                role="searchbox"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search name or email..."
                aria-label="Search members"
                className="h-9 w-full rounded-md border border-input bg-background pr-8 pl-8 text-xs text-foreground placeholder:text-muted-foreground outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setPage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" aria-hidden />
                </button>
              ) : null}
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger
                type="button"
                aria-label={`Filter by ${groupSingular}`}
                className="inline-flex h-9 max-w-[220px] shrink-0 items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground outline-none transition-colors hover:bg-muted/50 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30"
              >
                <span className="flex min-w-0 items-center gap-2">
                  {classFilter !== "ALL" && classFilter !== "UNASSIGNED" ? (
                    <span className="grid size-5 shrink-0 place-items-center rounded bg-secondary text-[10px] font-semibold text-primary">
                      {initialsFor(classNameMap.get(classFilter) ?? "")}
                    </span>
                  ) : (
                    <Users className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                  )}
                  <span className="truncate">
                    {classFilter === "ALL"
                      ? `All ${groupLabel.toLowerCase()}`
                      : classFilter === "UNASSIGNED"
                        ? `No ${groupSingular} assigned`
                        : classNameMap.get(classFilter) ?? `All ${groupLabel.toLowerCase()}`}
                  </span>
                </span>
                <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-72 border border-border bg-card p-1.5 ring-0">
                <div className="mb-1.5 px-1">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="text"
                      value={classSearch}
                      onChange={(e) => setClassSearch(e.target.value)}
                      onKeyDown={(e) => e.stopPropagation()}
                      placeholder={`Find a ${groupSingular}...`}
                      className="h-8 w-full rounded-md border border-input bg-background pr-2.5 pl-8 text-xs text-foreground outline-none focus-visible:border-primary"
                    />
                  </div>
                </div>
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="text-[11px]">Filter by {groupSingular}</DropdownMenuLabel>
                  <DropdownMenuItem
                    className={cn("gap-2.5 py-1.5 text-xs", classFilter === "ALL" && "bg-secondary/70")}
                    onClick={() => {
                      setClassFilter("ALL");
                      setPage(1);
                    }}
                  >
                    <span className="grid size-7 shrink-0 place-items-center rounded-md border border-border bg-muted text-muted-foreground">
                      <Users className="size-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">All {groupLabel.toLowerCase()}</span>
                      <span className="block text-[11px] text-muted-foreground">
                        {detail.members.length} total members
                      </span>
                    </span>
                    {classFilter === "ALL" ? <Check className="size-3.5 text-primary" /> : null}
                  </DropdownMenuItem>

                  <div className="max-h-56 space-y-0.5 overflow-y-auto py-0.5">
                    {filteredClasses.map((cls) => {
                      const selected = classFilter === cls.id;
                      return (
                        <DropdownMenuItem
                          key={cls.id}
                          className={cn("gap-2.5 py-1.5 text-xs", selected && "bg-secondary/70")}
                          onClick={() => {
                            setClassFilter(cls.id);
                            setPage(1);
                          }}
                        >
                          <span className="grid size-7 shrink-0 place-items-center rounded-md bg-secondary text-[11px] font-semibold text-primary">
                            {initialsFor(cls.name)}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">{cls.name}</span>
                            <span className="block truncate text-[11px] text-muted-foreground">
                              {cls.teacher.name} · {cls.memberCount}{" "}
                              {cls.memberCount === 1 ? memberLabel.toLowerCase() : `${memberLabel.toLowerCase()}s`}
                            </span>
                          </span>
                          {selected ? <Check className="size-3.5 shrink-0 text-primary" /> : null}
                        </DropdownMenuItem>
                      );
                    })}
                    {filteredClasses.length === 0 ? (
                      <p className="px-2 py-3 text-center text-xs text-muted-foreground">
                        No matching {groupLabel.toLowerCase()}
                      </p>
                    ) : null}
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className={cn("gap-2.5 py-1.5 text-xs", classFilter === "UNASSIGNED" && "bg-secondary/70")}
                    onClick={() => {
                      setClassFilter("UNASSIGNED");
                      setPage(1);
                    }}
                  >
                    <span className="grid size-7 shrink-0 place-items-center rounded-md border border-dashed border-border text-xs text-muted-foreground">
                      —
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">No {groupSingular} assigned</span>
                      <span className="block text-[11px] text-muted-foreground">
                        Not enrolled in any {groupSingular}
                      </span>
                    </span>
                    {classFilter === "UNASSIGNED" ? <Check className="size-3.5 text-primary" /> : null}
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setClassFilter("ALL");
                  setPage(1);
                }}
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
              >
                <X className="size-3" aria-hidden />
                <span>Reset</span>
              </button>
            ) : null}
          </div>

          {/* Table or empty state */}
          {visibleMembers.length === 0 && visibleClassOnly.length > 0 ? null : visibleMembers.length === 0 ? (
            <div className="mt-4 flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-10 text-center">
              <Users className="size-7 text-muted-foreground/70" aria-hidden />
              <p className="mt-2.5 text-sm font-semibold text-foreground">No members match these filters</p>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                Try clearing your search or switching the {groupSingular} or role filter.
              </p>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setClassFilter("ALL");
                    setPage(1);
                  }}
                  className="mt-3 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted/60"
                >
                  Clear filters
                </button>
              ) : null}
            </div>
          ) : (
            <div className="mt-4 overflow-hidden rounded-lg border border-border">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-muted/35 text-[11px] font-medium text-muted-foreground">
                      <th className="px-4 py-2.5 font-medium">{roleFilter === "LEARNER" ? memberLabel : "Member"}</th>
                      <th className="px-3 py-2.5 font-medium">{groupLabel}</th>
                      <th className="px-3 py-2.5 font-medium">Role</th>
                      <th className="px-3 py-2.5 font-medium">Joined</th>
                      <th className="w-16 px-4 py-2.5 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border bg-card">
                    {pagedMembers.map((member) => {
                      const self = member.userId === viewerId;
                      const active = pending?.userId === member.userId ? pending : null;
                      const otherRoles = (["LEARNER", "MENTOR", "ADMIN"] as OrganizationRole[]).filter(
                        (r) => r !== member.role,
                      );
                      const memberClassIds = member.classIds ?? [];
                      const showLearnerLink =
                        canInspectLearners &&
                        member.role === "LEARNER" &&
                        (isAdmin || memberClassIds.some((cid) => openClassIds.has(cid)));
                      const hasMenuActions = showLearnerLink || (isAdmin && !self) || self;
                      const memberClasses = (member.classIds ?? [])
                        .map((cid) => classNameMap.get(cid))
                        .filter((name): name is string => Boolean(name));

                      return (
                        <Fragment key={member.userId}>
                          <tr className="transition-colors hover:bg-muted/25">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                <Avatar className="size-8">
                                  {member.image ? <AvatarImage src={member.image} alt={member.name} /> : null}
                                  <AvatarFallback className="bg-secondary text-[11px] font-semibold text-primary">
                                    {initialsFor(member.name)}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="min-w-0">
                                  <p className="truncate font-medium text-foreground">
                                    {member.name}
                                    {self ? (
                                      <span className="ml-1.5 font-normal text-muted-foreground">(you)</span>
                                    ) : null}
                                  </p>
                                  {member.email ? (
                                    <p className="truncate text-[11px] text-muted-foreground">{member.email}</p>
                                  ) : null}
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              {memberClasses.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5">
                                  {memberClasses.slice(0, 2).map((clsName) => (
                                    <span
                                      key={clsName}
                                      className="inline-flex max-w-44 truncate rounded border border-border bg-background px-2 py-0.5 text-[11px] text-foreground"
                                    >
                                      {clsName}
                                    </span>
                                  ))}
                                  {memberClasses.length > 2 ? (
                                    <span className="inline-flex rounded border border-border bg-muted/50 px-2 py-0.5 text-[11px] tabular-nums text-muted-foreground">
                                      +{memberClasses.length - 2}
                                    </span>
                                  ) : null}
                                </div>
                              ) : (
                                <span className="text-muted-foreground">Not assigned</span>
                              )}
                            </td>
                            <td className="px-3 py-3">
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium",
                                  member.role === "ADMIN"
                                    ? "bg-secondary text-primary"
                                    : member.role === "MENTOR"
                                      ? "bg-ok-soft text-ok"
                                      : "bg-muted/70 text-foreground",
                                )}
                              >
                                <StatusSwatch
                                  tone={
                                    member.role === "ADMIN"
                                      ? "cobalt"
                                      : member.role === "MENTOR"
                                        ? "ok"
                                        : "neutral"
                                  }
                                  className="size-1.5"
                                />
                                {organizationRoleLabel(member.role, detail.type)}
                              </span>
                            </td>
                            <td className="px-3 py-3 tabular-nums text-muted-foreground">
                              <LocalDate iso={member.joinedAt} />
                            </td>
                            <td className="px-4 py-3 text-right">
                              {hasMenuActions ? (
                                <DropdownMenu>
                                  <DropdownMenuTrigger
                                    type="button"
                                    aria-label={`Actions for ${member.name}`}
                                    className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                  >
                                    <MoreHorizontal className="size-4" />
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end" className="w-48 border border-border bg-card ring-0">
                                    <DropdownMenuGroup>
                                      <DropdownMenuLabel className="text-[11px]">{member.name}</DropdownMenuLabel>
                                      {showLearnerLink ? (
                                        <DropdownMenuItem
                                          className="text-xs"
                                          onClick={() =>
                                            router.push(
                                              `/learners/${member.userId}?orgId=${encodeURIComponent(detail.id)}`,
                                            )
                                          }
                                        >
                                          <LineChart className="size-3.5" />
                                          View progress
                                        </DropdownMenuItem>
                                      ) : null}
                                    </DropdownMenuGroup>
                                    {isAdmin && !self ? (
                                      <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuGroup>
                                          {otherRoles.map((role) => (
                                            <DropdownMenuItem
                                              key={role}
                                              className="text-xs"
                                              onClick={() =>
                                                setPending({ kind: "role", userId: member.userId, role })
                                              }
                                            >
                                              {role === "ADMIN" ? (
                                                <ShieldCheck className="size-3.5" />
                                              ) : (
                                                <UserCog className="size-3.5" />
                                              )}
                                              Make {organizationRoleLabel(role, detail.type)}
                                            </DropdownMenuItem>
                                          ))}
                                        </DropdownMenuGroup>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                          variant="destructive"
                                          className="text-xs"
                                          onClick={() => setPending({ kind: "remove", userId: member.userId })}
                                        >
                                          <Trash2 className="size-3.5" />
                                          Remove
                                        </DropdownMenuItem>
                                      </>
                                    ) : null}
                                    {self ? (
                                      <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                          variant="destructive"
                                          className="text-xs"
                                          onClick={() => setPending({ kind: "leave", userId: member.userId })}
                                        >
                                          <LogOut className="size-3.5" />
                                          Leave organisation
                                        </DropdownMenuItem>
                                      </>
                                    ) : null}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              ) : null}
                            </td>
                          </tr>
                          {active ? (
                            <tr>
                              <td colSpan={5} className="bg-destructive/5 px-4 py-3">
                                <div
                                  role="alertdialog"
                                  aria-label={`Confirm for ${member.name}`}
                                  className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                                >
                                  <p className="text-xs font-medium text-foreground">{confirmText(member, active)}</p>
                                  <div className="flex shrink-0 gap-2">
                                    <Button
                                      type="button"
                                      variant={active.kind === "role" ? "default" : "destructive"}
                                      size="xs"
                                      loading={busy}
                                      disabled={busy}
                                      onClick={() => void confirmed(member, active)}
                                    >
                                      {active.kind === "role"
                                        ? "Yes, change role"
                                        : active.kind === "leave"
                                          ? "Yes, leave"
                                          : "Yes, remove"}
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="xs"
                                      disabled={busy}
                                      onClick={() => setPending(null)}
                                    >
                                      Cancel
                                    </Button>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          ) : null}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Clean footer pagination */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground">
                <div className="flex items-center gap-3">
                  <span className="tabular-nums">
                    Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, visibleMembers.length)} of{" "}
                    {visibleMembers.length}
                  </span>
                  <FilterDropdown
                    ariaLabel="Rows per page"
                    value={String(pageSize)}
                    onChange={(next) => {
                      setPageSize(Number(next));
                      setPage(1);
                    }}
                    className="h-7 px-2.5 text-[11px]"
                    options={PAGE_SIZES.map((size) => ({
                      value: String(size),
                      label: `${size} / page`,
                    }))}
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/60 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ChevronLeft className="size-3.5" aria-hidden />
                    <span>Prev</span>
                  </button>
                  <span className="px-2 font-medium tabular-nums text-foreground">
                    Page {safePage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/60 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span>Next</span>
                    <ChevronRight className="size-3.5" aria-hidden />
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        <ClassOnlyStudents detail={detail} rows={visibleClassOnly} />
      </section>
    </ReducedMotionConfig>
  );
}
