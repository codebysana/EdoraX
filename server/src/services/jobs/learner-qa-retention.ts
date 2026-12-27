import { prisma } from "../../db/prisma.js";
import { env } from "../../config/env.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const BATCH = 500;

/**
 * Removes the text of chapter questions older than LEARNER_QA_RETENTION_DAYS: the question, the answer, the
 * question hash and any feedback comment, plus the written reasons on evaluations (an AI rationale can quote the
 * answer, and a reviewer's note can quote the question). The row stays, with `contentPurgedAt` set, so usage
 * counts, categories, ratings and scores keep working in the dashboard. Only rows that still hold text are
 * touched, so rows from before tracking are not mislabelled as purged. Safe to run again at any time.
 * See docs/18-ai-answer-quality.mdx.
 */
export async function runLearnerQaRetention(now = new Date()): Promise<{ purged: number; rationalesPurged: number }> {
  const cutoff = new Date(now.getTime() - env.LEARNER_QA_RETENTION_DAYS * DAY_MS);
  let purged = 0;
  for (;;) {
    const due = await prisma.learnerQuestion.findMany({
      where: {
        createdAt: { lt: cutoff },
        OR: [{ question: { not: null } }, { answer: { not: null } }, { feedbackComment: { not: null } }],
      },
      orderBy: { createdAt: "asc" },
      take: BATCH,
      select: { id: true },
    });
    if (due.length === 0) break;
    const ids = due.map((row) => row.id);
    await prisma.$transaction([
      prisma.learnerQuestion.updateMany({
        where: { id: { in: ids } },
        data: { question: null, answer: null, questionHash: null, feedbackComment: null, contentPurgedAt: now },
      }),
      prisma.aiAnswerEvaluation.updateMany({ where: { questionId: { in: ids } }, data: { rationale: {} } }),
    ]);
    purged += ids.length;
    if (due.length < BATCH) break;
  }
  // Second sweep: evaluation reasons can outlive the text above (a review note written after the
  // question was purged, or on a row that never held text). Clear any rationale left on old exchanges.
  const rationalesPurged = await prisma.$executeRaw`
    UPDATE "AiAnswerEvaluation" e SET "rationale" = '{}'::jsonb
    FROM "LearnerQuestion" q
    WHERE e."questionId" = q."id" AND q."createdAt" < ${cutoff} AND e."rationale" <> '{}'::jsonb`;
  return { purged, rationalesPurged };
}
