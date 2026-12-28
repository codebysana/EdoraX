import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import request from "supertest";
// With email off, the verified gate activates accounts instead of refusing them.
vi.mock("../../src/services/email/send.js", async (original) => ({ ...(await original<object>()), emailConfigured: () => true }));
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/db/prisma.js";
import { createSession } from "../../src/services/auth/session.js";
import { isLessonPath } from "../../src/services/auth/web-handoff.js";
import { createCourseFixture } from "../helpers/fixtures.js";

const app = createApp();
const URL = "/api/v1/auth/web-handoff";
const INVALID = "/login?error=handoff-invalid";
let fx: Awaited<ReturnType<typeof createCourseFixture>>;
let lesson: string;

const askCode = async (token: string): Promise<string> => {
  const res = await request(app).post(URL).set("Authorization", `Bearer ${token}`).send({});
  expect(res.status).toBe(200);
  return res.body.data.code;
};
const open = (code: string, redirectTo = lesson) => request(app).get(URL).query({ code, redirectTo });
const pending = () => prisma.verificationToken.findMany({ where: { identifier: { startsWith: "web-handoff:" } } });

beforeAll(async () => {
  fx = await createCourseFixture();
  lesson = `/courses/${fx.course.slug}/chapter-a`;
});
afterAll(async () => {
  await prisma.verificationToken.deleteMany({ where: { identifier: { startsWith: "web-handoff:" } } });
  await fx.cleanup();
});

describe("POST /api/v1/auth/web-handoff", () => {
  it("needs a signed-in, verified learner", async () => {
    expect((await request(app).post(URL).send({})).status).toBe(401);
    expect((await request(app).post(URL).set("Authorization", `Bearer ${fx.unverifiedToken}`).send({})).status).toBe(403);
  });

  it("stores only a hash of the code, for a minute", async () => {
    const code = await askCode(fx.learnerToken);
    const rows = await pending();
    expect(JSON.stringify(rows)).not.toContain(code);
    expect(rows.at(-1)!.expires.getTime() - Date.now()).toBeLessThanOrEqual(60_000);
  });
});

describe("GET /api/v1/auth/web-handoff", () => {
  it("signs the page in to the app's own session and opens the lesson", async () => {
    const before = await prisma.session.count({ where: { userId: fx.learner.id } });
    const res = await open(await askCode(fx.learnerToken));
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe(lesson);
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.headers["set-cookie"]?.[0]).toContain(`authjs.session-token=${fx.learnerToken};`);
    expect(res.headers["set-cookie"]?.[0]).toContain("HttpOnly");
    expect(await prisma.session.count({ where: { userId: fx.learner.id } })).toBe(before);
  });

  it("works once, even when two requests arrive together", async () => {
    const code = await askCode(fx.learnerToken);
    const answers = await Promise.all([open(code), open(code)]);
    expect(answers.map((res) => res.headers.location).sort()).toEqual([lesson, INVALID].sort());
    expect((await open(code)).headers["set-cookie"]).toBeUndefined();
  });

  it("refuses an old code, an unknown code and a code made for something else", async () => {
    const old = await askCode(fx.learnerToken);
    await prisma.verificationToken.updateMany({ where: { identifier: { startsWith: "web-handoff:" } }, data: { expires: new Date(0) } });
    expect((await open(old)).headers.location).toBe(INVALID);
    expect((await open("x".repeat(43))).headers.location).toBe(INVALID);

    const other = await askCode(fx.learnerToken);
    await prisma.verificationToken.updateMany({ where: { identifier: { startsWith: "web-handoff:" }, expires: { gt: new Date() } }, data: { identifier: "magic-link:someone@test.local" } });
    expect((await open(other)).headers.location).toBe(INVALID);
    await prisma.verificationToken.deleteMany({ where: { identifier: "magic-link:someone@test.local" } });
  });

  it("stops working when the learner signs out or is suspended", async () => {
    const session = await createSession(fx.learner.id);
    const afterSignOut = await askCode(session.sessionToken);
    await request(app).post("/api/v1/auth/logout").set("Authorization", `Bearer ${session.sessionToken}`).send({});
    expect((await open(afterSignOut)).headers.location).toBe(INVALID);

    const suspended = await askCode(fx.learnerToken);
    await prisma.user.update({ where: { id: fx.learner.id }, data: { suspendedAt: new Date() } });
    expect((await open(suspended)).headers.location).toBe(INVALID);
    await prisma.user.update({ where: { id: fx.learner.id }, data: { suspendedAt: null } });
  });

  it("opens course pages and lessons only, and keeps the code when the address is refused", async () => {
    const code = await askCode(fx.learnerToken);
    for (const path of ["/dashboard", "//evil.test", "https://evil.test/courses/a/b", `/courses/${fx.course.slug}/checkout`]) {
      expect((await open(code, path)).status, path).toBe(400);
    }
    expect((await open(code)).headers.location).toBe(lesson);
  });
});

describe("isLessonPath", () => {
  it.each(["/courses/a", "/courses/net-1/1-1-start", "/courses/a/checkout-flow"])("accepts %s", (path) => expect(isLessonPath(path)).toBe(true));
  it.each(["/", "/courses", "/courses/a/", "/courses/a/b/c", "/courses/a/Checkout", "/courses/a/b?x=1", "/courses/../b", "/courses/a\\b", "/courses/a/b\n"])(
    "refuses %j",
    (path) => expect(isLessonPath(path)).toBe(false),
  );
});
