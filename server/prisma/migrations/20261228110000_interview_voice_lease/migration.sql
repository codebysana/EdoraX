ALTER TABLE "AiInterviewSession"
  ADD COLUMN "voiceLease" TEXT,
  ADD COLUMN "voiceUntil" TIMESTAMP(3);
CREATE INDEX "AiInterviewSession_voiceUntil_idx" ON "AiInterviewSession" ("voiceUntil");
