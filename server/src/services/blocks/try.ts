import { prisma } from "../../db/prisma.js";
import { applyTokens, contentTokenValues } from "../../shared/lib/content-tokens.js";
import { resolveCourseFamily } from "../../shared/lib/course-tracks.js";
import { BadRequestError, NotFoundError, UnauthorizedError } from "../../utils/errors.js";
import { isOpenFirstChapter } from "../catalog/first-chapter.js";
import { gradeBlock, type BlockResponseResult } from "./respond.js";

/**
 * Check a quiz or prediction in the open first chapter without an account. Nothing is stored: no
 * response, no progress, no statistics. Any other block or chapter answers as it does on /respond.
 */
export async function tryBlock(blockId: string, payload: Record<string, unknown>): Promise<BlockResponseResult> {
  const block = await prisma.block.findUnique({
    where: { id: blockId },
    select: {
      type: true,
      config: true,
      archivedAt: true,
      chapter: { select: { id: true, archivedAt: true, courseId: true, course: { select: { familySlug: true, variantFamily: true } } } },
    },
  });
  if (!block || block.archivedAt || block.chapter.archivedAt) throw new NotFoundError("Block not found");
  if (!(await isOpenFirstChapter(block.chapter.courseId, block.chapter.id))) throw new UnauthorizedError("Not signed in");
  if (block.type !== "QUIZ" && block.type !== "PREDICT") throw new BadRequestError("This answer is checked inside the course.", "ENROLL_TO_ANSWER");

  const graded = gradeBlock(block.type, block.config, payload);
  const { familySlug, variantFamily } = block.chapter.course;
  return {
    score: graded.score,
    maxScore: graded.maxScore,
    isCorrect: graded.isCorrect,
    status: graded.status,
    checkpointSatisfied: false,
    explanation: graded.explanation && applyTokens(graded.explanation, contentTokenValues(resolveCourseFamily(familySlug, variantFamily), null)),
  };
}
