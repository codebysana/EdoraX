import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/db/prisma.js";
import { pickFirstChapter } from "../../src/services/catalog/first-chapter.js";
import { ensureBaselineRelease } from "../../src/services/courses/releases.js";
import { createCourseFixture, QUIZ_CONFIG } from "../helpers/fixtures.js";

// The first chapter of a published, public course is open to everyone. Nothing else is.

const app = createApp();
let fx: Awaited<ReturnType<typeof createCourseFixture>>;
let secondId = "";
const catalog = (path = "") => request(app).get(`/api/v1/catalog/${fx.course.slug}${path}`);
const state = (id: string) => request(app).get(`/api/v1/blocks/${id}/state`);
const attempt = (id: string, payload: object) => request(app).post(`/api/v1/blocks/${id}/try`).send(payload);

beforeAll(async () => {
  fx = await createCourseFixture();
  await prisma.course.update({ where: { id: fx.course.id }, data: { pricingType: "PAID", priceCents: 1000 } });
  // A second ordinary chapter, which stays closed.
  const second = await prisma.chapter.create({
    data: { courseId: fx.course.id, moduleId: fx.chapterA.moduleId, slug: "chapter-c", title: "Chapter C", order: 3, source: "# C", publishedAt: new Date() },
  });
  secondId = `blk-c-${fx.tag}`;
  await prisma.block.create({ data: { id: secondId, chapterId: second.id, type: "QUIZ", order: 1, config: QUIZ_CONFIG } });
});
afterAll(async () => {
  await prisma.block.deleteMany({ where: { id: secondId } });
  await fx.cleanup();
});

describe("pickFirstChapter", () => {
  const chapter = (id: string, readerMode = "DEFAULT") => ({ id, slug: id, title: id, order: 1, estimatedMinutes: null, readerMode });
  it("takes the first chapter that is not a quiz, across empty modules", () => {
    expect(pickFirstChapter([{ order: 1, chapters: [] }, { order: 2, chapters: [chapter("q", "QUIZ"), chapter("a"), chapter("b")] }])).toMatchObject({ id: "a", moduleOrder: 2 });
    expect(pickFirstChapter([{ order: 1, chapters: [chapter("q", "QUIZ")] }])).toBeNull();
  });
});

describe("the open first chapter of a paid course", () => {
  it("is named on the course and readable without an account", async () => {
    expect((await catalog()).body.data.firstChapter).toMatchObject({ slug: "chapter-a", title: "Chapter A" });
    const res = await catalog("/first-chapter");
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ source: "# A", chapter: { slug: "chapter-a", lessonLabel: "01.01" }, course: { priceCents: 1000 } });
  });

  it("shows its blocks without answers, and keeps the blocks of other chapters closed", async () => {
    const open = await state(fx.quizBlock.id);
    expect(open.status).toBe(200);
    expect(JSON.stringify(open.body)).not.toContain("correctOptionIds");
    expect((await state(secondId)).status).toBe(401);
    expect((await state(fx.quizChapterBlocks[0].id)).status).toBe(401);
  });

  it("checks a quiz answer and stores nothing", async () => {
    const right = await attempt(fx.quizBlock.id, { selected: ["a"] });
    expect(right.status).toBe(200);
    expect(right.body.data).toMatchObject({ isCorrect: true, explanation: "Basic arithmetic." });
    expect((await attempt(fx.quizBlock.id, { selected: ["b"] })).body.data.isCorrect).toBe(false);
    expect(await prisma.response.count({ where: { blockId: fx.quizBlock.id } })).toBe(0);
    expect(await prisma.blockStats.count({ where: { blockId: fx.quizBlock.id } })).toBe(0);
  });

  it("refuses answers anywhere else", async () => {
    expect((await attempt(secondId, { selected: ["a"] })).status).toBe(401);
    expect((await attempt("nope", { selected: ["a"] })).status).toBe(404);
    expect((await attempt(fx.mustReadBlock.id, { complete: true })).body).toMatchObject({ code: "ENROLL_TO_ANSWER" });
    expect((await request(app).post(`/api/v1/blocks/${fx.quizBlock.id}/respond`).send({ selected: ["a"] })).status).toBe(401);
    expect((await request(app).get(`/api/v1/courses/${fx.course.slug}/chapters/chapter-a`)).status).toBe(401);
  });

  it("is open for a signed-in person who is not enrolled", async () => {
    const res = await state(fx.quizBlock.id).set({ Authorization: `Bearer ${fx.unverifiedToken}` });
    expect(res.status).toBe(200);
    expect(res.body.data.initialState).toBeNull();
  });

  it("stays the same chapter once the course has a release", async () => {
    await prisma.$transaction((tx) => ensureBaselineRelease(tx, fx.course.id));
    expect((await catalog("/first-chapter")).body.data.chapter.slug).toBe("chapter-a");
    expect((await state(secondId)).status).toBe(401);
  });

  it("closes for a draft course and for a course inside an organization", async () => {
    await prisma.course.update({ where: { id: fx.course.id }, data: { visibility: "ORGANIZATION" } });
    expect((await catalog("/first-chapter")).status).toBe(404);
    expect((await state(fx.quizBlock.id)).status).toBe(401);
    await prisma.course.update({ where: { id: fx.course.id }, data: { visibility: "PUBLIC", status: "DRAFT" } });
    expect((await catalog("/first-chapter")).status).toBe(404);
    expect((await attempt(fx.quizBlock.id, { selected: ["a"] })).status).toBe(401);
    await prisma.course.update({ where: { id: fx.course.id }, data: { status: "PUBLISHED" } });
  });
});
