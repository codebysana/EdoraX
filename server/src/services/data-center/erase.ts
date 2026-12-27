import { Prisma } from "../../generated/prisma/index.js";
import { UnprocessableError } from "../../utils/errors.js";
import { NOTIFICATION_CATEGORIES } from "../../shared/api/notifications.js";

// Erases an account by anonymising it. The User row stays, with nothing identifying on it,
// because retained records point at it.
//
// Retention policy (change it here):
// - Kept, no longer identifying: payments, coupon redemptions, enrollments, XP and credit
//   ledgers, numeric ratings and scores, usage counters, audit logs, the deletion record.
// - Certificates: kept but revoked, with the name removed.
// - Camera stills in object storage: removed by the integrity retention job as usual.
// - Everything else the person wrote or that describes them: deleted.

type Tx = Prisma.TransactionClient;

const DELETED_NAME = "Deleted user";

/** Things another person depends on, which have to be handed over first. */
async function eraseBlockers(tx: Tx, userId: string, role: string): Promise<string[]> {
  const [courses, audiobooks, classes, orgAdmin, withdrawals] = await Promise.all([
    tx.course.count({ where: { mentorId: userId } }),
    tx.audiobook.count({ where: { ownerId: userId } }),
    tx.teachingClass.count({ where: { teacherId: userId } }),
    tx.organizationMember.count({ where: { userId, role: "ADMIN" } }),
    tx.instructorWithdrawal.count({ where: { instructorId: userId, status: "REQUESTED" } }),
  ]);
  return [
    role === "ADMIN" ? "remove platform admin access" : "",
    courses ? `transfer ${courses} course(s)` : "",
    audiobooks ? `remove ${audiobooks} audiobook(s)` : "",
    classes ? `remove ${classes} class(es)` : "",
    orgAdmin ? "hand over organisation admin role(s)" : "",
    withdrawals ? "resolve the open withdrawal request" : "",
  ].filter(Boolean);
}

export async function eraseAccount(tx: Tx, userId: string): Promise<void> {
  const user = await tx.user.findUnique({ where: { id: userId }, select: { email: true, role: true } });
  if (!user) return;

  const blockers = await eraseBlockers(tx, userId, user.role);
  if (blockers.length) {
    throw new UnprocessableError(`Before erasing this account: ${blockers.join(", ")}.`, "ERASE_BLOCKED", blockers);
  }

  const own = { where: { userId } };
  const email = { equals: user.email, mode: "insensitive" } as const;
  const placeholder = `deleted-${userId}@deleted.invalid`;
  const enrollments = await tx.enrollment.findMany({
    where: { OR: [{ userId }, { learnerProfile: { userId } }] },
    select: { id: true },
  });
  const enrollmentId = { in: enrollments.map((e) => e.id) };

  // Pending-review counters are cached; take the answers about to be deleted out of them.
  const pending = await tx.response.groupBy({ by: ["blockId"], where: { userId, status: "PENDING_REVIEW" }, _count: true });
  for (const row of pending) {
    await tx.blockStats.updateMany({ where: { blockId: row.blockId }, data: { pendingReviews: { decrement: row._count } } });
  }

  // Sign-in
  await tx.account.deleteMany(own);
  await tx.session.deleteMany(own);
  await tx.verificationToken.deleteMany({ where: { identifier: email } });

  // Learning work and private writing
  await tx.capstoneCheck.deleteMany(own);
  await tx.response.deleteMany(own);
  await tx.personalizedPrompt.deleteMany(own);
  await tx.chapterHighlight.deleteMany(own);
  await tx.headingNote.deleteMany(own);
  await tx.shellLabProgress.deleteMany(own);
  await tx.aiInterviewSession.deleteMany(own);
  await tx.voiceSession.deleteMany(own);
  await tx.aiCredential.deleteMany(own);
  await tx.chapterProgress.updateMany({ where: { enrollmentId }, data: { learningLog: Prisma.DbNull } });
  await tx.studySession.deleteMany({ where: { enrollmentId } });
  await tx.dailyActivity.deleteMany({ where: { enrollmentId } });
  await tx.integrityEvent.deleteMany({ where: { attempt: { enrollmentId } } });
  await tx.secureExamSession.deleteMany({ where: { attempt: { enrollmentId } } });
  await tx.enrollment.updateMany({ where: { id: enrollmentId }, data: { pendingReviews: 0 } });

  // Messages and free text. Numbers stay so course averages do not shift.
  await tx.helpThread.deleteMany({ where: { menteeId: userId } });
  await tx.helpMessage.deleteMany({ where: { authorId: userId } });
  await tx.helpAttachment.deleteMany({ where: { uploaderId: userId } });
  await tx.courseRating.updateMany({ where: { userId }, data: { review: null } });
  await tx.courseScore.updateMany({ where: { userId }, data: { comment: "" } });
  await tx.chapterScore.updateMany({ where: { userId }, data: { comment: "", tags: [] } });
  await tx.moduleVersionFeedback.updateMany({ where: { userId }, data: { note: null } });
  await tx.kudos.deleteMany({ where: { recipientId: userId } });

  // Profile, memberships, activity and mail
  await tx.userProfile.deleteMany(own);
  await tx.instructorAccessRequest.deleteMany(own);
  await tx.organizationMember.deleteMany(own);
  await tx.organizationSeatAssignment.deleteMany(own);
  await tx.teachingClassMember.deleteMany(own);
  await tx.courseInstructor.deleteMany(own);
  await tx.engagementEvent.deleteMany(own);
  await tx.userAppActivity.deleteMany(own);
  await tx.appActivityDay.deleteMany(own);
  await tx.notification.deleteMany(own);
  await tx.emailOutbox.deleteMany({ where: { OR: [{ userId }, { toEmail: email }] } });
  await tx.reviewDigestItemState.deleteMany(own);
  await tx.dataExportRequest.deleteMany(own);

  // Invitations addressed to this email. Deleted, not blanked: a blank email means "open to anyone".
  await tx.invite.deleteMany({ where: { email } });
  await tx.organizationInvite.deleteMany({ where: { email } });
  await tx.courseInstructorInvite.deleteMany({ where: { email } });
  await tx.courseOwnershipTransfer.deleteMany({ where: { toEmail: email } });
  await tx.couponUsage.updateMany({ where: { OR: [{ userId }, { learnerEmail: email }] }, data: { learnerEmail: null } });

  await tx.certificate.updateMany({
    where: { userId },
    data: { recipientName: DELETED_NAME, evidence: Prisma.DbNull, revokedAt: new Date(), revokedReason: "Account deleted" },
  });
  // Email is unique on learner profiles, so each one needs its own placeholder.
  const profiles = await tx.learnerProfile.findMany({ where: { OR: [{ userId }, { email }] }, select: { id: true } });
  for (const { id } of profiles) {
    await tx.learnerProfile.update({ where: { id }, data: { email: `deleted-profile-${id}@deleted.invalid` } });
  }

  // No row would mean "everything on" for both of these.
  const optOut = { emailOptOut: [...NOTIFICATION_CATEGORIES], inAppOptOut: [...NOTIFICATION_CATEGORIES] };
  await tx.notificationPreference.upsert({ where: { userId }, create: { userId, ...optOut }, update: optOut });
  await tx.reviewDigestPreference.upsert({ where: { userId }, create: { userId, frequency: "OFF" }, update: { frequency: "OFF" } });

  await tx.user.update({
    where: { id: userId },
    data: {
      email: placeholder,
      emailVerified: null,
      name: DELETED_NAME,
      image: null,
      passwordHash: null,
      totpSecret: null,
      totpEnabledAt: null,
      totpRecoveryCodes: [],
      firstRun: Prisma.DbNull,
      publicSlug: null,
      profilePublic: false,
      leaderboardOptIn: false,
      gamificationHidden: true,
      weeklyGoalKind: null,
      weeklyGoalTarget: null,
      goalPeriod: null,
      weeklyGoalNote: null,
      weeklyGoalReminderEnabled: false,
      testerEnabled: false,
      zipImportEnabled: false,
      suspendedAt: new Date(),
      suspensionNote: "Account deleted",
    },
  });
}
