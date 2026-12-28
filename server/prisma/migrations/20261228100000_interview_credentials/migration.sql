BEGIN;
ALTER TABLE "AiCredential" ADD COLUMN "purpose" TEXT NOT NULL DEFAULT 'GENERAL',
  ADD CONSTRAINT "AiCredential_purpose_check" CHECK (
    purpose = 'GENERAL' OR (purpose = 'INTERVIEW' AND provider = 'GEMINI')
  );
CREATE UNIQUE INDEX "AiCredential_userId_purpose_key" ON "AiCredential" ("userId", "purpose");
DROP INDEX "AiCredential_userId_key";
COMMIT;
