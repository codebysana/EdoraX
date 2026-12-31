import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { requireVerified } from "../../middlewares/require-verified.js";
import { listInterviewTracks } from "../../services/ai/interview/catalog.js";
import { ok } from "../../utils/responses.js";

import { validateBody, validateParams } from "../../middlewares/validate.js";
import { userRateLimit } from "../../middlewares/rate-limit.js";
import { attemptParams, audioPacket, startAttemptBody } from "../../shared/api/interviews.js";
import { activeAttempt, attemptView, endAttempt, ownedAttempt, startAttempt } from "../../services/ai/interview/attempts.js";

import { deleteAiCredential, getAiCredentialStatus, saveAiCredential, testAiCredential } from "../../services/ai/credentials.js";
import { aiCredentialSaveBody } from "../../validations/ai.js";

import { exchangeAudio, flushVoice, stopLearnerVoice, stopVoice } from "../../services/ai/interview/relay.js";

const router = Router();
router.use(authenticate, requireVerified);
router.use((_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});
router.get("/tracks", async (_req, res) => {
  ok(res, await listInterviewTracks());
});

router.post("/attempts", validateBody(startAttemptBody),
  userRateLimit({ scope: "track-start", max: 12, message: "Please wait before starting again." }),
  async (req, res) => { ok(res, await startAttempt(req.user!.id, req.body)); });
router.get("/attempts/active", async (req, res) => {
  const row = await activeAttempt(req.user!.id);
  ok(res, { attempt: row ? attemptView(row) : null });
});
router.get("/attempts/:id", validateParams(attemptParams), async (req, res) => {
  ok(res, attemptView(await ownedAttempt(req.user!.id, String(req.params.id))));
});
for (const action of ["submit", "cancel"] as const) {
  router.post("/attempts/:id/" + action, validateParams(attemptParams), async (req, res) => {
    const id = String(req.params.id);
    await flushVoice(req.user!.id, id);
    const result = await endAttempt(req.user!.id, id, action);
    stopVoice(id);
    ok(res, result);
  });
}

const voiceKey = { purpose: "INTERVIEW" } as const;
const keyLimit = userRateLimit({ scope: "interview-key", max: 8, message: "Please wait before checking another key." });
router.get("/credential", async (req, res) => {
  ok(res, await getAiCredentialStatus(req.user!.id, voiceKey));
});
router.put("/credential", keyLimit, validateBody(aiCredentialSaveBody.pick({ apiKey: true }).strict()), async (req, res) => {
  const status = await saveAiCredential(req.user!.id, { provider: "GEMINI", apiKey: req.body.apiKey }, voiceKey);
  stopLearnerVoice(req.user!.id);
  ok(res, status);
});
router.post("/credential/test", keyLimit, async (req, res) => {
  ok(res, await testAiCredential(req.user!.id, voiceKey));
});
router.delete("/credential", async (req, res) => {
  await deleteAiCredential(req.user!.id, "INTERVIEW");
  stopLearnerVoice(req.user!.id);
  ok(res, await getAiCredentialStatus(req.user!.id, voiceKey));
});

router.post("/attempts/:id/audio", validateParams(attemptParams), validateBody(audioPacket),
  userRateLimit({ scope: "interview-audio", max: 240, message: "Too many audio packets." }),
  async (req, res) => { ok(res, await exchangeAudio(req.user!.id, String(req.params.id), req.body)); });

export default router;
