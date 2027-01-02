import type { Audiobook, AuthSession, BoardCategory, ChapterDownload, CourseOverview, Dashboard, Game, Gamification, Highlight, Leaderboard, SessionUser, VoiceSession } from "./api-types";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const OFFLINE = "OFFLINE";

type Options = {
  baseUrl: string;
  /** The saved session token, or null when signed out. */
  token: () => string | null;
  /** The server no longer accepts the token it was sent. */
  onSignedOut: (token: string) => void;
  fetch?: typeof fetch;
  timeoutMs?: number;
};

type Envelope = { success?: boolean; data?: unknown; message?: string; code?: string };

/** The server's one-time code route is newer than the app may be talking to. */
export const isMissingRoute = (error: unknown) => error instanceof ApiError && error.status === 404;

export function createApi({ baseUrl, token, onSignedOut, fetch: send = fetch, timeoutMs = 20_000 }: Options) {
  async function call<T>(method: "GET" | "POST" | "PATCH", path: string, body?: unknown): Promise<T> {
    const sentToken = token();
    const headers: Record<string, string> = { Accept: "application/json" };
    if (sentToken) headers.Authorization = `Bearer ${sentToken}`;
    if (body !== undefined) headers["Content-Type"] = "application/json";

    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), timeoutMs);
    let response: Response;
    let answer: Envelope;
    try {
      response = await send(`${baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: abort.signal,
      });
      answer = await response.json().catch(() => ({}));
    } catch {
      throw new ApiError("You seem to be offline. Check your connection and try again.", 0, OFFLINE);
    } finally {
      clearTimeout(timer);
    }

    if (response.ok && answer.success) return answer.data as T;
    if (response.status === 401 && sentToken) onSignedOut(sentToken);
    throw new ApiError(
      answer.message ?? "Edorax could not answer just now. Try again in a minute.",
      response.status,
      answer.code ?? "UNKNOWN",
    );
  }

  return {
    signIn: (input: { email: string; password: string; code?: string }) => call<AuthSession>("POST", "/auth/login", input),
    /** Which sign-in buttons work. An older server does not know `googleApp`. */
    providers: () => call<{ googleApp?: boolean }>("GET", "/auth/providers"),
    /** Trades the code that Google sign-in brought back for a session. */
    exchangeCode: (input: { code: string; verifier: string }) => call<AuthSession>("POST", "/auth/app/exchange", input),
    signOut: () => call<unknown>("POST", "/auth/logout", {}),
    me: () => call<{ user: SessionUser }>("GET", "/auth/me"),
    resetPassword: (email: string) => call<unknown>("POST", "/auth/password-reset", { email }),
    dashboard: () => call<Dashboard>("GET", "/learner/dashboard"),
    course: (slug: string) => call<CourseOverview>("GET", `/courses/${encodeURIComponent(slug)}/overview`),
    /** A lesson to keep on the phone. Asking for it does not start the lesson or mark anything as seen. */
    chapterDownload: (course: string, chapter: string) => call<ChapterDownload>("GET", `/courses/${encodeURIComponent(course)}/chapters/${encodeURIComponent(chapter)}/download`),
    audiobooks: () => call<{ audiobooks: Audiobook[] }>("GET", "/audiobooks"),
    audiobook: (slug: string) => call<Audiobook>("GET", `/audiobooks/${encodeURIComponent(slug)}`),
    games: () => call<{ games: Game[] }>("GET", "/games"),
    voiceSessions: () => call<{ sessions: VoiceSession[] }>("GET", "/voice/sessions?limit=20"),
    leaderboard: (category: BoardCategory) => call<Leaderboard>("GET", `/learner/leaderboards?category=${category}&scope=global`),
    gamification: () => call<Gamification>("GET", "/learner/gamification"),
    setGamification: (change: { hidden?: boolean; leaderboardOptIn?: boolean }) => call<Gamification>("PATCH", "/learner/gamification", change),
    highlights: () => call<Highlight[]>("GET", "/learner/highlights"),
    /** A one-time code that signs the lesson page in to this same session. */
    webHandoff: () => call<{ code: string }>("POST", "/auth/web-handoff", {}),
  };
}

export type Api = ReturnType<typeof createApi>;
