BEGIN;
ALTER TABLE "AiInterviewSession"
  ADD COLUMN "requestId" TEXT,
  ADD COLUMN "endReason" TEXT,
  ADD COLUMN "cancelledAt" TIMESTAMP(3),
  ADD COLUMN "lastUserSpeechAt" TIMESTAMP(3),
  ADD COLUMN "rubricVersion" INTEGER;
CREATE UNIQUE INDEX "AiInterviewSession_userId_requestId_key" ON "AiInterviewSession"("userId", "requestId");
CREATE UNIQUE INDEX "one_active_track_per_learner" ON "AiInterviewSession"("userId")
  WHERE "requestId" IS NOT NULL AND "trackId" IS NOT NULL AND status = 'ACTIVE';
COMMIT;
