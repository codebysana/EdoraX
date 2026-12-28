import type { Request, Response } from "express";
import type { GameAccess } from "../shared/api/games.js";
import type { GameId } from "../shared/games/catalog.js";
import * as daily from "../services/games/daily.js";
import { isEmailVerified } from "../services/auth/email-verification.js";
import { resolveVerificationState } from "../services/auth/login.js";
import { ok } from "../utils/responses.js";

const gameIdOf = (req: Request) => req.params.gameId as GameId;
const dayOf = (req: Request) => String(req.params.day);

/** The game pages are public, so a visitor is an answer here, not an error. */
async function accessOf(req: Request): Promise<GameAccess> {
  if (!req.user) return "guest";
  const user = await resolveVerificationState(req.user);
  return user.role === "ADMIN" || isEmailVerified(user.emailVerified) ? "signed-in" : "unverified";
}

// GET /api/v1/games
export async function hub(req: Request, res: Response) {
  ok(res, await daily.loadHub(req.user ?? null, await accessOf(req)));
}

// GET /api/v1/games/:gameId
export async function show(req: Request, res: Response) {
  ok(res, await daily.loadGame(gameIdOf(req), req.user ?? null, await accessOf(req)));
}

// POST /api/v1/games/:gameId/start
export async function start(req: Request, res: Response) {
  ok(res, await daily.startToday(gameIdOf(req), req.user!.id));
}

// POST /api/v1/games/:gameId/days/:day/answer
export async function answer(req: Request, res: Response) {
  ok(res, await daily.answerDay(gameIdOf(req), req.user!.id, dayOf(req), req.body.answer));
}

// GET /api/v1/games/:gameId/practice/:day
export async function practice(req: Request, res: Response) {
  ok(res, await daily.loadPractice(gameIdOf(req), dayOf(req)));
}

// POST /api/v1/games/:gameId/practice/:day/check
export async function practiceCheck(req: Request, res: Response) {
  ok(res, await daily.checkPractice(gameIdOf(req), dayOf(req), req.body.answer));
}
