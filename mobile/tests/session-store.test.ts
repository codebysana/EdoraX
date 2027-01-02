import { describe, expect, it, vi } from "vitest";
import { createSessionStore } from "../src/lib/session-store";

const NOW = Date.parse("2026-12-28T10:00:00Z");
const user = { id: "u1", email: "a@b.test", name: "Aya" };
const loginAnswer = { user: { ...user, role: "MENTEE", image: null }, session: { token: "tok-1", expiresAt: "2027-01-27T10:00:00Z" } };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

function phone(saved?: string) {
  const box = new Map<string, string>(saved ? [["edorax.session", saved]] : []);
  const secrets = {
    get: vi.fn(async (key: string) => box.get(key) ?? null),
    set: vi.fn(async (key: string, value: string) => void box.set(key, value)),
    remove: vi.fn(async (key: string) => void box.delete(key)),
  };
  const send = vi.fn(async (_url: string, _init?: RequestInit): Promise<Response> => reply(200, { success: true, data: loginAnswer }));
  const store = createSessionStore({ baseUrl: "https://x.test", secrets, fetch: send as unknown as typeof fetch, now: () => NOW });
  return { box, secrets, send, store };
}
const savedSession = (expiresAt = "2027-01-01T00:00:00Z") => JSON.stringify({ token: "tok-0", expiresAt, user });

describe("staying signed in", () => {
  it("starts signed out on a new phone", async () => {
    const { store } = phone();
    expect(store.get()).toEqual({ status: "loading" });
    await store.restore();
    expect(store.get()).toEqual({ status: "signed-out" });
  });

  it("opens with the saved session without asking the server, so it works offline", async () => {
    const { store, send } = phone(savedSession());
    await store.restore();
    expect(store.get()).toEqual({ status: "signed-in", user });
    expect(send).not.toHaveBeenCalled();
  });

  it("drops a session that ran out or cannot be read", async () => {
    for (const raw of [savedSession("2026-12-01T00:00:00Z"), "{broken", "{}"]) {
      const { store, box } = phone(raw);
      await store.restore();
      expect(store.get()).toEqual({ status: "signed-out", reason: "expired" });
      expect(box.size).toBe(0);
    }
  });

  it("signs out instead of hanging when the phone's safe storage fails", async () => {
    const { store, secrets } = phone();
    secrets.get.mockRejectedValue(new Error("keystore"));
    await store.restore();
    expect(store.get()).toEqual({ status: "signed-out" });
  });
});

describe("signing in and out", () => {
  it("saves the session, never the password, and tells the screens", async () => {
    const { store, box } = phone();
    const heard = vi.fn();
    store.subscribe(heard);
    await store.signIn({ email: user.email, password: "hunter2-secret" });
    expect(store.get()).toEqual({ status: "signed-in", user });
    expect(heard).toHaveBeenCalled();
    expect(box.get("edorax.session")).toContain("tok-1");
    expect(box.get("edorax.session")).not.toContain("hunter2");
  });

  it("signs in with the code that Google sign-in brought back", async () => {
    const { store, send, box } = phone();
    await store.signInWithCode({ code: "c", verifier: "v" });
    expect(send).toHaveBeenCalledWith("https://x.test/auth/app/exchange", expect.objectContaining({ body: JSON.stringify({ code: "c", verifier: "v" }) }));
    expect(store.get()).toEqual({ status: "signed-in", user });
    expect(box.get("edorax.session")).toContain("tok-1");
  });

  it("stays signed out after a refusal", async () => {
    const { store, send } = phone();
    await store.restore();
    send.mockResolvedValue(reply(401, { success: false, code: "INVALID_CREDENTIALS", message: "no" }));
    await expect(store.signIn({ email: "a", password: "b" })).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
    expect(store.get()).toEqual({ status: "signed-out" });
  });

  it("clears the phone even when the server cannot be reached", async () => {
    const { store, send, box } = phone(savedSession());
    await store.restore();
    send.mockRejectedValue(new TypeError("offline"));
    await store.signOut();
    expect(store.get()).toEqual({ status: "signed-out", reason: "left" });
    expect(box.size).toBe(0);
  });

  it("notices when the session was ended elsewhere", async () => {
    const { store, send } = phone(savedSession());
    await store.restore();
    send.mockResolvedValue(reply(401, { success: false, code: "AUTH_REQUIRED", message: "Not signed in" }));
    await expect(store.api.dashboard()).rejects.toBeDefined();
    expect(store.get()).toEqual({ status: "signed-out", reason: "expired" });
  });

  it("ignores a late refusal that belongs to an older session", async () => {
    const { store, send } = phone(savedSession());
    await store.restore();
    let answerOld!: (value: Response) => void;
    send.mockImplementationOnce(() => new Promise<Response>((resolve) => (answerOld = resolve)));
    const old = store.api.dashboard().catch(() => undefined);
    await store.signIn({ email: user.email, password: "x" });
    answerOld(reply(401, { success: false, code: "AUTH_REQUIRED" }));
    await old;
    expect(store.get()).toMatchObject({ status: "signed-in" });
  });
});
