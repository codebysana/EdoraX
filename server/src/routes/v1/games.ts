import { Router } from "express";
import * as games from "../../controllers/games.js";
import { authenticate, optionalAuth } from "../../middlewares/authenticate.js";
import { userRateLimit } from "../../middlewares/rate-limit.js";
import { requireVerified } from "../../middlewares/require-verified.js";
import { validate, validateParams } from "../../middlewares/validate.js";
import { gameAnswerBody, gameDayParams, gameParams } from "../../validations/games.js";

// Daily puzzle games. Looking and practising are open to everyone; today's puzzle needs an account,
// or anyone could solve it signed out first and then sign in for a three second time.
const router = Router();

const answerLimiter = userRateLimit({
  scope: "game-answer",
  max: 30,
  message: "That is a lot of tries in a minute. Take a breath and try again.",
});

router.get("/", optionalAuth, games.hub);
router.get("/:gameId", optionalAuth, validateParams(gameParams), games.show);
router.post("/:gameId/start", authenticate, requireVerified, validateParams(gameParams), games.start);
router.post(
  "/:gameId/days/:day/answer",
  authenticate,
  requireVerified,
  answerLimiter,
  validate({ params: gameDayParams, body: gameAnswerBody }),
  games.answer
);
router.get("/:gameId/practice/:day", validateParams(gameDayParams), games.practice);
// No per-visitor limit here: visitors reach the API through the website's proxy and would share one address.
router.post("/:gameId/practice/:day/check", validate({ params: gameDayParams, body: gameAnswerBody }), games.practiceCheck);

export default router;
