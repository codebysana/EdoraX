import type { SyllabusModule } from "./api-types";
import type { AudiobookMark } from "./audiobooks";

// Listen-along audio: which recording belongs to a chapter, and where to pick it up again.
// The rules match the website (frontend/src/lib/narration.ts and audiobooks.ts).

/** `bytes` is the size of the recording, when the list says it. `file` is its name on the phone, when its address does not end in one. */
export type Track = { chapter: string; title: string; module: string; minutes: number; src: string; bytes?: number; file?: string };
/** Position and length in seconds, and whether it was heard to the end. */
export type TrackState = { p: number; d: number; done?: boolean };
/** Saved per course on this phone: the chapter heard last, when, and every chapter's position. */
export type ListenState = { chapter: string; at: number; tracks: Record<string, TrackState> };

const AUDIO_FILE = /^[\w.-]+\.mp3$/;
const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

function readEntry(entries: unknown, chapter: string): { file: string; minutes: number; bytes?: number } | null {
  const all = record(entries);
  const entry = all && Object.hasOwn(all, chapter) ? record(all[chapter]) : null;
  if (!entry) return null;
  const { file, minutes, bytes } = entry;
  if (typeof file !== "string" || !AUDIO_FILE.test(file) || typeof minutes !== "number" || !(minutes > 0)) return null;
  return { file, minutes, ...(typeof bytes === "number" && bytes > 0 ? { bytes } : {}) };
}

/** A course's recordings in reading order. Chapters that are locked or have no recording are left out. */
export function tracksFor(input: {
  manifest: unknown;
  baseUrl: string;
  course: string;
  modules: readonly SyllabusModule[];
  /** A course can have several versions; a version's own recording wins over the shared one. */
  variant?: string | null;
}): Track[] {
  const manifest = record(input.manifest);
  if (!manifest) return [];
  const own = input.variant ? record(manifest.variants)?.[input.variant] : null;
  return input.modules.flatMap((module) =>
    module.chapters.flatMap((chapter) => {
      if (chapter.locked) return [];
      const entry = readEntry(own, chapter.slug) ?? readEntry(manifest.chapters, chapter.slug);
      if (!entry) return [];
      return [{ chapter: chapter.slug, title: chapter.title, module: module.title, minutes: entry.minutes, src: `${input.baseUrl}/${input.course}/${entry.file}`, ...(entry.bytes ? { bytes: entry.bytes } : {}) }];
    }),
  );
}

/** Where a saved position is worth resuming: not the first seconds, not the last ones. */
export function resumeAt(state: TrackState | undefined): number {
  if (!state || state.done || !Number.isFinite(state.p) || state.p <= 3) return 0;
  return state.d > 0 && state.p >= state.d - 3 ? 0 : state.p;
}

/** The chapter to start from: the one heard last, or the next unheard one after it, or the first. */
export function resumeTarget(tracks: readonly Track[], state: ListenState | null): { index: number; at: number } {
  if (!state) return { index: 0, at: 0 };
  const last = tracks.findIndex((track) => track.chapter === state.chapter);
  if (last >= 0 && !state.tracks[state.chapter]?.done) return { index: last, at: resumeAt(state.tracks[state.chapter]) };
  const order = last >= 0 ? [...tracks.slice(last + 1), ...tracks.slice(0, last)] : tracks;
  const next = order.find((track) => !state.tracks[track.chapter]?.done);
  return next ? { index: tracks.indexOf(next), at: resumeAt(state.tracks[next.chapter]) } : { index: 0, at: 0 };
}

/** Saves a position. A chapter counts as heard in its last 3 seconds, and stays heard if replayed. */
export function savePosition(state: ListenState | null, chapter: string, position: number, duration: number, now: number): ListenState {
  const before = state?.tracks[chapter];
  const p = Math.max(0, Math.floor(position));
  const d = duration > 0 ? Math.floor(duration) : (before?.d ?? 0);
  const done = before?.done || (d > 0 && position >= d - 3);
  return { chapter, at: now, tracks: { ...state?.tracks, [chapter]: { p, d, ...(done ? { done: true } : {}) } } };
}

/** Anything unreadable on the phone counts as "nothing saved". */
export function readListenState(raw: string | null): ListenState | null {
  if (!raw) return null;
  try {
    const value = record(JSON.parse(raw));
    const tracks = record(value?.tracks);
    if (!value || !tracks || typeof value.chapter !== "string" || typeof value.at !== "number") return null;
    const clean: Record<string, TrackState> = {};
    for (const [chapter, item] of Object.entries(tracks)) {
      const track = record(item);
      if (typeof track?.p !== "number" || typeof track.d !== "number") continue;
      clean[chapter] = { p: track.p, d: track.d, ...(track.done === true ? { done: true } : {}) };
    }
    return { chapter: value.chapter, at: value.at, tracks: clean };
  } catch {
    return null;
  }
}

/** What a learner heard last, in any course or audiobook: enough to offer it again before anything has loaded. */
export type LastHeard = { course: string; audiobook?: AudiobookMark; courseTitle: string; coverUrl: string | null; title: string; position: number; duration: number };

/** After a chapter's end that is the next chapter. After the last one there is nothing to carry on with. */
export function lastHeard(book: { course: string; title: string; coverUrl?: string | null; audiobook?: AudiobookMark; tracks: readonly Track[] }, index: number, position: number, duration: number): LastHeard | null {
  const over = duration > 0 && position >= duration - 3;
  const track = book.tracks[over ? index + 1 : index];
  if (!track) return null;
  return { course: book.course, ...(book.audiobook ? { audiobook: book.audiobook } : {}), courseTitle: book.title, coverUrl: book.coverUrl ?? null, title: track.title, position: over ? 0 : Math.max(0, Math.floor(position)), duration: over || duration <= 0 ? track.minutes * 60 : Math.floor(duration) };
}

export function readLastHeard(raw: string | null): LastHeard | null {
  if (!raw) return null;
  try {
    const value = record(JSON.parse(raw));
    if (!value || typeof value.course !== "string" || typeof value.courseTitle !== "string" || typeof value.title !== "string") return null;
    if (typeof value.position !== "number" || typeof value.duration !== "number") return null;
    const mark = record(value.audiobook);
    if (mark && (typeof mark.slug !== "string" || typeof mark.author !== "string" || typeof mark.label !== "string")) return null;
    return { course: value.course, ...(mark ? { audiobook: mark as AudiobookMark } : {}), courseTitle: value.courseTitle, coverUrl: typeof value.coverUrl === "string" ? value.coverUrl : null, title: value.title, position: value.position, duration: value.duration };
  } catch {
    return null;
  }
}

/** Minutes of listening before the sleep timer pauses, or the end of the chapter. */
export const SLEEPS = [15, 30, 45, "chapter"] as const;
export type Sleep = (typeof SLEEPS)[number];
/** Whole minutes until the timer runs out. The last one counts until the end. */
export const minutesLeft = (until: number, now: number) => Math.max(1, Math.ceil((until - now) / 60_000));

export const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2] as const;
export const SKIP_BACK = 15;
export const SKIP_FORWARD = 30;

/** "1:05" or "1:02:09". */
export function clock(seconds: number): string {
  const whole = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = String(whole % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export function listenLength(minutes: number): string {
  const total = Math.max(1, Math.round(minutes));
  if (total < 60) return `${total} min`;
  return total % 60 === 0 ? `${total / 60} h` : `${Math.floor(total / 60)} h ${total % 60} min`;
}
