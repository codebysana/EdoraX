import { expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/db/prisma.js";
import { loadInterviewKey, saveAiCredential } from "../../src/services/ai/credentials.js";
import { createCourseFixture } from "../helpers/fixtures.js";

it("isolates Gemini voice and general keys, validates replacements and never returns secrets", async () => {
  const fx = await createCourseFixture();
  const key = "gemini-test-only-credential-1234";
  const path = "/api/v1/interviews/credential";
  const api = request(createApp());
  const auth = (req: request.Test) => req.auth(fx.learnerToken, { type: "bearer" });
  const provider = vi.fn(async () => new Response(JSON.stringify({ data: { limit_remaining: null, is_free_tier: false } }), { status: 200 }));
  vi.stubGlobal("fetch", provider);
  try {
    await saveAiCredential(fx.learner.id, { provider: "OPENROUTER", apiKey: "sk-or-v1-another-test-only-credential" });
    await expect(loadInterviewKey(fx.learner.id)).rejects.toThrow();
    await api.get(path).expect(401);
    const saved = await auth(api.put(path)).send({ apiKey: key }).expect(200);
    expect(saved.body.data.lastFour).toBe("1234");
    expect(JSON.stringify(saved.body)).not.toContain(key);
    expect(await loadInterviewKey(fx.learner.id)).toBe(key);
    await expect(loadInterviewKey(fx.mentor.id)).rejects.toThrow();
    const rows = await prisma.aiCredential.findMany({ where: { userId: fx.learner.id } });
    expect(rows.length).toBe(2);
    expect(JSON.stringify(rows)).not.toContain(key);
    provider.mockResolvedValueOnce(new Response("{}", { status: 403 }));
    const invalid = await auth(api.put(path)).send({ apiKey: key + "invalid" });
    expect(invalid.status).toBeGreaterThanOrEqual(400);
    expect(await loadInterviewKey(fx.learner.id)).toBe(key);
    await auth(api.put(path)).send({ apiKey: key + "new" }).expect(200);
    await auth(api.post(path + "/test")).expect(200);
    expect(await loadInterviewKey(fx.learner.id)).toBe(key + "new");
    await auth(api.delete(path)).expect(200);
    await expect(loadInterviewKey(fx.learner.id)).rejects.toThrow();
    expect((await auth(api.get("/api/v1/learner/ai-credential"))).body.data.provider).toBe("OPENROUTER");
  } finally {
    vi.unstubAllGlobals();
    await fx.cleanup();
  }
}, 20000);
