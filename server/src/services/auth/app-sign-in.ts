import { createHash, randomBytes } from "node:crypto";
import { prisma } from "../../db/prisma.js";
import { BadRequestError } from "../../utils/errors.js";
import { startSession } from "./login.js";
import { assertNotSuspended, toSessionUser } from "./session.js";

// The phone app signs in with Google in the phone's own browser. The browser hands the app a one-time
// code, and the app trades it for a session. Another app could catch that address, so the code only
// works with the verifier that never left the app that started.

const PREFIX = "app-code:";
const TTL_MS = 60_000;
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const challengeOf = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");

/** What a code, a challenge and a verifier look like: 32 bytes as base64url. */
export const APP_PROOF = /^[A-Za-z0-9_-]{43}$/;

/** The app's own address, with the outcome. mobile/src/lib/google.ts reads it. */
export const appReturnUrl = (outcome: { code: string } | { error: string }) => `edorax://sign-in?${new URLSearchParams(outcome)}`;

/** A single-use code for one minute. Only its hash is stored. */
export async function createAppCode(userId: string, challenge: string) {
  const code = randomBytes(32).toString("base64url");
  await prisma.verificationToken.deleteMany({ where: { identifier: { startsWith: PREFIX }, expires: { lt: new Date() } } });
  await prisma.verificationToken.create({
    data: { identifier: `${PREFIX}${challenge}:${userId}`, token: hash(code), expires: new Date(Date.now() + TTL_MS) },
  });
  return code;
}

export async function exchangeAppCode(code: string, verifier: string) {
  const token = hash(code);
  const mine = `${PREFIX}${challengeOf(verifier)}:`;
  const row = await prisma.verificationToken.findUnique({ where: { token } });
  // The conditional delete lets only one of two parallel requests use the code.
  const used = row?.identifier.startsWith(mine)
    ? await prisma.verificationToken.deleteMany({ where: { token, expires: { gt: new Date() } } })
    : { count: 0 };
  const user = row && used.count === 1 ? await prisma.user.findUnique({ where: { id: row.identifier.slice(mine.length) } }) : null;
  if (!user) throw new BadRequestError("That sign-in took too long or was already used. Try again.", "APP_CODE_INVALID");
  assertNotSuspended(user);
  return startSession(toSessionUser(user));
}
