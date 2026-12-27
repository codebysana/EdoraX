import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { strFromU8, unzipSync } from "fflate";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/db/prisma.js";
import { createSession } from "../../src/services/auth/session.js";
import { processNextExport, sweepExports } from "../../src/services/data-center/exports.js";
import { createCourseFixture } from "../helpers/fixtures.js";

const app = createApp();
let fx: Awaited<ReturnType<typeof createCourseFixture>>;
let mentorToken = "";
let exportId = "";

beforeAll(async () => {
  fx = await createCourseFixture();
  mentorToken = (await createSession(fx.mentor.id)).sessionToken;
});
afterAll(async () => {
  // Deletion requests deliberately have no user relation, so no cascade removes them.
  await prisma.accountDeletionRequest.deleteMany({ where: { userId: fx.learner.id } });
  await fx.cleanup();
});

const learner = () => ({ Authorization: `Bearer ${fx.learnerToken}` });
const mentor = () => ({ Authorization: `Bearer ${mentorToken}` });
const download = () => `/api/v1/data-center/exports/${exportId}/download`;

describe("/api/v1/data-center", () => {
  it("requires a session", async () => {
    expect((await request(app).get("/api/v1/data-center")).status).toBe(401);
  });

  it("allows one running export at a time", async () => {
    const first = await request(app).post("/api/v1/data-center/exports").set(learner()).send({ categories: ["profile", "learning"] });
    expect(first.status).toBe(201);
    exportId = first.body.data.id;

    const second = await request(app).post("/api/v1/data-center/exports").set(learner()).send({ categories: ["profile"] });
    expect(second.status).toBe(409);
  });

  it("builds a ZIP that holds no secrets", async () => {
    // Other suites do not queue exports, so this drains only ours.
    while (await processNextExport()) {
      // keep going
    }
    const file = await request(app)
      .get(download())
      .set(learner())
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => done(null, Buffer.concat(chunks)));
      });
    expect(file.status).toBe(200);

    const entries = unzipSync(new Uint8Array(file.body));
    expect(Object.keys(entries).sort()).toEqual(["README.txt", "learning.json", "profile.json"]);
    const profile = strFromU8(entries["profile.json"]!);
    expect(profile).toContain(fx.learner.email);
    expect(profile).not.toMatch(/passwordHash|totpSecret|sessionToken|ciphertext/);
  });

  it("never serves another user's export", async () => {
    expect((await request(app).get(download()).set(mentor())).status).toBe(404);
  });

  it("stops serving after expiry and deletes the file", async () => {
    await prisma.dataExportRequest.update({ where: { id: exportId }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await request(app).get(download()).set(learner())).status).toBe(410);
    await sweepExports();
    expect(await prisma.dataExportFile.count({ where: { requestId: exportId } })).toBe(0);
  });

  it("records, protects and cancels a deletion request", async () => {
    const wrong = await request(app).post("/api/v1/data-center/deletion").set(learner()).send({ confirmEmail: "no@test.local" });
    expect(wrong.status).toBe(400);

    const asked = await request(app).post("/api/v1/data-center/deletion").set(learner()).send({ confirmEmail: fx.learner.email });
    expect(asked.status).toBe(201);
    expect(asked.body.data.status).toBe("PENDING");

    expect((await request(app).get("/api/v1/data-center/admin/deletions").set(learner())).status).toBe(403);

    const cancelled = await request(app).post("/api/v1/data-center/deletion/cancel").set(learner());
    expect(cancelled.body.data.history.map((h: { status: string }) => h.status)).toEqual(["PENDING", "CANCELLED"]);
  });

  // Last: it erases the fixture's learner.
  it("anonymises the account only after the grace period", async () => {
    const admin = await prisma.user.create({
      data: { email: `admin-${fx.tag}@test.local`, role: "ADMIN", emailVerified: new Date() },
    });
    const adminAuth = { Authorization: `Bearer ${(await createSession(admin.id)).sessionToken}` };
    try {
      const asked = await request(app).post("/api/v1/data-center/deletion").set(learner()).send({ confirmEmail: fx.learner.email });
      const resolve = () =>
        request(app)
          .post(`/api/v1/data-center/admin/deletions/${asked.body.data.id}/resolve`)
          .set(adminAuth)
          .send({ status: "COMPLETED", note: "Erased" });

      expect((await resolve()).status).toBe(409);
      await prisma.accountDeletionRequest.update({ where: { id: asked.body.data.id }, data: { scheduledFor: new Date(0) } });
      expect((await resolve()).status).toBe(200);

      const user = await prisma.user.findUniqueOrThrow({ where: { id: fx.learner.id } });
      expect(user).toMatchObject({ name: "Deleted user", passwordHash: null, email: `deleted-${user.id}@deleted.invalid` });
      // The enrollment is retained; the sessions are not.
      expect(await prisma.enrollment.count({ where: { userId: fx.learner.id } })).toBe(1);
      expect((await request(app).get("/api/v1/data-center").set(learner())).status).toBe(401);
    } finally {
      await prisma.emailOutbox.deleteMany({ where: { toEmail: fx.learner.email } });
      await prisma.session.deleteMany({ where: { userId: admin.id } });
      await prisma.user.delete({ where: { id: admin.id } });
    }
  });
});
