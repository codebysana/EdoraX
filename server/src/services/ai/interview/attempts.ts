import { testAiCredential } from "../credentials.js";
import { prisma } from "../../../db/prisma.js";
import type { AiInterviewSession } from "../../../generated/prisma/index.js";
import type { AttemptView, StartAttempt } from "../../../shared/api/interviews.js";
import { AiInterviewTranscriptSchema } from "../../../shared/blocks/ai-interview/schema.js";
import { ConflictError, NotFoundError } from "../../../utils/errors.js";

export function deadline(row: AiInterviewSession) {
  return row.createdAt.getTime() + row.configuredDurationSeconds! * 1000;
}

export function attemptView(row: AiInterviewSession): AttemptView {
  return {
    id: row.id, trackId: row.trackId!, status: row.status, reason: row.endReason,
    durationSeconds: row.configuredDurationSeconds!, inactivitySeconds: row.configuredInactivitySeconds!,
    expiresAt: deadline(row), serverTime: Date.now(), transcript: AiInterviewTranscriptSchema.parse(row.transcript),
  };
}

export async function ownedAttempt(userId: string, id: string) {
  const row = await prisma.aiInterviewSession.findFirst({ where: { userId, id, trackId: { not: null } } });
  if (!row) throw new NotFoundError("Interview not found.");
  if (row.status === "ACTIVE" && deadline(row) <= Date.now()) {
    await closeAttempt(row, "Time expired", true);
    return prisma.aiInterviewSession.findUniqueOrThrow({ where: { id, userId } });
  }
  return row;
}

export async function closeAttempt(row: AiInterviewSession, reason: string, abandoned: boolean) {
  const now = new Date();
  return prisma.aiInterviewSession.updateMany({
    where: { id: row.id, userId: row.userId, trackId: { not: null }, status: "ACTIVE" },
    data: { status: abandoned ? "ABANDONED" : "FINISHED", finishedAt: now,
      cancelledAt: abandoned ? now : null, endReason: reason },
  });
}

export async function activeAttempt(userId: string) {
  const row = await prisma.aiInterviewSession.findFirst({
    where: { userId, requestId: { not: null }, status: "ACTIVE", trackId: { not: null } },
    select: { id: true },
  });
  if (!row) return null;
  const attempt = await ownedAttempt(userId, row.id);
  return attempt.status === "ACTIVE" ? attempt : null;
}

export async function startAttempt(userId: string, input: StartAttempt) {
  const { trackId, requestId } = input;
  const existing = await activeAttempt(userId);
  const retry = await prisma.aiInterviewSession.findUnique({ where: { userId_requestId: { userId, requestId } } });
  if (!existing && !retry) await testAiCredential(userId, { purpose: "INTERVIEW" });
  // Serialize starts per learner. The unique indexes also guard retries across workers.
  const row = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const previous = await tx.aiInterviewSession.findUnique({ where: { userId_requestId: { userId, requestId } } });
    if (previous) {
      if (previous.trackId !== trackId) throw new ConflictError("This request belongs to a different track.");
      return previous;
    }
    const current = await tx.aiInterviewSession.findFirst({
      where: { userId, status: "ACTIVE", requestId: { not: null }, trackId: { not: null } },
    });
    if (current) {
      if (current.trackId !== trackId) throw new ConflictError("Finish your current interview first.");
      return current;
    }
    const track = await tx.interviewTrack.findFirst({ where: { id: trackId, isActive: true } });
    if (!track) throw new NotFoundError("Interview track unavailable.");
    return tx.aiInterviewSession.create({ data: { userId, trackId, requestId, voiceUntil: new Date(Date.now() + 30000), rubricVersion: track.rubricVersion } });
  });
  return attemptView(row);
}

export async function endAttempt(userId: string, id: string, action: "submit" | "cancel") {
  const row = await ownedAttempt(userId, id);
  const reason = action === "cancel" ? "Cancelled by learner" : "Submitted";
  if (row.status === "ACTIVE") {
    if (action === "submit" && !row.turnCount) throw new ConflictError("Answer a question before submitting.");
    await closeAttempt(row, reason, action === "cancel");
  }
  const saved = await ownedAttempt(userId, id);
  if (saved.endReason !== reason) throw new ConflictError("The interview has already ended.");
  return attemptView(saved);
}
