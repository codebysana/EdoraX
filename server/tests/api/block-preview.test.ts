import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/db/prisma.js";
import { createSession } from "../../src/services/auth/session.js";
import { ensureBaselineRelease } from "../../src/services/courses/releases.js";
import { publishDashboardNewChapterRelease } from "../../src/services/teach/publish-course-release.js";
import { createCourseFixture } from "../helpers/fixtures.js";

const app = createApp();

const VIDEO_CONFIG = {
  title: "A new lesson video",
  sourceUrl: "https://example.com/videos/new-lesson-720p.mp4",
  transcriptUrl: "https://example.com/videos/new-lesson-720p.vtt",
};

// The course preview always shows the newest lessons. An instructor who also has an enrollment
// can still be on an older release, and must see the new lessons' blocks all the same.
describe("GET /api/v1/blocks/:blockId/state for the course preview", () => {
  let fx: Awaited<ReturnType<typeof createCourseFixture>>;
  let oldReleaseId: string;
  let mentorToken: string;
  let evaluatorToken: string;
  let evaluatorId: string;
  let videoId: string;

  const state = (blockId: string, token: string | null, preview: boolean) => {
    const req = request(app).get(`/api/v1/blocks/${blockId}/state${preview ? "?preview=true" : ""}`);
    return token ? req.set("Authorization", `Bearer ${token}`) : req;
  };
  const tokenFor = async (userId: string) => (await createSession(userId, randomBytes(32).toString("hex"))).sessionToken;

  beforeAll(async () => {
    fx = await createCourseFixture();
    oldReleaseId = (await prisma.$transaction((tx) => ensureBaselineRelease(tx, fx.course.id))).id;

    const chapter = await prisma.chapter.create({
      data: {
        courseId: fx.course.id, moduleId: fx.chapterA.moduleId, slug: "new-chapter", title: "New chapter", order: 3,
        source: "# New", publishedAt: new Date(),
      },
    });
    videoId = `blk-video-${fx.tag}`;
    await prisma.block.create({ data: { id: videoId, chapterId: chapter.id, type: "VIDEO", order: 1, config: VIDEO_CONFIG } });
    await prisma.$transaction((tx) => publishDashboardNewChapterRelease(tx, fx.course.id, chapter.id));

    const evaluator = await prisma.user.create({
      data: { email: `evaluator-${fx.tag}@test.local`, name: "Evaluator", role: "MENTOR", emailVerified: new Date() },
    });
    evaluatorId = evaluator.id;
    await prisma.courseInstructor.create({ data: { courseId: fx.course.id, userId: evaluator.id, role: "SUBMISSION_EVALUATOR" } });

    // Everyone here is still on the first release.
    for (const userId of [fx.mentor.id, evaluator.id]) {
      await prisma.enrollment.create({
        data: { courseId: fx.course.id, userId, lifecycle: "ACTIVE", status: "IN_PROGRESS", source: "DIRECT", startedAt: new Date(), releaseId: oldReleaseId },
      });
    }
    await prisma.enrollment.update({ where: { id: fx.enrollment.id }, data: { releaseId: oldReleaseId } });
    mentorToken = await tokenFor(fx.mentor.id);
    evaluatorToken = await tokenFor(evaluator.id);
  });

  afterAll(async () => {
    await prisma.block.deleteMany({ where: { id: videoId } });
    await prisma.courseInstructor.deleteMany({ where: { courseId: fx.course.id } });
    await prisma.enrollment.deleteMany({ where: { courseId: fx.course.id, userId: evaluatorId } });
    await prisma.session.deleteMany({ where: { userId: evaluatorId } });
    await fx.cleanup();
    await prisma.user.deleteMany({ where: { id: evaluatorId } });
  });

  it("shows the course's instructor a block their own older release does not have", async () => {
    const res = await state(videoId, mentorToken, true);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ type: "VIDEO", config: VIDEO_CONFIG });
  });

  it("leaves the instructor's enrollment and progress as they were", async () => {
    const where = { courseId_userId: { courseId: fx.course.id, userId: fx.mentor.id } };
    const before = await prisma.enrollment.findUniqueOrThrow({ where });
    await state(videoId, mentorToken, true);
    expect(await prisma.enrollment.findUniqueOrThrow({ where })).toEqual(before);
    expect(before.releaseId).toBe(oldReleaseId);
    expect(await prisma.chapterProgress.count({ where: { enrollmentId: before.id } })).toBe(0);
  });

  it("keeps the release rule for the instructor outside the preview", async () => {
    expect((await state(videoId, mentorToken, false)).status).toBe(404);
  });

  it("gives a learner nothing extra when they ask for a preview", async () => {
    expect((await state(videoId, fx.learnerToken, true)).status).toBe(404);
    expect((await state(videoId, fx.learnerToken, false)).status).toBe(404);
    expect((await state(fx.quizBlock.id, fx.learnerToken, true)).status).toBe(200);
  });

  it("gives an instructor who may only check answers nothing extra, as on the preview page", async () => {
    expect((await state(videoId, evaluatorToken, true)).status).toBe(404);
  });

  it("still asks for enrollment on a paid course, preview or not", async () => {
    await prisma.course.update({ where: { id: fx.course.id }, data: { pricingType: "PAID", priceCents: 1000 } });
    try {
      const outsider = await prisma.user.create({
        data: { email: `outsider-${fx.tag}@test.local`, name: "Outsider", role: "MENTOR", emailVerified: new Date() },
      });
      try {
        expect((await state(videoId, await tokenFor(outsider.id), true)).status).toBe(403);
        expect((await state(videoId, null, true)).status).toBe(401);
        expect((await state(videoId, mentorToken, true)).status).toBe(200);
      } finally {
        await prisma.session.deleteMany({ where: { userId: outsider.id } });
        await prisma.user.delete({ where: { id: outsider.id } });
      }
    } finally {
      await prisma.course.update({ where: { id: fx.course.id }, data: { pricingType: fx.course.pricingType, priceCents: fx.course.priceCents } });
    }
  });

  it("never sends the answer key to the preview", async () => {
    const res = await state(fx.quizBlock.id, mentorToken, true);
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body.data)).not.toContain("correctOptionIds");
  });
});
