import type { Request, Response } from "express";
import { consumeWebHandoff, createWebHandoff } from "../services/auth/web-handoff.js";
import { ok } from "../utils/responses.js";
import { setSessionCookie } from "../utils/session-cookie.js";
import type { WebHandoffQuery } from "../validations/auth.js";

// POST /api/v1/auth/web-handoff: the app asks for a one-time code for its own session.
export async function create(req: Request, res: Response) {
  res.set("Cache-Control", "no-store");
  ok(res, await createWebHandoff(req.user!.loginSessionId!));
}

// GET /api/v1/auth/web-handoff?code=&redirectTo=: the app's lesson page opens this first.
export async function open(req: Request, res: Response) {
  const { code, redirectTo } = req.query as unknown as WebHandoffQuery;
  res.set({ "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
  const session = await consumeWebHandoff(code);
  if (!session) return res.redirect("/login?error=handoff-invalid");
  setSessionCookie(res, session.token, session.expires);
  res.redirect(redirectTo);
}
