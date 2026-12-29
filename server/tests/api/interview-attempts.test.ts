import { randomUUID } from "node:crypto";
import request from "supertest";
import { saveAiCredential } from "../../src/services/ai/credentials.js";
import { expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { seedInterviewTracks } from "../../prisma/interview-tracks.js";
import { prisma } from "../../src/db/prisma.js";
import { createSession } from "../../src/services/auth/session.js";
import { createCourseFixture } from "../helpers/fixtures.js";

it("deduplicates starts, scopes ownership, and prevents reopening a cancelled attempt", async () => {
  const fx = await createCourseFixture();
  try {
    await seedInterviewTracks(prisma);
    const app = createApp();
    const url = "/api/v1/interviews/attempts";
    const track = await prisma.interviewTrack.findUniqueOrThrow({ where: { slug: "frontend" } });
    const body = { trackId: track.id, requestId: randomUUID() };
    const post = (suffix = "") => request(app).post(url + suffix).auth(fx.learnerToken, { type: "bearer" });
    await post().send({ ...body, durationSeconds: 9999 }).expect(400);
    expect((await post().send(body)).status).toBeGreaterThanOrEqual(400);
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 200 }));
    await saveAiCredential(fx.learner.id, { provider: "GEMINI", apiKey: "test-gemini-interview-key" }, { purpose: "INTERVIEW" });
    const [a, b] = await Promise.all([post().send(body).expect(200), post().send(body).expect(200)]);
    const { id } = a.body.data;
    expect(b.body.data.id).toBe(id);
    expect(a.body.data.durationSeconds).toBe(1500);
    const other = await createSession(fx.mentor.id);
    await request(app).get(url + "/" + id).auth(other.sessionToken, { type: "bearer" }).expect(404);
    await post("/" + id + "/submit").expect(409);
    await post("/" + id + "/cancel").expect(200);
    await post("/" + id + "/submit").expect(409);
    expect((await post().send(body)).body.data.status).toBe("ABANDONED");
  } finally {
    vi.unstubAllGlobals();
    await fx.cleanup();
  }
}, 20000);
