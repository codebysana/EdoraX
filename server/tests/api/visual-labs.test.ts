import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { createApp } from "../../src/app.js";
import { env } from "../../src/config/env.js";
import { prisma } from "../../src/db/prisma.js";
import { createSession } from "../../src/services/auth/session.js";
import { XP_AMOUNTS } from "../../src/shared/gamification/xp.js";
import { VISUAL_LAB_SNAPSHOT_MAX_BYTES } from "../../src/shared/api/visual-labs.js";

const app = createApp();
const tag = randomUUID().slice(0, 8);
const slug = "hld-visual-url-shortener"; // 11 checks
const secondSlug = "net-lab-fix-office"; // 4 checks
const slugTotal = 11;
const secondTotal = 4;

let userId = "";
let otherId = "";
let courseId = "";
let auth: Record<string, string> = {};
let otherAuth: Record<string, string> = {};
const initialXpFlag = env.GAMIFICATION_XP;

async function makeUser(name: string) {
  const user = await prisma.user.create({
    data: { email: `${name}-${tag}@test.local`, name, role: "MENTEE", emailVerified: new Date() },
  });
  return {
    id: user.id,
    auth: { Authorization: `Bearer ${(await createSession(user.id)).sessionToken}` },
  };
}

async function enroll(userId: string) {
  await prisma.enrollment.create({
    data: { courseId, userId, lifecycle: "ACTIVE", status: "IN_PROGRESS", source: "DIRECT", startedAt: new Date() },
  });
}

beforeAll(async () => {
  ({ id: userId, auth } = await makeUser("vlab-a"));
  ({ id: otherId, auth: otherAuth } = await makeUser("vlab-b"));
  const course = await prisma.course.create({
    data: { slug: `vlab-course-${tag}`, title: "Visual lab XP course", status: "PUBLISHED", mentorId: userId, publishedAt: new Date() },
  });
  courseId = course.id;
  // XP is enrollment-gated: user A is enrolled, user B starts unenrolled.
  await enroll(userId);
});

afterEach(() => {
  env.GAMIFICATION_XP = initialXpFlag;
});

afterAll(async () => {
  await prisma.xpEntry.deleteMany({ where: { userId: { in: [userId, otherId] } } });
  await prisma.visualLabProgress.deleteMany({ where: { userId: { in: [userId, otherId] } } });
  await prisma.session.deleteMany({ where: { userId: { in: [userId, otherId] } } });
  await prisma.enrollment.deleteMany({ where: { courseId } });
  await prisma.course.deleteMany({ where: { id: courseId } });
  await prisma.user.deleteMany({ where: { id: { in: [userId, otherId] } } });
});

describe("/api/v1/visual-labs/progress", () => {
  it("requires an authenticated user", async () => {
    expect((await request(app).get("/api/v1/visual-labs/progress")).status).toBe(401);
    expect((await request(app).get(`/api/v1/visual-labs/progress/${slug}`)).status).toBe(401);
    expect(
      (
        await request(app)
          .put(`/api/v1/visual-labs/progress/${slug}`)
          .send({ passed: false, checksPassed: 1, checksTotal: slugTotal })
      ).status
    ).toBe(401);
  });

  it("starts empty, saves partial work with a snapshot, and isolates users", async () => {
    const emptyList = await request(app).get("/api/v1/visual-labs/progress").set(auth);
    expect(emptyList.status).toBe(200);
    expect(emptyList.body.data).toEqual({ progress: {} });

    const emptyDetail = await request(app).get(`/api/v1/visual-labs/progress/${slug}`).set(auth);
    expect(emptyDetail.status).toBe(200);
    expect(emptyDetail.body.data).toEqual({ progress: null });

    const snapshot = { version: 1, board: { nodes: [{ id: "client", kind: "client", x: 0, y: 0 }], edges: [] } };
    const saved = await request(app)
      .put(`/api/v1/visual-labs/progress/${slug}`)
      .set(auth)
      .send({ passed: false, checksPassed: 2, checksTotal: slugTotal, designSnapshot: snapshot });

    expect(saved.status).toBe(200);
    expect(saved.body.data.xpAwarded).toBe(0);
    expect(saved.body.data.xpReason).toBe("not_passed");
    expect(saved.body.data.progress).toMatchObject({
      labSlug: slug,
      passed: false,
      checksPassed: 2,
      checksTotal: slugTotal,
      passedAt: null,
      designSnapshot: snapshot,
    });

    const list = await request(app).get("/api/v1/visual-labs/progress").set(auth);
    expect(list.body.data.progress[slug]).toMatchObject({
      labSlug: slug,
      passed: false,
      checksPassed: 2,
      checksTotal: slugTotal,
      passedAt: null,
    });
    expect(list.body.data.progress[slug].designSnapshot).toBeUndefined();

    const worse = await request(app)
      .put(`/api/v1/visual-labs/progress/${slug}`)
      .set(auth)
      .send({ passed: false, checksPassed: 1, checksTotal: slugTotal });
    expect(worse.status).toBe(200);
    expect(worse.body.data.progress.checksPassed).toBe(2); // best progress wins

    const otherList = await request(app).get("/api/v1/visual-labs/progress").set(otherAuth);
    expect(otherList.body.data.progress).toEqual({});
  });

  it("awards XP once on first pass and keeps passed status across later failing experiments", async () => {
    env.GAMIFICATION_XP = true;

    const firstPass = await request(app)
      .put(`/api/v1/visual-labs/progress/${slug}`)
      .set(auth)
      .send({
        passed: true,
        checksPassed: slugTotal,
        checksTotal: slugTotal,
        designSnapshot: { version: 1, board: { nodes: [], edges: [] }, load: 2000 },
      });

    expect(firstPass.status).toBe(200);
    expect(firstPass.body.data.xpAwarded).toBe(XP_AMOUNTS.visual_lab_passed);
    expect(firstPass.body.data.xpReason).toBe("awarded");
    expect(firstPass.body.data.progress.passed).toBe(true);
    expect(firstPass.body.data.progress.passedAt).toEqual(expect.any(String));
    const passedAt = firstPass.body.data.progress.passedAt;

    const secondPass = await request(app)
      .put(`/api/v1/visual-labs/progress/${slug}`)
      .set(auth)
      .send({ passed: true, checksPassed: slugTotal, checksTotal: slugTotal });

    expect(secondPass.status).toBe(200);
    expect(secondPass.body.data.xpAwarded).toBe(0);
    expect(secondPass.body.data.xpReason).toBe("already_awarded");
    expect(secondPass.body.data.progress.passedAt).toBe(passedAt);

    const experimentSnapshot = { version: 1, board: { nodes: [], edges: [] }, load: 9999 };
    const experimentFail = await request(app)
      .put(`/api/v1/visual-labs/progress/${slug}`)
      .set(auth)
      .send({
        passed: false,
        checksPassed: 1,
        checksTotal: slugTotal,
        designSnapshot: experimentSnapshot,
      });

    expect(experimentFail.status).toBe(200);
    expect(experimentFail.body.data.xpAwarded).toBe(0);
    expect(experimentFail.body.data.progress).toMatchObject({
      passed: true,
      checksPassed: slugTotal,
      checksTotal: slugTotal,
      passedAt,
      // A worse rerun never replaces the design that passed.
      designSnapshot: { version: 1, board: { nodes: [], edges: [] }, load: 2000 },
    });

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { xpTotal: true } });
    expect(user?.xpTotal).toBe(XP_AMOUNTS.visual_lab_passed);
  });

  it("derives the pass server-side and rejects a made-up check total", async () => {
    env.GAMIFICATION_XP = true;

    // The 1/1 trick: a total that is not the lab's real check count is rejected.
    const madeUp = await request(app)
      .put(`/api/v1/visual-labs/progress/${slug}`)
      .set(otherAuth)
      .send({ passed: true, checksPassed: 1, checksTotal: 1 });
    expect(madeUp.status).toBe(400);

    const zeroChecks = await request(app)
      .put(`/api/v1/visual-labs/progress/${secondSlug}`)
      .set(auth)
      .send({ passed: true, checksPassed: 0, checksTotal: 0 });
    expect(zeroChecks.status).toBe(400);

    const partial = await request(app)
      .put(`/api/v1/visual-labs/progress/${secondSlug}`)
      .set(auth)
      .send({ passed: true, checksPassed: 2, checksTotal: secondTotal });
    expect(partial.status).toBe(200);
    expect(partial.body.data.progress.passed).toBe(false);
    expect(partial.body.data.xpAwarded).toBe(0);
    expect(partial.body.data.xpReason).toBe("not_passed");
  });

  it("says not_enrolled instead of silently awarding zero XP, and pays on a later pass", async () => {
    env.GAMIFICATION_XP = true;

    const unenrolledPass = await request(app)
      .put(`/api/v1/visual-labs/progress/${secondSlug}`)
      .set(otherAuth)
      .send({ passed: true, checksPassed: secondTotal, checksTotal: secondTotal });
    expect(unenrolledPass.status).toBe(200);
    expect(unenrolledPass.body.data.progress.passed).toBe(true);
    expect(unenrolledPass.body.data.xpAwarded).toBe(0);
    expect(unenrolledPass.body.data.xpReason).toBe("not_enrolled");

    await enroll(otherId);
    const enrolledPass = await request(app)
      .put(`/api/v1/visual-labs/progress/${secondSlug}`)
      .set(otherAuth)
      .send({ passed: true, checksPassed: secondTotal, checksTotal: secondTotal });
    expect(enrolledPass.status).toBe(200);
    expect(enrolledPass.body.data.xpAwarded).toBe(XP_AMOUNTS.visual_lab_passed);
    expect(enrolledPass.body.data.xpReason).toBe("awarded");
  });

  it("rejects unknown slugs, invalid counts, and oversized snapshots", async () => {
    expect((await request(app).get("/api/v1/visual-labs/progress/no-such-lab").set(auth)).status).toBe(404);
    expect(
      (
        await request(app)
          .put("/api/v1/visual-labs/progress/no-such-lab")
          .set(auth)
          .send({ passed: false, checksPassed: 0, checksTotal: 1 })
      ).status
    ).toBe(400);

    expect(
      (
        await request(app)
          .put(`/api/v1/visual-labs/progress/${slug}`)
          .set(auth)
          .send({ passed: true, checksPassed: slugTotal + 1, checksTotal: slugTotal })
      ).status
    ).toBe(400);

    const hugeSnapshot = { version: 1, pad: "x".repeat(VISUAL_LAB_SNAPSHOT_MAX_BYTES + 100) };
    expect(
      (
        await request(app)
          .put(`/api/v1/visual-labs/progress/${slug}`)
          .set(auth)
          .send({ passed: false, checksPassed: 1, checksTotal: slugTotal, designSnapshot: hugeSnapshot })
      ).status
    ).toBe(400);
  });
});
