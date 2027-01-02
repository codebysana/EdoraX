import type { Request, Response } from "express";
import type { AuthSession } from "../shared/api/auth.js";
import { created, noContent, ok } from "../utils/responses.js";
import { changePassword } from "../services/auth/change-password.js";
import type { ChangePasswordBody } from "../validations/auth.js";
import { clearSessionCookie, setSessionCookie } from "../utils/session-cookie.js";
import { confirmEmailVerificationToken, resendVerification } from "../services/auth/email-verification.js";
import { createDevLoginSession } from "../services/auth/dev-login.js";
import { loginWithPassword, logout as endSession, resolveVerificationState } from "../services/auth/login.js";
import { DEVICE_COOKIE, DEVICE_HEADER } from "../services/auth/devices.js";
import { completeAccountSetup as saveAccountSetup } from "../services/auth/account-setup.js";
import { signup as createAccount } from "../services/auth/signup.js";
import { consumeMagicLink, requestMagicLink as sendMagicLink } from "../services/auth/magic-link.js";
import { serializeSessionUser } from "../services/auth/session.js";
import { APP_PROOF, appReturnUrl, createAppCode, exchangeAppCode } from "../services/auth/app-sign-in.js";
import { findGoogleUser, googleConfig, signInWithGoogle } from "../services/auth/google.js";
import {
  GOOGLE_FLOW_COOKIE,
  GOOGLE_FLOW_MAX_AGE_MS,
  GOOGLE_FLOW_PATH,
  GoogleSignInError,
  authorizeUrl,
  decodeFlow,
  encodeFlow,
  exchangeCode,
  newFlow,
  readIdToken,
} from "../services/auth/google-oauth.js";
import { isProduction } from "../config/env.js";
import { logger } from "../utils/logger.js";
import { safeRedirectTo } from "../shared/lib/safe-redirect.js";
import type { AccountSetupBody, LoginBody, SignupBody } from "../validations/auth.js";

function authSession(result: Awaited<ReturnType<typeof loginWithPassword>>): AuthSession {
  return {
    user: serializeSessionUser(result.user),
    session: { token: result.session.sessionToken, expiresAt: result.session.expires.toISOString() },
  };
}

// PATCH /api/v1/auth/password
export async function updatePassword(req: Request, res: Response) {
  await changePassword(req.user!.id, req.sessionToken!, req.body as ChangePasswordBody);
  noContent(res);
}

// PATCH /api/v1/auth/account-setup
export async function completeAccountSetup(req: Request, res: Response) {
  await saveAccountSetup(req.user!.id, req.sessionToken!, req.body as AccountSetupBody);
  noContent(res);
}

// POST /api/v1/auth/signup
export async function signup(req: Request, res: Response) {
  created(res, await createAccount(req.body as SignupBody));
}

// POST /api/v1/auth/login — sets the cookie for browsers and returns the token for API clients.
export async function login(req: Request, res: Response) {
  const deviceToken =
    (req.cookies as Record<string, string | undefined> | undefined)?.[DEVICE_COOKIE] ?? req.get(DEVICE_HEADER);
  const result = await loginWithPassword(req.body as LoginBody, deviceToken);
  setSessionCookie(res, result.session.sessionToken, result.session.expires);
  ok(res, authSession(result));
}

// POST /api/v1/auth/logout
export async function logout(req: Request, res: Response) {
  if (req.sessionToken) await endSession(req.sessionToken);
  clearSessionCookie(res);
  ok(res, { loggedOut: true });
}

// GET /api/v1/auth/me
export async function me(req: Request, res: Response) {
  const user = await resolveVerificationState(req.user!);
  ok(res, { user: serializeSessionUser(user) });
}

// POST /api/v1/auth/resend-verification
export async function resend(req: Request, res: Response) {
  const { email } = req.body as { email?: string };
  ok(res, await resendVerification({ email, user: req.user }));
}

// POST /api/v1/auth/magic-link — always 200 so the endpoint cannot enumerate accounts.
export async function requestMagicLink(req: Request, res: Response) {
  const { email, redirectTo } = req.body as { email: string; redirectTo?: string };
  await sendMagicLink({ email, redirectTo });
  ok(res, { requested: true });
}

// Browser-facing redirects below are relative on purpose: these endpoints are reached
// through the web app's proxy (email links use APP_URL, the login page links are
// same-origin), so the browser resolves them against whatever host it is on.

// GET /api/v1/auth/magic-link/verify?token=&redirectTo= — link target; signs in and lands in the app.
export async function verifyMagicLink(req: Request, res: Response) {
  const { token, redirectTo } = req.query as { token: string; redirectTo?: string };
  const result = await consumeMagicLink(token, redirectTo);
  if (!result.ok) {
    return res.redirect(`/login?error=magic-${result.reason}`);
  }
  setSessionCookie(res, result.session.sessionToken, result.session.expires);
  res.redirect(result.redirectTo);
}

// GET /api/v1/auth/confirm-email?token=&redirectTo= — email link target; always lands on the login page,
// which then continues to redirectTo (for example the course the learner chose before signing up).
export async function confirmEmail(req: Request, res: Response) {
  const token = (req.query.token as string | undefined)?.trim();
  if (!token) return res.redirect("/login?error=verify-missing");

  const result = await confirmEmailVerificationToken(token);
  if (!result.ok) {
    const param = result.reason === "expired" ? "verify-expired" : "verify-invalid";
    return res.redirect(`/login?error=${param}`);
  }
  const next = safeRedirectTo(req.query.redirectTo as string | undefined);
  res.redirect(`/login?verified=1&email=${encodeURIComponent(result.email)}${next ? `&redirectTo=${encodeURIComponent(next)}` : ""}`);
}

// GET /api/v1/auth/dev-login?email=&redirectTo= — seeded accounts only, never in production.
export async function devLogin(req: Request, res: Response) {
  const { email, redirectTo } = req.query as { email?: string; redirectTo?: string };
  const session = await createDevLoginSession({ email, redirectTo });
  setSessionCookie(res, session.sessionToken, session.expires);
  res.redirect(session.redirectTo);
}

// GET /api/v1/auth/providers — which sign-in buttons the pages show.
export function providers(_req: Request, res: Response) {
  const google = googleConfig() !== null;
  // The phone app looks for googleApp: an API without it would leave the learner signed in on the website instead.
  ok(res, { google, googleApp: google });
}

// POST /api/v1/auth/app/exchange: the phone app trades its one-time code for a session.
export async function exchangeApp(req: Request, res: Response) {
  const { code, verifier } = req.body as { code: string; verifier: string };
  res.set("Cache-Control", "no-store");
  ok(res, authSession(await exchangeAppCode(code, verifier)));
}

const FLOW_COOKIE_OPTIONS = { httpOnly: true, sameSite: "lax" as const, secure: isProduction, path: GOOGLE_FLOW_PATH };

/** Where a Google sign-in that failed ends: back in the phone app when it started there, else on the login page. */
const googleErrorUrl = (reason: string, app?: string) => (app ? appReturnUrl({ error: `google-${reason}` }) : `/login?error=google-${reason}`);

// GET /api/v1/auth/google?redirectTo=&app= — sends the browser to Google. Sign in and sign up are the same step.
// The phone app opens it with `app`, its challenge: then nobody is signed in here and no account is made.
export function startGoogle(req: Request, res: Response) {
  const { app } = req.query;
  if (app !== undefined && (typeof app !== "string" || !APP_PROOF.test(app))) return res.redirect(googleErrorUrl("invalid"));
  const config = googleConfig();
  if (!config) return res.redirect(googleErrorUrl("unavailable", app));
  const flow = newFlow(safeRedirectTo(req.query.redirectTo as string | undefined), app);
  res.cookie(GOOGLE_FLOW_COOKIE, encodeFlow(flow), { ...FLOW_COOKIE_OPTIONS, maxAge: GOOGLE_FLOW_MAX_AGE_MS });
  res.redirect(authorizeUrl(config, flow));
}

// GET /api/v1/auth/google/callback — Google sends the browser back here with a one-time code.
export async function finishGoogle(req: Request, res: Response) {
  const flow = decodeFlow((req.cookies as Record<string, string> | undefined)?.[GOOGLE_FLOW_COOKIE]);
  res.clearCookie(GOOGLE_FLOW_COOKIE, FLOW_COOKIE_OPTIONS);

  const fail = (reason: string) => res.redirect(googleErrorUrl(reason, flow?.app));
  const config = googleConfig();
  if (!config) return fail("unavailable");
  const { code, state, error } = req.query as { code?: string; state?: string; error?: string };
  if (error) return fail("denied");
  if (!flow || !code || state !== flow.state) return fail("invalid");

  let result: Awaited<ReturnType<typeof signInWithGoogle>>;
  try {
    const profile = readIdToken(await exchangeCode(config, code, flow.verifier), config, flow.nonce);
    if (flow.app) {
      const found = await findGoogleUser(profile, { createAccount: false });
      return found.ok ? res.redirect(appReturnUrl({ code: await createAppCode(found.user.id, flow.app) })) : fail(found.reason);
    }
    result = await signInWithGoogle(profile, flow.redirectTo);
  } catch (caught) {
    if (!(caught instanceof GoogleSignInError)) throw caught;
    logger.warn({ message: caught.message }, "[auth] google sign-in failed");
    return fail("failed");
  }
  if (!result.ok) return fail(result.reason);
  setSessionCookie(res, result.session.sessionToken, result.session.expires);
  res.redirect(result.redirectTo);
}
