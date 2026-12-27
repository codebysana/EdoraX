import { prisma } from "../../db/prisma.js";
import type { DataExportCategory } from "../../shared/api/data-center.js";

// What each export category contains. Every query is scoped to `userId`, and every field is
// listed with `select`: an export only holds what is named here, so a column added later
// (a secret, an internal note) never leaks by default.
//
// Deliberately left out: password hash, TOTP secret and recovery codes, session and OAuth
// tokens, the encrypted AI key, block configs (quiz answers and rubrics), mentor-only AI
// drafts, integrity signals and other people's identities.

type Collector = (userId: string) => Promise<unknown>;

const courseTitle = { select: { title: true, slug: true } } as const;

export const COLLECTORS: Record<DataExportCategory, Collector> = {
  profile: (userId) =>
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        emailVerified: true,
        name: true,
        image: true,
        role: true,
        createdAt: true,
        firstRun: true,
        weeklyGoalKind: true,
        weeklyGoalTarget: true,
        goalPeriod: true,
        weeklyGoalNote: true,
        leaderboardOptIn: true,
        profilePublic: true,
        publicSlug: true,
        profile: { select: { timezone: true, skills: true, headline: true, learningInPublic: true } },
        accounts: { select: { provider: true } },
        aiCredential: { select: { provider: true, model: true, lastFour: true, createdAt: true } },
        notificationPreference: { select: { emailOptOut: true, inAppOptOut: true } },
        reviewDigestPreference: { select: { frequency: true, itemsPerEmail: true, sendHourLocal: true } },
        organizationMemberships: { select: { role: true, createdAt: true, organization: { select: { name: true } } } },
        classMemberships: { select: { joinedAt: true, class: { select: { name: true } } } },
      },
    }),

  learning: async (userId) => {
    // Enrollments made before the account existed hang off the learner profile.
    const enrollments = await prisma.enrollment.findMany({
      where: { OR: [{ userId }, { learnerProfile: { userId } }] },
      select: {
        id: true,
        course: courseTitle,
        status: true,
        lifecycle: true,
        source: true,
        percentComplete: true,
        totalScore: true,
        maxScore: true,
        createdAt: true,
        startedAt: true,
        completedAt: true,
        chapterProgress: {
          select: {
            chapter: { select: { title: true, slug: true } },
            status: true,
            score: true,
            maxScore: true,
            timeSpentSeconds: true,
            startedAt: true,
            completedAt: true,
            learningLog: true,
          },
        },
        dailyActivity: { select: { date: true, activeSeconds: true } },
        studySessions: { select: { startedAt: true, endedAt: true, activeSeconds: true } },
      },
    });
    const answers = await prisma.response.findMany({
      where: { userId },
      orderBy: { submittedAt: "asc" },
      select: {
        enrollmentId: true,
        block: { select: { type: true, chapter: { select: { title: true, course: courseTitle } } } },
        attempt: true,
        status: true,
        payload: true,
        score: true,
        maxScore: true,
        isCorrect: true,
        submittedAt: true,
        review: { select: { score: true, feedback: true, verdict: true, createdAt: true } },
      },
    });
    const projectChecks = await prisma.capstoneCheck.findMany({
      where: { userId },
      select: { repoUrl: true, liveUrl: true, commitSha: true, status: true, percent: true, completed: true, createdAt: true },
    });
    const shellLabs = await prisma.shellLabProgress.findMany({
      where: { userId },
      select: { labSlug: true, steps: true, updatedAt: true },
    });
    // What was recorded about quiz sittings. Reviewer identity and notes are left out.
    const quizIntegritySignals = await prisma.integrityAttempt.findMany({
      where: { enrollment: { OR: [{ userId }, { learnerProfile: { userId } }] } },
      select: {
        chapter: { select: { title: true } },
        attempt: true,
        mode: true,
        cameraStatus: true,
        startedAt: true,
        events: { select: { type: true, at: true } },
        snapshots: { select: { takenAt: true, deletedAt: true } },
      },
    });
    return { enrollments, answers, projectChecks, shellLabs, quizIntegritySignals };
  },

  certificates: (userId) =>
    prisma.certificate.findMany({
      where: { userId },
      select: {
        code: true,
        recipientName: true,
        program: true,
        title: true,
        issuerName: true,
        issuerTitle: true,
        skills: true,
        evidence: true,
        issuedAt: true,
        revokedAt: true,
        revokedReason: true,
      },
    }),

  notes: async (userId) => ({
    highlights: await prisma.chapterHighlight.findMany({
      where: { userId },
      select: { chapter: { select: { title: true } }, quote: true, note: true, color: true, createdAt: true },
    }),
    headingNotes: await prisma.headingNote.findMany({
      where: { userId },
      select: { chapter: { select: { title: true } }, headingId: true, body: true, updatedAt: true },
    }),
    courseRatings: await prisma.courseRating.findMany({
      where: { userId },
      select: { course: courseTitle, rating: true, review: true, updatedAt: true },
    }),
    courseScores: await prisma.courseScore.findMany({
      where: { userId },
      select: { course: courseTitle, score: true, comment: true, updatedAt: true },
    }),
    chapterScores: await prisma.chapterScore.findMany({
      where: { userId },
      select: { chapter: { select: { title: true } }, score: true, comment: true, tags: true, updatedAt: true },
    }),
  }),

  support: async (userId) => {
    const threads = await prisma.helpThread.findMany({
      where: { menteeId: userId },
      select: {
        course: courseTitle,
        kind: true,
        status: true,
        quote: true,
        createdAt: true,
        messages: {
          orderBy: { createdAt: "asc" },
          select: { authorId: true, body: true, createdAt: true },
        },
      },
    });
    return {
      threads: threads.map((thread) => ({
        ...thread,
        // Who else wrote is not this person's data; only whether it was them.
        messages: thread.messages.map(({ authorId, ...message }) => ({ from: authorId === userId ? "you" : "other", ...message })),
      })),
      messagesYouWroteElsewhere: await prisma.helpMessage.findMany({
        where: { authorId: userId, thread: { menteeId: { not: userId } } },
        select: { body: true, createdAt: true },
      }),
      // The files themselves are in the ZIP's attachments/ folder.
      attachments: await prisma.helpAttachment.findMany({
        where: { uploaderId: userId },
        select: { id: true, contentType: true, createdAt: true },
      }),
    };
  },

  ai: async (userId) => ({
    interviews: await prisma.aiInterviewSession.findMany({
      where: { userId },
      select: { status: true, context: true, contextWork: true, transcript: true, feedback: true, createdAt: true, finishedAt: true },
    }),
    voiceSessions: await prisma.voiceSession.findMany({
      where: { userId },
      select: { mode: true, status: true, title: true, topic: true, transcript: true, board: true, summary: true, createdAt: true },
    }),
  }),

  payments: (userId) =>
    prisma.payment.findMany({
      where: { enrollment: { OR: [{ userId }, { learnerProfile: { userId } }] } },
      select: {
        enrollment: { select: { course: courseTitle } },
        status: true,
        currency: true,
        originalAmountCents: true,
        discountAmountCents: true,
        learnerAmountCents: true,
        amountCents: true,
        paidAt: true,
        createdAt: true,
      },
    }),

  activity: async (userId) => ({
    events: await prisma.engagementEvent.findMany({
      where: { userId },
      select: { type: true, platform: true, payload: true, createdAt: true },
    }),
    xp: await prisma.xpEntry.findMany({ where: { userId }, select: { source: true, amount: true, createdAt: true } }),
    credits: await prisma.creditEntry.findMany({ where: { userId }, select: { source: true, amount: true, createdAt: true } }),
    appActivity: await prisma.appActivityDay.findMany({ where: { userId }, select: { date: true, activeSeconds: true } }),
    kudos: await prisma.kudos.findMany({ where: { recipientId: userId }, select: { title: true, body: true, createdAt: true } }),
    notifications: await prisma.notification.findMany({
      where: { userId },
      select: { title: true, body: true, createdAt: true, readAt: true },
    }),
  }),
};
