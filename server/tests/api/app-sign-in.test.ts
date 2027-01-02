import { createHash, randomBytes } from "node:crypto";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { env } from "../../src/config/env.js";
import { prisma } from "../../src/db/prisma.js";
import { createCourseFixture } from "../helpers/fixtures.js";

// The phone app's Google sign-in, from the first address to the session. Only Google itself is made up.
const app = createApp();
const START = "/api/v1/auth/google";
const EXCHANGE = "/api/v1/auth/app/exchange";
const verifier = randomBytes(32).toString("base64url");
const challenge = createHash("sha256").update(verifier).digest("base64url");
const saved = { id: env.GOOGLE_CLIENT_ID, secret: env.GOOGLE_CLIENT_SECRET };
let fx: Awaited<ReturnType<typeof createCourseFixture>>;

/** Starts in the app, answers as Google for this email, and returns the address the browser ends on. */
async function throughGoogle(email: string, query: Record<string, string> = { app: challenge }) {
  const start = await request(app).get(START).query(query);
  const google = new URL(start.headers.location);
  expect(google.host).toBe("accounts.google.com");
  const claims = { iss: "https://accounts.google.com", aud: "id", exp: Date.now() / 1000 + 600, nonce: google.searchParams.get("nonce"), sub: `sub-${email}`, email, email_verified: true };
  const idToken = `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.x`;
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ id_token: idToken }))));
  const cookie = String(start.headers["set-cookie"]?.[0]).split(";")[0];
  return request(app).get(`${START}/callback`).query({ code: "from-google", state: google.searchParams.get("state") }).set("Cookie", cookie);
}
const codeIn = (location: string) => new URL(location).searchParams.get("code")!;
const exchange = (code: string, proof = verifier) => request(app).post(EXCHANGE).send({ code, verifier: proof });

beforeAll(async () => {
  env.GOOGLE_CLIENT_ID = "id";
  env.GOOGLE_CLIENT_SECRET = "secret";
  fx = await createCourseFixture();
});
afterEach(() => vi.unstubAllGlobals());
afterAll(async () => {
  env.GOOGLE_CLIENT_ID = saved.id;
  env.GOOGLE_CLIENT_SECRET = saved.secret;
  await prisma.verificationToken.deleteMany({ where: { identifier: { startsWith: "app-code:" } } });
  await fx.cleanup();
});

describe("Google sign-in from the phone app", () => {
  it("comes back to the app with a code that opens a session, and signs nobody in to the website", async () => {
    const back = await throughGoogle(fx.learner.email);
    expect(back.headers.location).toMatch(/^edorax:\/\/sign-in\?code=[A-Za-z0-9_-]{43}$/);
    expect(JSON.stringify(back.headers["set-cookie"])).not.toContain("session-token");

    const res = await exchange(codeIn(back.headers.location));
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.body.data.user).toMatchObject({ id: fx.learner.id, email: fx.learner.email });
    const me = await request(app).get("/api/v1/auth/me").set("Authorization", `Bearer ${res.body.data.session.token}`);
    expect(me.body.data.user.id).toBe(fx.learner.id);
  });

  it("gives one session for a code, even when two requests arrive together", async () => {
    const code = codeIn((await throughGoogle(fx.learner.email)).headers.location);
    const statuses = (await Promise.all([exchange(code), exchange(code)])).map((res) => res.status).sort();
    expect(statuses).toEqual([200, 400]);
  });

  it("refuses a code without the verifier of the app that started, and keeps it for that app", async () => {
    const code = codeIn((await throughGoogle(fx.learner.email)).headers.location);
    const stolen = await exchange(code, randomBytes(32).toString("base64url"));
    expect(stolen.status).toBe(400);
    expect(stolen.body.code).toBe("APP_CODE_INVALID");
    expect((await exchange(code)).status).toBe(200);
  });

  it("refuses an old code, and never stores the code itself", async () => {
    const code = codeIn((await throughGoogle(fx.learner.email)).headers.location);
    const mine = { identifier: { startsWith: "app-code:" } };
    expect(JSON.stringify(await prisma.verificationToken.findMany({ where: mine }))).not.toContain(code);
    await prisma.verificationToken.updateMany({ where: mine, data: { expires: new Date(Date.now() - 1000) } });
    expect((await exchange(code)).status).toBe(400);
  });

  it("does not make an account for a new Google address", async () => {
    const email = `nobody-${Date.now()}@buildment.dev`;
    expect((await throughGoogle(email)).headers.location).toBe("edorax://sign-in?error=google-no-account");
    expect(await prisma.user.count({ where: { email } })).toBe(0);
  });

  it("does not open a session for an account suspended in between", async () => {
    const code = codeIn((await throughGoogle(fx.learner.email)).headers.location);
    await prisma.user.update({ where: { id: fx.learner.id }, data: { suspendedAt: new Date() } });
    const res = await exchange(code);
    await prisma.user.update({ where: { id: fx.learner.id }, data: { suspendedAt: null } });
    expect(res.body.code).toBe("ACCOUNT_SUSPENDED");
  });

  it("returns to the app when the learner says no at Google", async () => {
    const start = await request(app).get(START).query({ app: challenge });
    const res = await request(app).get(`${START}/callback`).query({ error: "access_denied" }).set("Cookie", String(start.headers["set-cookie"]?.[0]).split(";")[0]);
    expect(res.headers.location).toBe("edorax://sign-in?error=google-denied");
  });

  it("refuses a challenge that is not one", async () => {
    expect((await request(app).get(START).query({ app: "short" })).headers.location).toBe("/login?error=google-invalid");
  });

  it("leaves the website's own Google sign-in as it was", async () => {
    const back = await throughGoogle(fx.learner.email, { redirectTo: "/courses/linux" });
    expect(back.headers.location).toBe("/courses/linux");
    expect(JSON.stringify(back.headers["set-cookie"])).toContain("session-token");
  });

  it("tells the app that the button works", async () => {
    expect((await request(app).get("/api/v1/auth/providers")).body.data).toEqual({ google: true, googleApp: true });
  });
});
