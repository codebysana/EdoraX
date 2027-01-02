import { createApi, type Api } from "./api";
import type { AuthSession, SessionUser } from "./api-types";

// Who is signed in, kept outside React so it can be tested and so every request reads the current token.

/** "left": the learner chose to sign out. "expired": the session ended by itself. Neither: nobody was signed in. */
export type SignedOutReason = "left" | "expired";
export type SessionStatus = { status: "loading" } | { status: "signed-out"; reason?: SignedOutReason } | { status: "signed-in"; user: SessionUser };

type Secrets = { get(key: string): Promise<string | null>; set(key: string, value: string): Promise<void>; remove(key: string): Promise<void> };
type Saved = { token: string; expiresAt: string; user: SessionUser };

const KEY = "edorax.session";

function readSaved(raw: string | null, now: number): Saved | null {
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw) as Saved;
    return typeof saved.token === "string" && typeof saved.user?.id === "string" && Date.parse(saved.expiresAt) > now ? saved : null;
  } catch {
    return null;
  }
}

export function createSessionStore(options: { baseUrl: string; secrets: Secrets; fetch?: typeof fetch; now?: () => number }) {
  const { secrets, now = Date.now } = options;
  let token: string | null = null;
  let current: SessionStatus = { status: "loading" };
  const listeners = new Set<() => void>();
  const change = (next: SessionStatus) => {
    current = next;
    listeners.forEach((listener) => listener());
  };

  const forget = async (reason: SignedOutReason) => {
    token = null;
    change({ status: "signed-out", reason });
    await secrets.remove(KEY).catch(() => undefined);
  };

  const api: Api = createApi({
    baseUrl: options.baseUrl,
    token: () => token,
    fetch: options.fetch,
    // A slow answer to an old session must not sign out the one that replaced it.
    onSignedOut: (used) => {
      if (used === token) void forget("expired");
    },
  });

  const enter = async (answer: AuthSession) => {
    const user = { id: answer.user.id, email: answer.user.email, name: answer.user.name };
    token = answer.session.token;
    // If the phone refuses to save, the learner still gets in and signs in again next time.
    await secrets.set(KEY, JSON.stringify({ token, expiresAt: answer.session.expiresAt, user })).catch(() => undefined);
    change({ status: "signed-in", user });
  };

  return {
    api,
    get: () => current,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** Opens the app with the saved session. It works offline: the first request checks the session. */
    async restore() {
      const raw = await secrets.get(KEY).catch(() => null);
      const saved = readSaved(raw, now());
      if (!saved) return raw ? forget("expired") : change({ status: "signed-out" });
      token = saved.token;
      change({ status: "signed-in", user: saved.user });
    },
    /** Throws the server's error; the sign-in screen decides what it means. */
    async signIn(input: { email: string; password: string; code?: string }) {
      await enter(await api.signIn(input));
    },
    /** The end of a Google sign-in. Throws like `signIn`. */
    async signInWithCode(input: { code: string; verifier: string }) {
      await enter(await api.exchangeCode(input));
    },
    /** Always signs this phone out, even offline. */
    async signOut() {
      if (token) await api.signOut().catch(() => undefined);
      await forget("left");
    },
  };
}

export type SessionStore = ReturnType<typeof createSessionStore>;
