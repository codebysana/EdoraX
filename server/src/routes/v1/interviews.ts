import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { requireVerified } from "../../middlewares/require-verified.js";
import { listInterviewTracks } from "../../services/ai/interview/catalog.js";
import { ok } from "../../utils/responses.js";

import { validateBody, validateParams } from "../../middlewares/validate.js";
import { userRateLimit } from "../../middlewares/rate-limit.js";
import { attemptParams, startAttemptBody } from "../../shared/api/interviews.js";
import { activeAttempt, attemptView, endAttempt, ownedAttempt, startAttempt } from "../../services/ai/interview/attempts.js";

const router = Router();
router.use(authenticate, requireVerified);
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
    ok(res, await endAttempt(req.user!.id, String(req.params.id), action));
  });
}

export default router;
