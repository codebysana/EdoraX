import type { AudiobookMark } from "./audiobooks";
import { lastHeard, readListenState, resumeAt, resumeTarget, savePosition, SKIP_BACK, SKIP_FORWARD, SPEEDS, type ListenState, type Sleep, type Track } from "./listening";

// The listen-along player without its screen or its sound: which chapter plays, from where, and what is
// remembered. The sound itself comes in as `Sound`, so all of this is tested without a phone.

/** What plays: a course's recordings, or an audiobook. `course` is its id on this phone, which for an audiobook is `audiobookId(slug)`. */
export type Book = { course: string; title: string; coverUrl?: string | null; tracks: Track[]; audiobook?: AudiobookMark };

export type SoundStatus = { currentTime: number; duration: number; playing: boolean; isLoaded: boolean; isBuffering: boolean; didJustFinish: boolean; error?: unknown };

export type Sound = {
  load(src: string): void;
  play(): void;
  pause(): void;
  seekTo(seconds: number): void;
  setSpeed(speed: number): void;
  /** Title and controls on the lock screen. */
  describe(track: { title: string; course: string; artist: string } | null): void;
  onStatus(listener: (status: SoundStatus) => void): void;
};

type Storage = { get(key: string): Promise<string | null>; set(key: string, value: string): Promise<unknown> };

export type PlayerState = {
  book: Book | null;
  index: number;
  position: number;
  duration: number;
  playing: boolean;
  /** Asked to play, but no sound yet. */
  waiting: boolean;
  error: boolean;
  speed: number;
  /** The sleep timer: what was chosen, and when it runs out. At the end of the chapter there is no time. */
  sleep: { choice: Sleep; until: number | null } | null;
};

const SAVE_EVERY = 5;
const SPEED_KEY = "edorax.listen.speed";
/** A sound that ignores this many requests to jump to the saved second is left to play from where it is. */
const MAX_SEEKS = 8;
/** Seconds between two such requests. Reports that arrive together count once: a busy phone delivers old ones in a heap. */
const SEEK_EVERY = 0.4;
/** Seconds a sound may take to start before "not playing" is believed. */
const START_WITHIN = 10;
/** Up to this second, "previous" means the chapter before. After it, the start of this one. */
const PREVIOUS_WITHIN = 5;

export const lastHeardKey = (userId: string) => `edorax.heard.${userId}`;
export const listenKey = (userId: string, course: string) => `edorax.listen.${userId}.${course}`;

export function createPlayerStore({ sound, storage, now = Date.now }: { sound: Sound; storage: Storage; now?: () => number }) {
  let state: PlayerState = { book: null, index: 0, position: 0, duration: 0, playing: false, waiting: false, error: false, speed: 1, sleep: null };
  let saved: ListenState | null = null;
  let userId: string | null = null;
  let lastSave = 0;
  let turn = 0;
  // After a new file loads, reports can still describe the old one, or the start of the new one. Until
  // the sound is where it should be, nothing it reports is shown or saved.
  let settling: { target: number; seeks: number; asked: number; play: boolean } | null = null;
  // Set from asking for sound until it moves, or takes too long.
  let begun: { from: number; until: number } | null = null;
  const listeners = new Set<() => void>();

  const set = (change: Partial<PlayerState>) => {
    state = { ...state, ...change };
    listeners.forEach((listener) => listener());
  };
  const track = () => state.book?.tracks[state.index] ?? null;

  function save(position = state.position) {
    const current = track();
    if (!state.book || !current || !userId || settling) return;
    lastSave = now();
    saved = savePosition(saved, current.chapter, position, state.duration, now());
    void storage.set(listenKey(userId, state.book.course), JSON.stringify(saved)).catch(() => undefined);
    void storage.set(lastHeardKey(userId), JSON.stringify(lastHeard(state.book, state.index, position, state.duration))).catch(() => undefined);
  }

  /** A player reports "not playing" for a moment between being asked and the first sound. */
  function play() {
    begun = { from: settling?.target ?? state.position, until: now() + START_WITHIN * 1000 };
    sound.play();
  }

  // Stopped by the learner, the phone or the end of the course, and not just waiting for the network.
  let stopped = false;

  /** A sleep timer that ran out while the sound was stopped has done its job: sound started after that is wanted. */
  function dropOldTimer() {
    if (stopped && state.sleep?.until && now() >= state.sleep.until) set({ sleep: null });
  }

  function start(index: number, at: number) {
    const next = state.book?.tracks[index];
    if (!state.book || !next) return;
    stopped = false;
    settling = { target: at, seeks: 0, asked: 0, play: at > 0 };
    set({ index, position: at, duration: saved?.tracks[next.chapter]?.d || next.minutes * 60, playing: false, waiting: true, error: false });
    sound.load(next.src);
    sound.setSpeed(state.speed);
    sound.describe({ title: next.title, course: state.book.title, artist: state.book.audiobook?.author ?? "Edorax" });
    // From the top it can start at once, which also keeps the sound going between chapters.
    begun = null;
    if (at === 0) play();
  }

  function settle(status: SoundStatus): boolean {
    if (!settling) return true;
    if (!status.isLoaded) return false;
    const there = Math.abs(status.currentTime - settling.target) <= 3;
    if (!there && settling.seeks < MAX_SEEKS) {
      if (now() - settling.asked >= SEEK_EVERY * 1000) {
        settling.seeks += 1;
        settling.asked = now();
        sound.seekTo(settling.target);
      }
      return false;
    }
    const wanted = settling.play && state.waiting;
    if (wanted) play();
    settling = null;
    return true;
  }

  sound.onStatus((status) => {
    if (!state.book) return;
    dropOldTimer();
    if (status.playing) stopped = false;
    if (status.error) {
      stopped = true;
      settling = null;
      begun = null;
      return set({ error: true, playing: false, waiting: false });
    }
    if (!settle(status)) return;

    const duration = status.duration > 0 ? status.duration : state.duration;
    if (status.didJustFinish) {
      stopped = true;
      set({ position: duration, duration, playing: false, waiting: false });
      save(duration);
      if (state.sleep?.choice === "chapter") return set({ sleep: null });
      if (state.index + 1 < state.book.tracks.length) start(state.index + 1, 0);
      return;
    }
    const wasStarting = begun !== null;
    if (begun && (Math.abs(status.currentTime - begun.from) > 0.1 || now() > begun.until)) begun = null;
    const starting = begun !== null && !status.playing;
    const paused = (state.playing || wasStarting) && !starting && !status.playing && !status.isBuffering;
    if (paused) stopped = true;
    set({ position: status.currentTime, duration, playing: status.playing, waiting: starting || (status.playing || paused ? false : state.waiting), error: false });
    if (state.sleep?.until && status.playing && now() >= state.sleep.until) {
      sound.pause();
      set({ sleep: null, playing: false, waiting: false });
      return save();
    }
    if (paused || (status.playing && now() - lastSave >= SAVE_EVERY * 1000)) save();
  });

  function seek(seconds: number) {
    if (!track()) return;
    const to = Math.max(0, Math.min(seconds, Math.max(0, state.duration - 1)));
    if (settling) settling.target = to;
    else sound.seekTo(to);
    set({ position: to });
    save();
  }

  const restart = () => start(state.index, state.position >= state.duration - 3 ? 0 : state.position);

  return {
    get: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },

    async restoreSpeed() {
      const speed = Number(await storage.get(SPEED_KEY).catch(() => null));
      if (SPEEDS.some((option) => option === speed)) set({ speed });
    },

    /** Plays a course from where this learner stopped, or a chosen chapter of it. */
    async open(forUser: string, book: Book, chapter?: string) {
      const current = track();
      if (current && userId === forUser && state.book?.course === book.course && (!chapter || chapter === current.chapter)) {
        if (!state.playing && !state.waiting) this.toggle();
        return;
      }
      save();
      const mine = ++turn;
      const raw = await storage.get(listenKey(forUser, book.course)).catch(() => null);
      if (mine !== turn) return;
      saved = readListenState(raw);
      userId = forUser;
      const chosen = chapter ? book.tracks.findIndex((item) => item.chapter === chapter) : -1;
      const target = chosen >= 0 ? { index: chosen, at: resumeAt(saved?.tracks[book.tracks[chosen]!.chapter]) } : resumeTarget(book.tracks, saved);
      dropOldTimer();
      set({ book });
      start(target.index, target.at);
    },

    toggle() {
      if (!track()) return;
      if (state.playing || state.waiting) {
        begun = null;
        stopped = true;
        sound.pause();
        save();
        return set({ playing: false, waiting: false });
      }
      dropOldTimer();
      if (state.error || state.position >= state.duration - 1) return restart();
      stopped = false;
      set({ waiting: true });
      if (settling) settling.play = true;
      else play();
    },

    seek,
    back: () => seek(state.position - SKIP_BACK),
    forward: () => seek(state.position + SKIP_FORWARD),

    jump(index: number) {
      const next = state.book?.tracks[index];
      if (!next) return;
      dropOldTimer();
      save();
      start(index, resumeAt(saved?.tracks[next.chapter]));
    },

    /** To the start of this chapter, or to the one before from its first seconds. */
    previous() {
      if (state.index === 0 || state.position > PREVIOUS_WITHIN) seek(0);
      else this.jump(state.index - 1);
    },

    setSpeed(speed: number) {
      sound.setSpeed(speed);
      set({ speed });
      void storage.set(SPEED_KEY, String(speed)).catch(() => undefined);
    },

    /** Counts from now, also when the same time is chosen again. */
    setSleep(choice: Sleep | null) {
      set({ sleep: choice === null ? null : { choice, until: choice === "chapter" ? null : now() + choice * 60_000 } });
    },

    /** The app is leaving the screen; the phone may close it at any moment. */
    keepPlace: () => save(),

    /** Stops and forgets the course on screen. The saved place stays on the phone. */
    close() {
      turn += 1;
      if (track()) {
        save();
        sound.pause();
        sound.describe(null);
      }
      settling = null;
      begun = null;
      saved = null;
      userId = null;
      set({ book: null, index: 0, position: 0, duration: 0, playing: false, waiting: false, error: false, sleep: null });
    },
  };
}

export type PlayerStore = ReturnType<typeof createPlayerStore>;
