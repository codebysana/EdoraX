import { randomUUID } from "node:crypto";
import request from "supertest";
import { expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { seedInterviewTracks } from "../../prisma/interview-tracks.js";
import { prisma } from "../../src/db/prisma.js";
import { saveAiCredential } from "../../src/services/ai/credentials.js";
import { expireDisconnectedAttempts, flushVoice, stopVoice } from "../../src/services/ai/interview/relay.js";
import { createCourseFixture } from "../helpers/fixtures.js";

class FakeSocket {
  static instances: FakeSocket[] = [];
  readyState = 1;
  send = vi.fn();
  close = vi.fn();
  onopen?: () => void;
  onmessage?: (event: { data: string }) => void;
  constructor(readonly url: string) { FakeSocket.instances.push(this); }
  emit(event: unknown) { this.onmessage?.({ data: JSON.stringify(event) }); }
}

it("uses only the owner key, saves provider turns, resumes one socket and closes on submit and inactivity", async () => {
  const fx = await createCourseFixture();
  const key = "test-only-secret-gemini-interview";
  const fetchMock = vi.fn(async (_url: string, _options: RequestInit) => Response.json({ name: "test-ephemeral" }));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("WebSocket", FakeSocket);
  const ids: string[] = [];
  try {
    await seedInterviewTracks(prisma);
    await saveAiCredential(fx.learner.id, { provider: "GEMINI", apiKey: key }, { purpose: "INTERVIEW" });
    const track = await prisma.interviewTrack.findUniqueOrThrow({ where: { slug: "backend" } });
    const api = request(createApp());
    const path = "/api/v1/interviews/attempts";
    const post = (suffix: string) => api.post(path + suffix).auth(fx.learnerToken, { type: "bearer" });
    async function start() {
      const { body } = await post("").send({ trackId: track.id, requestId: randomUUID() }).expect(200);
      ids.push(body.data.id);
      return body.data.id as string;
    }
    const id = await start();
    const packet = (attemptId: string, connection = randomUUID(), sequence = 0) =>
      post("/" + attemptId + "/audio").send({ connection, sequence, pcm: "AAAAAA==" });
    const opened = await packet(id).expect(200);
    expect(JSON.stringify(opened.body)).not.toMatch(/test-ephemeral|test-only-secret/);
    const [, options] = fetchMock.mock.calls.at(-1)!;
    expect(new Headers(options.headers).get("x-goog-api-key")).toBe(key);
    expect(options.body).toContain(track.questionGuidance);
    const socket = FakeSocket.instances[0];
    expect(socket.url).not.toContain(key);
    socket.onopen?.();
    socket.emit({ setupComplete: {} });
    socket.emit({ serverContent: { outputTranscription: { text: "How do indexes work?" }, turnComplete: true } });
    const connection = randomUUID();
    await packet(id, connection).expect(200);
    expect(FakeSocket.instances).toHaveLength(1);
    expect(socket.send.mock.calls.at(-1)?.[0]).toContain("audio/pcm");
    socket.emit({ serverContent: { inputTranscription: { text: "[noise]" } } });
    socket.emit({ serverContent: { inputTranscription: { text: "They speed up lookups." } } });
    await flushVoice(fx.learner.id, id);
    socket.emit({ sessionResumptionUpdate: { resumable: true, newHandle: "private-resume" } });
    socket.emit({ goAway: {} });
    await vi.waitFor(() => expect(FakeSocket.instances).toHaveLength(2));
    expect(fetchMock.mock.calls.at(-1)?.[1].body).toContain("private-resume");
    const resumed = FakeSocket.instances[1];
    resumed.onopen?.();
    resumed.emit({ setupComplete: {} });
    expect(resumed.send).toHaveBeenCalledOnce();
    const result = await post("/" + id + "/submit").expect(200);
    expect(result.body.data.status).toBe("FINISHED");
    expect(result.body.data.transcript.map((t: { content: string }) => t.content))
      .toEqual(["How do indexes work?", "They speed up lookups."]);
    expect(socket.close).toHaveBeenCalledOnce();
    expect(resumed.close).toHaveBeenCalledOnce();

    const idle = await start();
    const browser = randomUUID();
    await packet(idle, browser).expect(200);
    const second = FakeSocket.instances[2];
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    second.emit({ serverContent: { outputTranscription: { text: "Explain a retry." }, turnComplete: true } });
    for (let n = 1; n <= 30; n++) {
      clock.mockReturnValue(now + n * 1990);
      await packet(idle, browser, n).expect(200);
    }
    clock.mockReturnValue(now + 60001);
    await vi.waitFor(() => expect(second.close).toHaveBeenCalledOnce(), { timeout: 2000 });
    clock.mockRestore();
    await vi.waitFor(async () => {
      const row = await prisma.aiInterviewSession.findUniqueOrThrow({ where: { id: idle } });
      expect(row.status).toBe("ABANDONED");
      expect(row.endReason).toBe("User inactive for 60 seconds");
      expect(row.cancelledAt).toBeTruthy();
      expect(row.feedback).toBeNull();
    });

    const expired = await start();
    await prisma.aiInterviewSession.update({ where: { id: expired }, data: {
      createdAt: new Date(Date.now() - 1600000), turnCount: 1,
      transcript: [{ role: "candidate", content: "Keep this answer", at: new Date().toISOString() }],
    } });
    const terminal = await packet(expired).expect(200);
    expect(terminal.body.data.attempt.reason).toBe("Time expired");
    expect(terminal.body.data.attempt.transcript[0].content).toBe("Keep this answer");
    expect(FakeSocket.instances).toHaveLength(3);
    const orphaned = await start();
    await prisma.aiInterviewSession.update({ where: { id: orphaned }, data: { voiceUntil: new Date(0) } });
    await expireDisconnectedAttempts();
    expect((await packet(orphaned).expect(200)).body.data.attempt.reason).toBe("Connection lost");

    const rejected = await start();
    fetchMock.mockResolvedValueOnce(new Response("denied", { status: 403 }));
    const failed = await packet(rejected).expect(502);
    expect(JSON.stringify(failed.body)).not.toContain(key);
    expect((await prisma.aiInterviewSession.findUniqueOrThrow({ where: { id: rejected } })).status).toBe("ABANDONED");
  } finally {
    ids.forEach(stopVoice);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    await fx.cleanup();
  }
}, 30000);
