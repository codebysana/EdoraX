import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/db/prisma.js";
import { createSession } from "../../src/services/auth/session.js";
import { createCourseFixture } from "../helpers/fixtures.js";

// A new course starts with an empty "Part 1" module, and a module can hold only draft chapters. Neither
// has anything for a learner, so the learner's outline, the class's due dates and the gradebook leave
// them out. The gradebook spreadsheet names the course on every column, even when the class has one.

const app = createApp();
let fx: Awaited<ReturnType<typeof createCourseFixture>>;
let teacherToken = "";
let classId = "";
let emptyModuleId = "";
let draftModuleId = "";

const teacher = () => ({ Authorization: `Bearer ${teacherToken}` });

beforeAll(async () => {
  fx = await createCourseFixture();
  teacherToken = (await createSession(fx.mentor.id)).sessionToken;
  const empty = await prisma.module.create({ data: { courseId: fx.course.id, title: "Part 1", order: 0 } });
  emptyModuleId = empty.id;
  const drafts = await prisma.module.create({ data: { courseId: fx.course.id, title: "Drafts only", order: 2 } });
  draftModuleId = drafts.id;
  await prisma.chapter.create({ data: { courseId: fx.course.id, moduleId: drafts.id, slug: "draft-chapter", title: "Draft", order: 3, source: "# Draft" } });
  const created = await request(app).post("/api/v1/teach/classes").set(teacher()).send({ name: "Empty module class", courseIds: [fx.course.id] });
  classId = created.body.data.id;
  await prisma.teachingClassMember.create({ data: { classId, userId: fx.learner.id } });
  const dueAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await prisma.teachingClassDueDate.createMany({
    data: [
      { classId, moduleId: emptyModuleId, dueAt },
      { classId, moduleId: fx.chapterA.moduleId!, dueAt },
      { classId, moduleId: draftModuleId, dueAt },
    ],
  });
});

afterAll(async () => {
  await prisma.teachingClass.deleteMany({ where: { teacherId: fx.mentor.id } });
  await fx.cleanup();
});

describe("modules with nothing in them", () => {
  it("are left out of the learner's course outline", async () => {
    const res = await request(app).get(`/api/v1/courses/${fx.course.slug}/overview`).set({ Authorization: `Bearer ${fx.learnerToken}` });
    expect(res.status).toBe(200);
    expect(res.body.data.syllabus.modules.map((module: { title: string }) => module.title)).toEqual(["Module 1"]);
  });

  it("are left out of the class's due dates", async () => {
    const res = await request(app).get(`/api/v1/teach/classes/${classId}`).set(teacher());
    expect(res.status).toBe(200);
    expect(res.body.data.courses[0].modules.map((module: { title: string }) => module.title)).toEqual(["Module 1"]);
  });

  it("are left out of the learner's My Classes due dates even when saved earlier", async () => {
    const res = await request(app).get("/api/v1/classes").set({ Authorization: `Bearer ${fx.learnerToken}` });
    expect(res.status).toBe(200);
    const joined = res.body.data.classes.find((item: { id: string }) => item.id === classId);
    expect(joined?.courses[0]?.dueDates.map((due: { title: string }) => due.title)).toEqual(["Module 1"]);
  });

  it("are left out of the gradebook", async () => {
    const res = await request(app).get(`/api/v1/teach/classes/${classId}/gradebook`).set(teacher());
    expect(res.status).toBe(200);
    const modules = res.body.data.columns.filter((column: { kind: string }) => column.kind === "module");
    expect(modules.map((column: { label: string }) => column.label)).toEqual(["Module 1"]);
  });

  it("are left out of the spreadsheet, which names the course on every column", async () => {
    const res = await request(app).get(`/api/v1/teach/classes/${classId}/gradebook/export`).set(teacher());
    expect(res.status).toBe(200);
    const header = res.text.split("\n")[0]!;
    expect(header).toContain(`${fx.course.title}: Module 1 (mark %)`);
    expect(header).toContain(`${fx.course.title}: Course total (mark %)`);
    expect(header).not.toContain("Part 1");
    expect(header).not.toContain("Drafts only");
  });
});
