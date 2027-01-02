import { ApiError } from "./api";
import type { Audiobook, CourseOverview } from "./api-types";
import { audiobookId, markOf, type AudiobookMark } from "./audiobooks";
import type { Track } from "./listening";

// Courses and audiobooks kept on this phone: what to fetch, what is already here, and what a learner sees meanwhile.
// The phone's files come in as `Disk` and the server as `lessonText`, so all of it is tested without a phone.
//
//   courses/<learner>/<course>/course.json    the saved course page or book, and what belongs to the download
//                             /audio/<file>   a recording; it only gets this name once it is complete
//                             /text-<n>/<chapter>.md
//
// An audiobook has a folder of its own, `audiobookId(slug)`, and no text.

export type Disk = {
  read(path: string): Promise<string | null>;
  write(path: string, text: string): Promise<void>;
  /** The names in a folder, with their size in bytes. Nothing there is an empty answer. */
  list(folder: string): Promise<Record<string, number>>;
  /** A file or a whole folder. Not being there is fine. */
  remove(path: string): Promise<void>;
  /** Saves an address as a file. The file appears under its name only when all of it has arrived. */
  fetch(url: string, path: string, options: { signal: AbortSignal; onBytes: (bytes: number) => void }): Promise<void>;
  /** The address the phone's player opens. */
  uri(path: string): string;
  /** Free room on the phone in bytes, or null when it does not say. */
  free(): number | null;
};

type Parts = { tracks: Track[]; chapters: string[]; bytes: number };
export type Plan = Parts & ({ overview: CourseOverview; audiobook?: undefined } | { audiobook: Audiobook; overview?: undefined });

type Saved = Plan & {
  version: 1;
  /** Counts up with each update, so new lesson text never mixes with old. */
  round: number;
  savedAt: number | null;
  /** Lessons whose text the server did not hand out yet. */
  without: number;
  /** Not done, and nobody stopped it: it carries on by itself when it can. */
  going?: boolean;
};

export type DownloadStatus = "waiting" | "downloading" | "stopped" | "failed" | "saved";
export type Download = {
  /** A course's name, or `audiobookId(slug)`. */
  course: string;
  title: string;
  /** Set when this is an audiobook. */
  audiobook?: AudiobookMark;
  coverUrl: string | null;
  status: DownloadStatus;
  bytes: number;
  total: number;
  chapters: number;
  recordings: number;
  /** Lessons that are missing from a finished download, because the server holds them back for now. */
  without: number;
  /** Set when the status is "failed". */
  problem: string | null;
};
export type DownloadsState = { ready: boolean; courses: Record<string, Download> };

const ROOT = "courses";
const AUDIO_AT_ONCE = 3;
/** Seconds to wait before asking again. After the last one the download stops and says so. */
const WAITS = [1, 4, 15];
/** A lesson's text is not measured beforehand. This is what they are on average. */
export const TEXT_BYTES = 15_000;
/** Room to leave free on the phone. */
const SPARE = 100_000_000;
const SHOW_EVERY = 250;

const CUT_OFF = "The connection was cut off. What has arrived is kept, so you can carry on from here.";

/** Names come from the server and become folder names, so anything unusual is refused. */
function safe(name: string): string {
  if (!/^(audiobook~)?[\w-][\w.-]*$/.test(name)) throw new Error("This cannot be saved on the phone.");
  return name;
}
const fileOf = ({ src, file }: Track) => safe(file ?? src.slice(src.lastIndexOf("/") + 1));
const idOf = (plan: Plan) => (plan.overview ? plan.overview.course.slug : audiobookId(plan.audiobook.slug));

export function planFor(overview: CourseOverview, tracks: Track[]): Plan | null {
  if (overview.access !== "active" || !overview.syllabus) return null;
  const chapters = overview.syllabus.modules.flatMap((module) => module.chapters.filter((chapter) => !chapter.locked).map((chapter) => chapter.slug));
  if (chapters.length === 0) return null;
  return { overview, tracks, chapters, bytes: tracks.reduce((sum, track) => sum + (track.bytes ?? 0), 0) + chapters.length * TEXT_BYTES };
}

export function planForAudiobook(audiobook: Audiobook, tracks: Track[]): Plan | null {
  if (tracks.length === 0) return null;
  return { audiobook, tracks, chapters: [], bytes: tracks.reduce((sum, track) => sum + (track.bytes ?? 0), 0) };
}

/** Lessons and recordings that opened, or changed, since the download. */
export function newSince(saved: Pick<Plan, "tracks" | "chapters">, now: Pick<Plan, "tracks" | "chapters">): number {
  const chapters = new Set(saved.chapters);
  const sources = new Set(saved.tracks.map((track) => track.src));
  const fresh = new Set(now.chapters.filter((chapter) => !chapters.has(chapter)));
  for (const track of now.tracks) if (!sources.has(track.src)) fresh.add(track.chapter);
  return fresh.size;
}

/** "598 MB", in the units phones use. */
export function size(bytes: number): string {
  if (bytes >= 1_000_000_000) return `${(bytes / 1_000_000_000).toFixed(1)} GB`;
  return `${Math.max(1, Math.round(bytes / 1_000_000))} MB`;
}

function readSaved(raw: string | null): Saved | null {
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw) as Saved;
    return saved.version === 1 && (saved.overview?.syllabus || saved.audiobook?.slug) && Array.isArray(saved.tracks) && Array.isArray(saved.chapters) ? saved : null;
  } catch {
    return null;
  }
}

/** The phone reports a refused address only as a sentence, such as "response has status: 404". */
export function statusIn(sentence: string): number | null {
  const found = /(?:status|HTTP)\D{0,3}(\d{3})\b/.exec(sentence);
  return found ? Number(found[1]) : null;
}

/** Ends a download with words for the learner. */
class Halt extends Error {}
class Stopped extends Error {}

function stopIfAsked(signal: AbortSignal) {
  if (signal.aborted) throw new Stopped();
}

/** Stops waiting for `work` as soon as the learner asks to stop. */
function orStop<T>(signal: AbortSignal, work: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const stop = () => reject(new Stopped());
    if (signal.aborted) stop();
    signal.addEventListener("abort", stop);
    work.then(resolve, reject).finally(() => signal.removeEventListener("abort", stop));
  });
}

/**
 * The server's answer, or the phone's copy when the server cannot be reached. With a copy at hand, a weak
 * connection gets a few seconds and no more.
 */
export async function orSaved<T>(ask: Promise<T>, saved: () => T | null, patience = 6): Promise<{ data: T; offline: boolean }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<"late">((done) => (timer = setTimeout(() => done("late"), patience * 1000)));
  const answer = ask.then(
    (data) => ({ data, offline: false }),
    (error: unknown) => {
      const copy = error instanceof ApiError && error.status > 0 && error.status < 500 ? null : saved();
      if (copy === null) throw error;
      return { data: copy, offline: true };
    },
  );
  try {
    const first = await Promise.race([answer, late]);
    if (first !== "late") return first;
    const copy = saved();
    if (copy === null) return await answer;
    answer.catch(() => undefined);
    return { data: copy, offline: true };
  } finally {
    clearTimeout(timer);
  }
}

export function createDownloads(options: {
  disk: Disk;
  /** A lesson's text, or null while the server holds it back: it is locked, or the course waits for a score. */
  lessonText: (course: string, chapter: string) => Promise<string | null>;
  wait?: (seconds: number) => Promise<void>;
  now?: () => number;
}) {
  const { disk, lessonText, now = Date.now, wait = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000)) } = options;
  let state: DownloadsState = { ready: false, courses: {} };
  let learner: string | null = null;
  const saved = new Map<string, Saved>();
  /** Complete recordings by their web address. */
  const recordings = new Map<string, string>();
  let queue: string[] = [];
  let active: { course: string; abort: AbortController; done: Promise<void> } | null = null;
  // Opening, clearing and deleting touch the same folders, so they take turns.
  let turn: Promise<unknown> = Promise.resolve();
  let writing: Promise<unknown> = Promise.resolve();
  const listeners = new Set<() => void>();

  const set = (next: DownloadsState) => {
    state = next;
    listeners.forEach((listener) => listener());
  };
  const show = (course: string, change: Partial<Download>) => {
    const before = state.courses[course];
    if (before) set({ ...state, courses: { ...state.courses, [course]: { ...before, ...change } } });
  };
  const inTurn = <T>(work: () => Promise<T>): Promise<T> => {
    const mine = turn.then(work);
    turn = mine.catch(() => undefined);
    return mine;
  };
  const folder = (course: string) => `${ROOT}/${safe(learner ?? "")}/${safe(course)}`;
  const keep = (course: string, record: Saved) => {
    saved.set(course, record);
    const path = `${folder(course)}/course.json`;
    const mine = writing.then(() => disk.write(path, JSON.stringify(record)));
    writing = mine.catch(() => undefined);
    return mine;
  };

  function describe(course: string, record: Saved, status: DownloadStatus, bytes: number) {
    const about = record.overview ? { title: record.overview.course.title, coverUrl: record.overview.course.coverUrl } : { title: record.audiobook.title, coverUrl: null, audiobook: markOf(record.audiobook) };
    const entry: Download = { course, ...about, status, bytes, total: record.bytes, chapters: record.chapters.length, recordings: record.tracks.length, without: record.without, problem: null };
    set({ ...state, courses: { ...state.courses, [course]: entry } });
  }

  /** Remembers whether an unfinished download carries on by itself. */
  async function going(course: string, on: boolean) {
    const record = saved.get(course);
    if (record && (record.going ?? false) !== on) await keep(course, { ...record, going: on }).catch(() => undefined);
  }

  /** What has already arrived. Also fills in which recordings can play from the phone. */
  async function count(course: string, record: Saved) {
    const at = folder(course);
    const audio = await disk.list(`${at}/audio`);
    const text = await disk.list(`${at}/text-${record.round}`);
    let bytes = 0;
    for (const track of record.tracks) {
      const found = audio[fileOf(track)];
      if (found === undefined) continue;
      recordings.set(track.src, disk.uri(`${at}/audio/${fileOf(track)}`));
      bytes += found;
    }
    const texts = new Set(Object.keys(text));
    return { bytes: bytes + texts.size * TEXT_BYTES, texts };
  }

  /** Asks again after a short wait when the connection drops or the server is busy. */
  async function patiently<T>(signal: AbortSignal, ask: () => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      stopIfAsked(signal);
      try {
        return await ask();
      } catch (error) {
        stopIfAsked(signal);
        const status = error instanceof ApiError ? error.status : 0;
        const passing = status === 0 || status === 429 || status >= 500;
        if (!passing || attempt >= WAITS.length) throw error;
        await orStop(signal, wait(WAITS[attempt]!));
      }
    }
  }

  /** Something was taken out since the list was made. The rest is still worth having. */
  function unlessGone(error: unknown): null {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }

  async function run(course: string, signal: AbortSignal) {
    const record = saved.get(course);
    if (!record) return;
    const at = folder(course);
    const have = await count(course, record);
    let bytes = have.bytes;
    show(course, { status: "downloading", bytes, total: record.bytes, problem: null });

    const free = disk.free();
    const needed = Math.max(0, record.bytes - bytes);
    if (free !== null && free < needed + SPARE) throw new Halt(`Not enough room on this phone. The ${record.overview ? "course" : "book"} needs ${size(needed)} more, and ${size(free)} is free.`);

    const partial = new Map<string, number>();
    let shown = 0;
    const progress = () => {
      if (now() - shown < SHOW_EVERY || signal.aborted) return;
      shown = now();
      show(course, { bytes: Math.min(record.bytes, bytes + [...partial.values()].reduce((sum, part) => sum + part, 0)) });
    };

    const missing = record.tracks.filter((track) => !recordings.has(track.src));
    const worker = async () => {
      for (let track = missing.shift(); track; track = missing.shift()) {
        const { src } = track;
        const path = `${at}/audio/${fileOf(track)}`;
        const arrived = await patiently(signal, () => disk.fetch(src, path, { signal, onBytes: (got) => (partial.set(src, got), progress()) }).then(() => true)).catch(unlessGone);
        partial.delete(src);
        bytes += track.bytes ?? 0;
        if (arrived) recordings.set(src, disk.uri(path));
        progress();
      }
    };
    const workers = await Promise.allSettled(Array.from({ length: AUDIO_AT_ONCE }, () => worker().catch((error: unknown) => {
      // One lost cause ends the others too, instead of each finding out alone.
      missing.length = 0;
      throw error;
    })));
    const lost = workers.find((result) => result.status === "rejected");
    if (lost) throw lost.reason;

    let without = 0;
    // One at a time: every lesson is real work for the server.
    for (const chapter of record.chapters) {
      if (have.texts.has(`${safe(chapter)}.md`)) continue;
      const text = await patiently(signal, () => orStop(signal, lessonText(course, chapter))).catch(unlessGone);
      stopIfAsked(signal);
      if (text === null) without += 1;
      else await disk.write(`${at}/text-${record.round}/${chapter}.md`, text);
      bytes += TEXT_BYTES;
      progress();
    }
    stopIfAsked(signal);
    await tidy(course, record);
    await keep(course, { ...saved.get(course)!, savedAt: now(), without, going: false });
    show(course, { status: "saved", bytes: record.bytes, without, problem: null });
  }

  /** After an update, the old recordings and the old text go. */
  async function tidy(course: string, record: Saved) {
    const at = folder(course);
    const wanted = new Set(record.tracks.map(fileOf));
    for (const name of Object.keys(await disk.list(`${at}/audio`))) {
      if (wanted.has(name)) continue;
      const path = `${at}/audio/${name}`;
      for (const [src, uri] of recordings) if (uri === disk.uri(path)) recordings.delete(src);
      await disk.remove(path);
    }
    for (const name of Object.keys(await disk.list(at))) if (name.startsWith("text-") && name !== `text-${record.round}`) await disk.remove(`${at}/${name}`);
  }

  /** Only the connection was in the way, so trying again later makes sense. */
  const cutOff = (error: unknown) => !(error instanceof Halt) && problemWith(error) === CUT_OFF;

  function problemWith(error: unknown): string {
    if (error instanceof Halt) return error.message;
    const free = disk.free();
    if (free !== null && free < SPARE / 10) return "This phone ran out of room. Free some up, then carry on from here.";
    if (error instanceof ApiError && error.status === 403) return "This course is not open on your account any more.";
    if (error instanceof ApiError && error.status > 0) return error.message;
    return CUT_OFF;
  }

  function next() {
    if (active) return;
    const course = queue.shift();
    if (!course) return;
    const mine = { course, abort: new AbortController(), done: Promise.resolve() };
    active = mine;
    mine.done = work(course, mine.abort.signal);
  }

  async function work(course: string, signal: AbortSignal) {
    let end: Partial<Download> | null = null;
    try {
      await run(course, signal);
    } catch (error) {
      if (signal.aborted) end = { status: "stopped", problem: null };
      else {
        // A session that ran out is not the download's fault: it carries on after signing in again.
        const signedOut = error instanceof ApiError && error.status === 401;
        if (!cutOff(error) && !signedOut) await going(course, false);
        end = { status: "failed", problem: problemWith(error) };
      }
    }
    // Free first, so that "try again" works from the moment it shows.
    active = null;
    if (end) show(course, end);
    next();
  }

  async function halt(course?: string) {
    queue = course === undefined ? [] : queue.filter((waiting) => waiting !== course);
    if (!active || (course !== undefined && active.course !== course)) return;
    active.abort.abort();
    await active.done;
  }

  function enqueue(course: string) {
    if (active?.course === course || queue.includes(course)) return;
    show(course, { status: "waiting", problem: null });
    queue.push(course);
    next();
  }

  /** Carries on with everything that nobody stopped. */
  function wake() {
    if (!state.ready) return;
    for (const [course, { savedAt, going: on }] of saved) {
      const status = state.courses[course]?.status;
      if (on && savedAt === null && (status === "stopped" || status === "failed")) enqueue(course);
    }
  }

  const forget = (course: string) => {
    for (const track of saved.get(course)?.tracks ?? []) recordings.delete(track.src);
    saved.delete(course);
    const { [course]: _gone, ...courses } = state.courses;
    set({ ...state, courses });
  };

  const downloads = {
    get: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },

    /** Finds this learner's courses. Anything another learner left on the phone is deleted. */
    open: (userId: string) =>
      inTurn(async () => {
        if (learner === userId && state.ready) return;
        await halt();
        learner = userId;
        saved.clear();
        recordings.clear();
        set({ ready: false, courses: {} });
        for (const other of Object.keys(await disk.list(ROOT))) if (other !== userId) await disk.remove(`${ROOT}/${other}`);
        for (const course of Object.keys(await disk.list(`${ROOT}/${safe(userId)}`))) {
          const record = readSaved(await disk.read(`${folder(course)}/course.json`));
          if (!record) {
            await disk.remove(folder(course));
            continue;
          }
          saved.set(course, record);
          const { bytes } = await count(course, record);
          describe(course, record, record.savedAt === null ? "stopped" : "saved", record.savedAt === null ? bytes : record.bytes);
        }
        set({ ...state, ready: true });
        wake();
      }),

    /** The learner is back in the app, perhaps with a connection again. */
    wake,

    /** Nobody is signed in, but the learner did not choose that. The files stay for when they are back. */
    putAway: () =>
      inTurn(async () => {
        await halt();
        await writing;
        learner = null;
        saved.clear();
        recordings.clear();
        set({ ready: false, courses: {} });
      }),

    /** Signing out takes every saved course off the phone. */
    clear: () =>
      inTurn(async () => {
        set({ ready: false, courses: {} });
        saved.clear();
        recordings.clear();
        await halt();
        await writing;
        learner = null;
        await disk.remove(ROOT);
      }),

    /** Starts a download, or brings a finished one up to date. */
    start: (plan: Plan) =>
      inTurn(async () => {
        const course = idOf(plan);
        if (!learner || (plan.overview && plan.overview.access !== "active")) return;
        await halt(course);
        const before = saved.get(course);
        const round = before ? before.round + (before.savedAt === null ? 0 : 1) : 1;
        const record: Saved = { version: 1, ...plan, round, savedAt: null, without: 0, going: true };
        describe(course, record, "waiting", state.courses[course]?.bytes ?? 0);
        try {
          await keep(course, record);
        } catch {
          return show(course, { status: "failed", problem: `This phone could not save the ${plan.overview ? "course" : "book"}. Check that it has free room.` });
        }
        enqueue(course);
      }),

    /** Carries on with one that was stopped or cut off, or asks again for the lessons a finished one is without. */
    resume(course: string) {
      if (!saved.has(course)) return;
      void going(course, true);
      enqueue(course);
    },

    /** Stops, and keeps what has arrived. */
    async stop(course: string) {
      if (queue.includes(course)) show(course, { status: "stopped" });
      await halt(course);
      await going(course, false);
    },

    remove: (course: string) =>
      inTurn(async () => {
        if (!learner || !saved.has(course)) return;
        await halt(course);
        forget(course);
        await disk.remove(folder(course));
      }),

    /** The server's newest answer about a course: newer progress to show offline, or no access any more. */
    async heard(overview: CourseOverview) {
      const course = overview.course.slug;
      const record = saved.get(course);
      if (!record) return;
      if (overview.access !== "active" || !overview.syllabus) return downloads.remove(course);
      await inTurn(async () => {
        const current = saved.get(course);
        if (learner && current?.overview) await keep(course, { ...current, overview });
      });
    },

    overview: (course: string): CourseOverview | null => saved.get(course)?.overview ?? null,
    audiobook: (slug: string): Audiobook | null => saved.get(audiobookId(slug))?.audiobook ?? null,
    tracks: (course: string): Track[] | null => saved.get(course)?.tracks ?? null,
    newIn: (plan: Plan): number => {
      const record = saved.get(idOf(plan));
      return record ? newSince(record, plan) : 0;
    },
    /** The phone's own copy of a recording. */
    recording: (src: string): string | null => recordings.get(src) ?? null,

    async lesson(course: string, chapter: string): Promise<string | null> {
      const record = saved.get(course);
      if (!learner || !record) return null;
      // While an update runs, the text from before it is still here.
      for (let round = record.round; round > 0; round--) {
        const text = await disk.read(`${folder(course)}/text-${round}/${safe(chapter)}.md`);
        if (text !== null) return text;
      }
      return null;
    },
  };
  return downloads;
}

export type Downloads = ReturnType<typeof createDownloads>;
