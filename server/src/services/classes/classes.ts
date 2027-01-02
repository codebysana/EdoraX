import { randomInt } from "node:crypto";
import {
  CLASS_ERROR_CODES,
  type AddClassLearnersResult,
  type ClassLearnerCandidate,
  type ClassLearnerCandidatesView,
  type ClassCourseOptionsView,
  type ClassCourseRef,
  type ClassEnrollmentState,
  type ClassJoinPreview,
  type ClassJoinState,
  type ClassSummary,
  type JoinClassResult,
  type MyClassesView,
  type TeachClassDetail,
  type TeachClassesView,
} from "../../shared/api/classes.js";
import { prisma } from "../../db/prisma.js";
import type { EnrollmentLifecycle, Prisma } from "../../generated/prisma/index.js";
import type { SessionUser } from "../../types/auth.js";
import { ConflictError, ForbiddenError, NotFoundError, UnprocessableError } from "../../utils/errors.js";
import { ORGANIZATION_ERROR_CODES } from "../../shared/api/organizations.js";
import { canAccessTeachSurface } from "../auth/access-rules.js";
import { requireMembership, requireOrganizationAdmin, syncDomainMembership } from "../organizations/members.js";
import { recordOrganizationEvent } from "../organizations/audit.js";
import { appBaseUrl } from "../email/send.js";
import { selfEnroll } from "../enrollment/self-enroll.js";
import { buildLearnerModuleCompletionResolver } from "../learner/org-training.js";
import { reserveClassMemberSeats } from "../organizations/seats.js";
import { getOrganizationPolicy } from "../organizations/policies.js";
import { hasOrganizationRemoval, lockOrganizationMemberships } from "../organizations/membership-state.js";
import { logger } from "../../utils/logger.js";

// A class is a teacher's named group of learners. Learners join with a code, which
// gives the teacher sight of their progress in the class's courses and nothing else.
// A class never grants access to a paid course: the learner still buys it, or an
// organisation allocation covers it, through the usual enrollment paths.

// No 0/O, 1/I/L: the code is read aloud and typed by hand.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;

const courseRefSelect = { id: true, organizationId: true, slug: true, title: true, pricingType: true, priceCents: true, currency: true } as const;

export function classJoinUrl(joinCode: string): string {
  return `${appBaseUrl()}/join/${joinCode}`;
}

function newJoinCode(): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i += 1) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}

/** A code no class uses yet. Collisions are rare (31^8), so a few tries always suffice. */
async function uniqueJoinCode(): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = newJoinCode();
    if (!(await prisma.teachingClass.findUnique({ where: { joinCode: code }, select: { id: true } }))) return code;
  }
  throw new ConflictError("Could not make a join code. Try again.");
}

const iso = (value: Date | null) => value?.toISOString() ?? null;
const toDate = (value: string | null | undefined) => (value === undefined ? undefined : value === null ? null : new Date(value));

/**
 * The class, if this person may run it: its teacher, or an admin of the organisation it
 * belongs to. A teacher who has left the organisation loses its classes. Anyone else gets
 * 404: a class's existence is not their business.
 */
export async function requireOwnClass(user: SessionUser, classId: string) {
  const found = await prisma.teachingClass.findUnique({ where: { id: classId } });
  if (!found) throw new NotFoundError("Class not found");
  if (!found.organizationId) {
    if (found.teacherId === user.id) return found;
    throw new NotFoundError("Class not found");
  }
  const membership = await prisma.organizationMember.findUnique({
    where: { organizationId_userId: { organizationId: found.organizationId, userId: user.id } },
    select: { role: true },
  });
  if (membership && (membership.role === "ADMIN" || found.teacherId === user.id)) return found;
  throw new NotFoundError("Class not found");
}

/** Every id must be a published course; returns them in the order given. */
async function loadClassCourses(courseIds: string[], organizationId?: string | null): Promise<ClassCourseRef[]> {
  const unique = [...new Set(courseIds)];
  const courses = await prisma.course.findMany({ where: { id: { in: unique }, status: "PUBLISHED", OR: [{ visibility: "PUBLIC" }, ...(organizationId ? [{ visibility: "ORGANIZATION" as const, organizationId }] : [])] }, select: courseRefSelect });
  if (courses.length !== unique.length) {
    throw new UnprocessableError("One of these courses is not published, so it cannot be added to a class.", CLASS_ERROR_CODES.COURSE_NOT_AVAILABLE);
  }
  const byId = new Map(courses.map((course) => [course.id, course]));
  return unique.map((id) => byId.get(id)!);
}

const summarySelect = {
  id: true, name: true, joinCode: true, startsAt: true, endsAt: true, archivedAt: true, createdAt: true,
  organization: { select: { id: true, name: true } },
  _count: { select: { members: true } },
  courses: { orderBy: { order: "asc" }, select: { course: { select: { id: true, slug: true, title: true } } } },
} satisfies Prisma.TeachingClassSelect;

type SummaryRow = Prisma.TeachingClassGetPayload<{ select: typeof summarySelect }>;

function toSummary(row: SummaryRow): ClassSummary {
  return {
    id: row.id,
    name: row.name,
    joinCode: row.joinCode,
    joinUrl: classJoinUrl(row.joinCode),
    startsAt: iso(row.startsAt),
    endsAt: iso(row.endsAt),
    archived: row.archivedAt !== null,
    memberCount: row._count.members,
    courses: row.courses.map((item) => item.course),
    organization: row.organization,
    createdAt: row.createdAt.toISOString(),
  };
}

// ─── Teacher ─────────────────────────────────────────────────────────────────

export async function listTeacherClasses(user: SessionUser): Promise<TeachClassesView> {
  const rows = await prisma.teachingClass.findMany({
    where: { teacherId: user.id, organizationId: null },
    orderBy: [{ archivedAt: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }],
    select: summarySelect,
  });
  return { classes: rows.map(toSummary) };
}

/** Courses a teacher can build a class from: public catalog courses, plus an organization's private courses when scoped to that org. */
export async function listClassCourseOptions(user: SessionUser, organizationId?: string): Promise<ClassCourseOptionsView> {
  let allowedOrgId: string | null = null;
  if (organizationId) {
    const member = await prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId, userId: user.id } },
      select: { role: true },
    });
    if (member && (member.role === "ADMIN" || member.role === "MENTOR")) {
      allowedOrgId = organizationId;
    }
  }
  const courses = await prisma.course.findMany({
    where: {
      status: "PUBLISHED",
      OR: [
        { visibility: "PUBLIC" },
        ...(allowedOrgId ? [{ visibility: "ORGANIZATION" as const, organizationId: allowedOrgId }] : []),
      ],
    },
    orderBy: { title: "asc" },
    select: courseRefSelect,
  });
  return { courses };
}

export async function createClass(
  user: SessionUser,
  input: { name: string; courseIds: string[]; startsAt?: string | null; endsAt?: string | null; organizationId?: string | null }
): Promise<ClassSummary> {
  // An organisation member teaches inside the organisation. Only a platform instructor may run a class of their own.
  if (input.organizationId) {
    const membership = await requireMembership(user, input.organizationId);
    if (membership.role === "LEARNER") throw new ForbiddenError("Only organization teachers, mentors, and admins can create classes.", "ORGANIZATION_TEACHING_ROLE_REQUIRED");
    const policy = await getOrganizationPolicy(input.organizationId);
    if (!policy.effective.instructorsCanCreateClasses && membership.role !== "ADMIN") {
      throw new ForbiddenError("Organization policy allows only admins to create classes.", "ORGANIZATION_CLASS_CREATION_DISABLED");
    }
  } else if (!canAccessTeachSurface(user)) {
    throw new ForbiddenError("Pick the organisation this class belongs to.", ORGANIZATION_ERROR_CODES.ORGANIZATION_REQUIRED);
  }
  const courses = await loadClassCourses(input.courseIds, input.organizationId);
  const row = await prisma.teachingClass.create({
    data: {
      name: input.name,
      joinCode: await uniqueJoinCode(),
      teacherId: user.id,
      organizationId: input.organizationId ?? null,
      startsAt: toDate(input.startsAt) ?? null,
      endsAt: toDate(input.endsAt) ?? null,
      courses: { create: courses.map((course, order) => ({ courseId: course.id, order })) },
    },
    select: summarySelect,
  });
  return toSummary(row);
}

export async function updateClass(
  user: SessionUser,
  classId: string,
  input: { name?: string; courseIds?: string[]; startsAt?: string | null; endsAt?: string | null; archived?: boolean; teacherId?: string }
): Promise<ClassSummary> {
  const owned = await requireOwnClass(user, classId);
  const newTeacherId = input.teacherId !== undefined && input.teacherId !== owned.teacherId ? input.teacherId : null;
  if (newTeacherId) await requireCanHandOver(user, owned, newTeacherId);
  const startsAt = input.startsAt === undefined ? owned.startsAt : toDate(input.startsAt)!;
  const endsAt = input.endsAt === undefined ? owned.endsAt : toDate(input.endsAt)!;
  if (startsAt && endsAt && endsAt <= startsAt) throw new UnprocessableError("The end date must be after the start date.");
  const courses = input.courseIds ? await loadClassCourses(input.courseIds, owned.organizationId) : null;

  const row = await prisma.$transaction(async (tx) => {
    if (courses) {
      const keep = courses.map((course) => course.id);
      await tx.teachingClassCourse.deleteMany({ where: { classId, courseId: { notIn: keep } } });
      // A due date only means something while its course is still part of the class.
      await tx.teachingClassDueDate.deleteMany({ where: { classId, module: { courseId: { notIn: keep } } } });
      for (const [order, course] of courses.entries()) {
        await tx.teachingClassCourse.upsert({
          where: { classId_courseId: { classId, courseId: course.id } },
          create: { classId, courseId: course.id, order },
          update: { order },
        });
      }
    }
    return tx.teachingClass.update({
      where: { id: classId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.startsAt !== undefined ? { startsAt } : {}),
        ...(input.endsAt !== undefined ? { endsAt } : {}),
        ...(newTeacherId ? { teacherId: newTeacherId } : {}),
        ...(input.archived !== undefined ? { archivedAt: input.archived ? (owned.archivedAt ?? new Date()) : null } : {}),
      },
      select: summarySelect,
    });
  });
  if (newTeacherId && owned.organizationId) {
    await recordOrganizationEvent({ organizationId: owned.organizationId, actorId: user.id, action: "class.teacher-changed", summary: `Changed who leads ${row.name}.`, metadata: { classId, from: owned.teacherId, to: newTeacherId } });
  }
  return toSummary(row);
}

/** Only an organization admin may hand a class over, and only to someone who can teach in that organization. */
async function requireCanHandOver(user: SessionUser, found: { id: string; organizationId: string | null }, teacherId: string): Promise<void> {
  if (!found.organizationId) throw new UnprocessableError("Only an organization's class can be handed to someone else.");
  await requireOrganizationAdmin(user, found.organizationId);
  const member = await prisma.organizationMember.findUnique({
    where: { organizationId_userId: { organizationId: found.organizationId, userId: teacherId } },
    select: { role: true },
  });
  if (!member || member.role === "LEARNER") throw new UnprocessableError("Pick a mentor or an admin of this organization.");
  if (await prisma.teachingClassMember.count({ where: { classId: found.id, userId: teacherId } })) {
    throw new ConflictError("This person is a learner in the class. Remove them from it first.");
  }
}

/** A new code. The old one stops working at once; current members stay. */
export async function rotateClassCode(user: SessionUser, classId: string): Promise<ClassSummary> {
  await requireOwnClass(user, classId);
  const row = await prisma.teachingClass.update({ where: { id: classId }, data: { joinCode: await uniqueJoinCode() }, select: summarySelect });
  return toSummary(row);
}

export type ClassDueDatesInput = {
  items: Array<{ moduleId: string; dueAt: string | null }>;
  courses: Array<{ courseId: string; dueAt: string | null }>;
};

export async function setClassDueDates(
  user: SessionUser,
  classId: string,
  { items, courses }: ClassDueDatesInput
): Promise<TeachClassDetail> {
  await requireOwnClass(user, classId);
  const moduleIds = [...new Set(items.map((item) => item.moduleId))];
  const inClass = await prisma.module.count({
    where: { id: { in: moduleIds }, archivedAt: null, course: { classCourses: { some: { classId } } } },
  });
  if (inClass !== moduleIds.length) {
    throw new UnprocessableError("One of these modules is not part of this class's courses.", CLASS_ERROR_CODES.MODULE_NOT_IN_CLASS);
  }
  const courseIds = [...new Set(courses.map((item) => item.courseId))];
  if ((await prisma.teachingClassCourse.count({ where: { classId, courseId: { in: courseIds } } })) !== courseIds.length) {
    throw new UnprocessableError("One of these courses is not part of this class.", CLASS_ERROR_CODES.COURSE_NOT_AVAILABLE);
  }
  await prisma.$transaction([
    ...courses.map((item) =>
      prisma.teachingClassCourse.updateMany({ where: { classId, courseId: item.courseId }, data: { dueAt: toDate(item.dueAt) } })
    ),
    ...items.map((item) =>
      item.dueAt === null
        ? prisma.teachingClassDueDate.deleteMany({ where: { classId, moduleId: item.moduleId } })
        : prisma.teachingClassDueDate.upsert({
            where: { classId_moduleId: { classId, moduleId: item.moduleId } },
            create: { classId, moduleId: item.moduleId, dueAt: new Date(item.dueAt) },
            update: { dueAt: new Date(item.dueAt) },
          })
    ),
  ]);
  return loadTeacherClass(user, classId);
}

export async function removeClassMember(user: SessionUser, classId: string, userId: string): Promise<void> {
  await requireOwnClass(user, classId);
  const removed = await prisma.teachingClassMember.deleteMany({ where: { classId, userId } });
  if (!removed.count) throw new NotFoundError("That learner is not in this class.");
}

// ─── Adding the organisation's learners ──────────────────────────────────────

const CANDIDATE_LIMIT = 20;

/** Thrown inside one learner's transaction to undo their join when no seat is left. */
class NoSeatLeft extends Error {}

/** An organisation class the viewer runs, still open to new learners. */
async function requireOpenOrganizationClass(user: SessionUser, classId: string, now = new Date()) {
  const found = await requireOwnClass(user, classId);
  if (!found.organizationId) {
    throw new UnprocessableError("Only an organisation's class can add its learners. Share the join link instead.", CLASS_ERROR_CODES.CLASS_NOT_IN_ORGANIZATION);
  }
  if (found.archivedAt) throw new ConflictError("This class is archived, so no one can be added.", CLASS_ERROR_CODES.CLASS_ARCHIVED);
  if (found.endsAt && found.endsAt <= now) throw new ConflictError("This class has ended.", CLASS_ERROR_CODES.CLASS_ENDED);
  return { ...found, organizationId: found.organizationId };
}

/** Whether the viewer may see learners' emails: admins always, mentors when the organisation allows reports. */
async function emailsVisible(user: SessionUser, organizationId: string, policyReports: boolean) {
  const { role } = await requireMembership(user, organizationId);
  return role === "ADMIN" || policyReports;
}

type LearnerRow = { userId: string; user: { name: string | null; email: string | null; image: string | null } };
const toCandidate = (row: LearnerRow, showEmail: boolean): ClassLearnerCandidate => ({
  userId: row.userId,
  name: row.user.name ?? "Unnamed learner",
  email: showEmail ? row.user.email : null,
  image: row.user.image,
});

/** The organisation's learners who are not in the class yet. Only LEARNER members are offered. */
export async function listClassLearnerCandidates(
  user: SessionUser,
  classId: string,
  options: { q?: string; offset?: number; limit?: number } = {},
): Promise<ClassLearnerCandidatesView> {
  const found = await requireOwnClass(user, classId);
  if (!found.organizationId) return { candidates: [], canAddByEmail: false, hasMore: false, nextOffset: null };
  const policy = await getOrganizationPolicy(found.organizationId);
  const showEmail = await emailsVisible(user, found.organizationId, policy.effective.reportsEnabled);
  const needle = options.q?.trim();
  const limit = Math.max(1, Math.min(50, options.limit ?? CANDIDATE_LIMIT));
  const offset = Math.max(0, options.offset ?? 0);
  const rows = await prisma.organizationMember.findMany({
    where: {
      organizationId: found.organizationId,
      role: "LEARNER",
      user: {
        classMemberships: { none: { classId } },
        ...(needle
          ? { OR: [{ name: { contains: needle, mode: "insensitive" as const } }, ...(showEmail ? [{ email: { contains: needle, mode: "insensitive" as const } }] : [])] }
          : {}),
      },
    },
    orderBy: [{ user: { name: "asc" } }, { userId: "asc" }],
    skip: offset,
    take: limit + 1,
    select: { userId: true, user: { select: { name: true, email: true, image: true } } },
  });
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  return {
    candidates: page.map((row) => toCandidate(row, showEmail)),
    canAddByEmail: showEmail,
    hasMore,
    nextOffset: hasMore ? offset + page.length : null,
  };
}

/**
 * Adds the organisation's learners to one of its classes, by id or by email. The same rules as joining with the
 * code apply: seats are reserved (and a learner is left out when the policy rejects full classes), and the
 * class's free courses are opened for them. Anyone who is not one of the organisation's learners is reported as
 * not found, whether or not they have an account.
 */
export async function addClassLearners(
  user: SessionUser,
  classId: string,
  input: { userIds: string[]; emails: string[] },
): Promise<AddClassLearnersResult> {
  const found = await requireOpenOrganizationClass(user, classId);
  const organizationId = found.organizationId;
  const policy = await getOrganizationPolicy(organizationId);
  const showEmail = await emailsVisible(user, organizationId, policy.effective.reportsEnabled);

  const userIds = [...new Set(input.userIds)];
  const emails = [...new Set(input.emails.map((value) => value.trim().toLowerCase()))];
  if (!showEmail && emails.length > 0) {
    throw new ForbiddenError("Adding learners by email is disabled while learner emails are hidden from mentors.");
  }
  const learners = await prisma.organizationMember.findMany({
    where: {
      organizationId,
      role: "LEARNER",
      userId: { not: found.teacherId },
      OR: [{ userId: { in: userIds } }, ...emails.map((value) => ({ user: { email: { equals: value, mode: "insensitive" as const } } }))],
    },
    select: { userId: true, user: { select: { name: true, email: true, image: true } } },
  });
  const matchedIds = new Set(learners.map((row) => row.userId));
  const matchedEmails = new Set(learners.map((row) => row.user.email?.toLowerCase()).filter(Boolean));

  const result: AddClassLearnersResult = {
    added: [],
    alreadyInClass: [],
    noSeat: [],
    notFound: emails.filter((value) => !matchedEmails.has(value)),
    skippedIds: userIds.filter((value) => !matchedIds.has(value)),
  };

  for (const learner of learners) {
    try {
      const outcome = await prisma.$transaction(async (tx) => {
        const existing = await tx.teachingClassMember.findUnique({ where: { classId_userId: { classId, userId: learner.userId } }, select: { id: true } });
        if (existing) return "already" as const;
        await tx.teachingClassMember.create({ data: { classId, userId: learner.userId } });
        const seatReserved = await reserveClassMemberSeats(learner.userId, classId, tx);
        // Throw inside the transaction so a rejected add never commits.
        if (!seatReserved && policy.effective.fullSeatBehavior === "REJECT") throw new NoSeatLeft();
        return "added" as const;
      });
      (outcome === "already" ? result.alreadyInClass : result.added).push(toCandidate(learner, showEmail));
    } catch (error) {
      if (error instanceof NoSeatLeft) {
        result.noSeat.push(toCandidate(learner, showEmail));
      } else if ((error as { code?: string })?.code === "P2002") {
        // Another request (or the learner joining with the link) added them concurrently.
        result.alreadyInClass.push(toCandidate(learner, showEmail));
      } else {
        throw error;
      }
    }
  }

  if (result.added.length) {
    const freeCourses = await prisma.teachingClassCourse.findMany({
      where: { classId, course: { status: "PUBLISHED", pricingType: "FREE" } },
      select: { courseId: true },
    });
    for (const learner of result.added) {
      for (const { courseId } of freeCourses) {
        try {
          await selfEnroll(learner.userId, courseId);
        } catch (error) {
          // Already in the course (or part-way through a checkout): the class simply picks that up.
          // Isolate unexpected per-learner failures so remaining added learners still get enrolled.
          if (!(error instanceof ConflictError)) {
            logger.warn(
              { err: error, classId, userId: learner.userId, courseId },
              "failed to enrol added class learner in free course",
            );
          }
        }
      }
    }
  }
  return result;
}

const enrollmentStateSelect = {
  userId: true, courseId: true, lifecycle: true, status: true, percentComplete: true, lastActiveAt: true,
  payment: { select: { status: true } },
} satisfies Prisma.EnrollmentSelect;

type EnrollmentStateRow = Prisma.EnrollmentGetPayload<{ select: typeof enrollmentStateSelect }>;

const NOT_ENROLLED = { state: "not-enrolled", percentComplete: 0, lastActiveAt: null } as const;

/** Where a learner stands in one course. Progress is only reported for a confirmed enrollment. */
function describeEnrollment(row: EnrollmentStateRow | undefined): { state: ClassEnrollmentState; percentComplete: number; lastActiveAt: string | null } {
  if (!row) return NOT_ENROLLED;
  if (row.lifecycle === "PAYMENT_REQUIRED") return { ...NOT_ENROLLED, state: "payment-required" };
  const confirmed: EnrollmentLifecycle[] = ["ACTIVE", "COMPLETED"];
  const settled = !row.payment || row.payment.status === "SUCCEEDED";
  if (!settled || !confirmed.includes(row.lifecycle)) return NOT_ENROLLED;
  return {
    state: row.status === "COMPLETED" || row.lifecycle === "COMPLETED" ? "completed" : "active",
    percentComplete: row.percentComplete,
    lastActiveAt: iso(row.lastActiveAt),
  };
}

/** The class with its courses, their modules and due dates, and the roster. */
export async function loadTeacherClass(user: SessionUser, classId: string): Promise<TeachClassDetail> {
  await requireOwnClass(user, classId);
  const row = await prisma.teachingClass.findUniqueOrThrow({
    where: { id: classId },
    select: {
      ...summarySelect,
      dueDates: { select: { moduleId: true, dueAt: true } },
      courses: {
        orderBy: { order: "asc" },
        select: {
          dueAt: true,
          course: {
            select: {
              ...courseRefSelect,
              modules: {
                // Only modules with a published chapter: an empty one (a new course's "Part 1") has nothing to set a due date on.
                where: { archivedAt: null, chapters: { some: { archivedAt: null, publishedAt: { not: null } } } },
                orderBy: { order: "asc" },
                select: { id: true, title: true, order: true },
              },
            },
          },
        },
      },
      members: {
        orderBy: { joinedAt: "asc" },
        select: { userId: true, joinedAt: true, user: { select: { name: true, email: true, image: true } } },
      },
    },
  });

  const courseIds = row.courses.map((item) => item.course.id);
  const memberIds = row.members.map((member) => member.userId);
  const enrollments = memberIds.length
    ? await prisma.enrollment.findMany({ where: { courseId: { in: courseIds }, userId: { in: memberIds } }, select: enrollmentStateSelect })
    : [];
  const byLearnerCourse = new Map(enrollments.map((item) => [`${item.userId}:${item.courseId}`, item]));
  const dueByModule = new Map(row.dueDates.map((item) => [item.moduleId, item.dueAt]));

  return {
    ...toSummary({ ...row, courses: row.courses.map((item) => ({ course: { id: item.course.id, slug: item.course.slug, title: item.course.title } })) }),
    courses: row.courses.map(({ course, dueAt }) => ({
      id: course.id, organizationId: course.organizationId, slug: course.slug, title: course.title,
      pricingType: course.pricingType, priceCents: course.priceCents, currency: course.currency,
      dueAt: iso(dueAt),
      modules: course.modules.map((module) => ({ ...module, dueAt: iso(dueByModule.get(module.id) ?? null) })),
    })),
    members: row.members.map((member) => ({
      userId: member.userId,
      name: member.user.name ?? member.user.email ?? "Unnamed learner",
      email: member.user.email,
      image: member.user.image,
      joinedAt: member.joinedAt.toISOString(),
      courses: courseIds.map((courseId) => ({ courseId, ...describeEnrollment(byLearnerCourse.get(`${member.userId}:${courseId}`)) })),
    })),
  };
}

// ─── Learner ─────────────────────────────────────────────────────────────────

const joinSelect = {
  id: true, name: true, teacherId: true, startsAt: true, endsAt: true, archivedAt: true,
  teacher: { select: { name: true, image: true } },
  organization: { select: { id: true, name: true, type: true } },
  courses: { orderBy: { order: "asc" }, select: { course: { select: { ...courseRefSelect, status: true } } } },
} satisfies Prisma.TeachingClassSelect;

type JoinRow = Prisma.TeachingClassGetPayload<{ select: typeof joinSelect }>;

function joinState(row: JoinRow, now = new Date()): ClassJoinState {
  if (row.archivedAt) return "archived";
  if (row.endsAt && row.endsAt <= now) return "ended";
  return "open";
}

async function findByCode(code: string): Promise<JoinRow> {
  const row = await prisma.teachingClass.findUnique({ where: { joinCode: code.toUpperCase() }, select: joinSelect });
  if (!row) throw new NotFoundError("No class uses this code. Check it with your teacher.");
  return row;
}

const publishedCourses = (row: JoinRow): ClassCourseRef[] =>
  row.courses.flatMap(({ course: { status, ...course } }) => (status === "PUBLISHED" ? [course] : []));

/** Public: what the code leads to, so a learner can decide before signing in. */
export async function getClassJoinPreview(code: string): Promise<ClassJoinPreview> {
  const row = await findByCode(code);
  return {
    state: joinState(row),
    class: { id: row.id, name: row.name, teacherName: row.teacher.name, startsAt: iso(row.startsAt), endsAt: iso(row.endsAt) },
    courses: publishedCourses(row),
  };
}

/**
 * Adds the learner to the class and enrols them in its free courses. Paid courses
 * are left for the learner to buy. Joining twice is harmless.
 */
export async function joinClass(user: SessionUser, code: string): Promise<JoinClassResult> {
  const row = await findByCode(code);
  const state = joinState(row);
  if (state === "archived") throw new ConflictError("This class is closed to new learners.", CLASS_ERROR_CODES.CLASS_ARCHIVED);
  if (state === "ended") throw new ConflictError("This class has ended.", CLASS_ERROR_CODES.CLASS_ENDED);
  if (row.teacherId === user.id) throw new ConflictError("You teach this class, so you cannot join it as a learner.", CLASS_ERROR_CODES.OWN_CLASS);

  const policy = row.organization?.id ? await getOrganizationPolicy(row.organization.id) : null;
  if (policy && !policy.effective.learnersCanJoinClasses) {
    throw new ForbiddenError("Organization policy does not allow learners to join classes with a code.", "ORGANIZATION_CLASS_JOIN_DISABLED");
  }

  // A company team is for its own people, whatever the join mode. A school's students need no membership by default.
  const membersOnly = Boolean(policy) && (row.organization?.type === "COMPANY" || policy?.effective.joinMode !== "DOMAIN_AUTO_JOIN");
  // An employee may open a team link before anything else has added them through their company address.
  if (membersOnly) await syncDomainMembership(user);

  await prisma.$transaction(async (tx) => {
    if (row.organization?.id) {
      await lockOrganizationMemberships(tx, row.organization.id);
      if (await hasOrganizationRemoval(row.organization.id, user.id, tx)) {
        throw new ForbiddenError("Ask an organization admin for an invite to rejoin before joining this class.", "ORGANIZATION_REENTRY_REQUIRES_INVITE");
      }
    }
    if (row.organization?.id && policy && membersOnly) {
      const member = await tx.organizationMember.findUnique({
        where: { organizationId_userId: { organizationId: row.organization.id, userId: user.id } },
        select: { id: true },
      });
      if (!member) {
        throw new ForbiddenError(
          policy.effective.joinMode === "INVITE_ONLY"
            ? "This organization is invite only. Ask an admin for an invite first."
            : policy.effective.joinMode === "APPROVAL_REQUIRED"
              ? "Ask an organization admin to approve your join request first."
              : "This team is only for people in the company. Ask an admin for an invite first.",
          "ORGANIZATION_MEMBERSHIP_REQUIRED",
        );
      }
    }
    const existing = await tx.teachingClassMember.findUnique({ where: { classId_userId: { classId: row.id, userId: user.id } }, select: { id: true } });
    await tx.teachingClassMember.upsert({
      where: { classId_userId: { classId: row.id, userId: user.id } },
      create: { classId: row.id, userId: user.id },
      update: {},
    });
    const seatReserved = await reserveClassMemberSeats(user.id, row.id, tx);
    // Throw inside the transaction: a rejected join must never commit, even briefly.
    if (!seatReserved && policy?.effective.fullSeatBehavior === "REJECT" && !existing) {
      throw new ConflictError("This class has no organization-funded seat available. Ask the organization admin for access.", "ORGANIZATION_SEATS_EXHAUSTED");
    }
  });

  const courses = publishedCourses(row);
  for (const course of courses) {
    if (course.pricingType !== "FREE") continue;
    try {
      await selfEnroll(user.id, course.id);
    } catch (error) {
      // Already in the course (or part-way through a checkout): the class simply picks that up.
      if (!(error instanceof ConflictError)) throw error;
    }
  }

  const enrollments = await prisma.enrollment.findMany({
    where: { userId: user.id, courseId: { in: courses.map((course) => course.id) } },
    select: enrollmentStateSelect,
  });
  const byCourse = new Map(enrollments.map((item) => [item.courseId, item]));
  return {
    classId: row.id,
    courses: courses.map((course) => ({ courseId: course.id, slug: course.slug, title: course.title, state: describeEnrollment(byCourse.get(course.id)).state })),
  };
}

export async function leaveClass(user: SessionUser, classId: string): Promise<void> {
  const removed = await prisma.teachingClassMember.deleteMany({ where: { classId, userId: user.id } });
  if (!removed.count) throw new NotFoundError("You are not in this class.");
}

/** The learner's classes with where they stand in each course and what is due. */
export async function listMyClasses(user: SessionUser): Promise<MyClassesView> {
  const memberships = await prisma.teachingClassMember.findMany({
    where: { userId: user.id, class: { archivedAt: null } },
    orderBy: { joinedAt: "desc" },
    select: {
      joinedAt: true,
      class: {
        select: {
          ...joinSelect,
          courses: {
            orderBy: { order: "asc" },
            select: {
              dueAt: true,
              course: {
                select: {
                  ...courseRefSelect,
                  coverUrl: true,
                  status: true,
                  activeReleaseId: true,
                  familySlug: true,
                  variantFamily: true,
                },
              },
            },
          },
          dueDates: {
            orderBy: { dueAt: "asc" },
            select: {
              dueAt: true,
              module: { select: { id: true, contentKey: true, title: true, courseId: true, archivedAt: true } },
            },
          },
        },
      },
    },
  });
  if (!memberships.length) return { classes: [] };

  const courseIds = [...new Set(memberships.flatMap((item) => item.class.courses.map(({ course }) => course.id)))];
  const enrollments = await prisma.enrollment.findMany({
    where: { userId: user.id, courseId: { in: courseIds } },
    select: { ...enrollmentStateSelect, id: true, releaseId: true, variantSlug: true, moduleVersions: true },
  });
  const byCourse = new Map(enrollments.map((item) => [item.courseId, item]));
  const confirmedEnrollments = enrollments.filter((item) => {
    const state = describeEnrollment(item).state;
    return state === "active" || state === "completed";
  });

  const releaseCoursesById = new Map(
    memberships.flatMap((item) =>
      item.class.courses.map(({ course }) => [
        course.id,
        {
          id: course.id,
          activeReleaseId: course.activeReleaseId,
          familySlug: course.familySlug,
          variantFamily: course.variantFamily,
        },
      ] as const)
    )
  );
  const dueModules = memberships.flatMap((item) => item.class.dueDates.map((due) => due.module));
  const resolveDueModule = await buildLearnerModuleCompletionResolver({
    userId: user.id,
    courses: [...releaseCoursesById.values()],
    enrollments: confirmedEnrollments,
    dueModules,
  });

  return {
    classes: memberships.map(({ joinedAt, class: row }) => ({
      id: row.id,
      name: row.name,
      teacherName: row.teacher.name,
      teacherImage: row.teacher.image ?? null,
      organization: row.organization ? { id: row.organization.id, name: row.organization.name, type: row.organization.type } : null,
      startsAt: iso(row.startsAt),
      endsAt: iso(row.endsAt),
      joinedAt: joinedAt.toISOString(),
      courses: row.courses.flatMap(({ course, dueAt }) => {
        if (course.status !== "PUBLISHED") return [];
        const standing = describeEnrollment(byCourse.get(course.id));
        return [{
          id: course.id,
          organizationId: course.organizationId,
          slug: course.slug,
          title: course.title,
          coverUrl: course.coverUrl ?? null,
          pricingType: course.pricingType,
          priceCents: course.priceCents,
          currency: course.currency,
          state: standing.state,
          percentComplete: standing.percentComplete,
          dueDates: [
            ...row.dueDates
              .filter((due) => due.module.courseId === course.id)
              .flatMap((due) => {
                const resolved = resolveDueModule(due.module);
                if (!resolved) return [];
                return [{ moduleId: due.module.id, title: resolved.title, dueAt: due.dueAt.toISOString(), done: resolved.done }];
              }),
            ...(dueAt ? [{ moduleId: null, title: "Whole course", dueAt: dueAt.toISOString(), done: standing.state === "completed" }] : []),
          ].sort((a, b) => a.dueAt.localeCompare(b.dueAt)),
        }];
      }),
    })),
  };
}
