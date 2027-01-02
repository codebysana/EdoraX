import { beforeEach, describe, expect, it } from "vitest";
import { ApiError, OFFLINE } from "../src/lib/api";
import type { Audiobook, CourseOverview } from "../src/lib/api-types";
import { audiobookId, bookFromAudiobook } from "../src/lib/audiobooks";
import { createDownloads, newSince, orSaved, planFor, planForAudiobook, size, statusIn, TEXT_BYTES, type Disk } from "../src/lib/downloads";
import type { Track } from "../src/lib/listening";

const track = (chapter: string, version = 1): Track => ({ chapter, title: chapter, module: "One", minutes: 5, src: `https://audio.test/net/${chapter}.v${version}.mp3`, bytes: 1000 });
function overview(chapters = ["a", "b", "c"], change: Partial<CourseOverview> = {}, slug = "net"): CourseOverview {
  return {
    course: { slug, title: "Networking", description: null, coverUrl: null, estimatedHours: 1 },
    access: "active",
    enrollment: { percentComplete: 0, chaptersCompleted: 0 },
    track: null,
    syllabus: { chapterCount: chapters.length, continueHref: null, modules: [{ id: "m", order: 1, title: "One", completedCount: 0, chapters: chapters.map((chapter) => ({ id: chapter, slug: chapter, title: chapter, status: "NOT_STARTED" as const })) }] },
    ...change,
  };
}
const planOf = (chapters = ["a", "b", "c"], slug = "net") => planFor(overview(chapters, {}, slug), chapters.map((chapter) => track(chapter)))!;
const offline = () => new ApiError("offline", 0, OFFLINE);

/** A phone's storage and connection, both of which can be told to fail. */
function phone() {
  const files = new Map<string, string>();
  const phone = {
    files,
    fetched: [] as string[],
    asked: [] as string[],
    waits: [] as number[],
    room: 10_000_000_000 as number | null,
    onFetch: async (_src: string, _signal: AbortSignal): Promise<void> => undefined,
    onText: async (_chapter: string): Promise<string | null> => "text",
    onWait: async (): Promise<void> => undefined,
    names: () => [...files.keys()].sort(),
  };
  const disk: Disk = {
    read: async (path) => files.get(path) ?? null,
    write: async (path, text) => void files.set(path, text),
    list: async (folder) => {
      const found: Record<string, number> = {};
      for (const [path, text] of files) if (path.startsWith(`${folder}/`)) found[path.slice(folder.length + 1).split("/")[0]!] = path.endsWith(".mp3") ? 1000 : text.length;
      return found;
    },
    remove: async (path) => {
      for (const file of [...files.keys()]) if (file === path || file.startsWith(`${path}/`)) files.delete(file);
    },
    fetch: async (url, path, { signal, onBytes }) => {
      phone.fetched.push(url);
      onBytes(500);
      await phone.onFetch(url, signal);
      files.set(path, "sound");
    },
    uri: (path) => `file:///${path}`,
    free: () => phone.room,
  };
  const make = () =>
    createDownloads({
      disk,
      lessonText: (_course, chapter) => (phone.asked.push(chapter), phone.onText(chapter)),
      wait: (seconds) => (phone.waits.push(seconds), phone.onWait()),
    });
  return Object.assign(phone, { make });
}
type Store = ReturnType<ReturnType<typeof phone>["make"]>;
const settled = (store: Store, course = "net") =>
  new Promise<void>((done) => {
    const over = () => !["waiting", "downloading"].includes(store.get().courses[course]?.status ?? "");
    if (over()) return done();
    const leave = store.subscribe(() => over() && (leave(), done()));
  });
const never = () => new Promise<never>(() => undefined);
/** A recording that only ends when it is told to stop. */
const hangs = (_src: string, signal: AbortSignal) => new Promise<void>((_, reject) => signal.addEventListener("abort", () => reject(new Error("aborted"))));

let p: ReturnType<typeof phone>;
let store: Store;
beforeEach(async () => {
  p = phone();
  store = p.make();
  await store.open("u1");
});
const start = async (plan = planOf()) => {
  await store.start(plan);
  await settled(store, plan.overview!.course.slug);
  return store.get().courses[plan.overview!.course.slug]!;
};

describe("what a download holds", () => {
  it("counts the size before anything is fetched", () => {
    expect(planOf().bytes).toBe(3000 + 3 * TEXT_BYTES);
    expect([size(600_400_000), size(1_250_000_000), size(20_000)]).toEqual(["600 MB", "1.3 GB", "1 MB"]);
  });

  it("offers nothing for a course that is not open, and leaves out locked chapters", () => {
    expect(planFor(overview(["a"], { access: "payment_required" }), [])).toBeNull();
    expect(planFor(overview(["a"], { access: "none", syllabus: null }), [])).toBeNull();
    const course = overview();
    course.syllabus!.modules[0]!.chapters[1]!.locked = true;
    expect(planFor(course, [])!.chapters).toEqual(["a", "c"]);
  });

  it("fetches the audio first, then the text one lesson at a time", async () => {
    let open = 0;
    p.onText = async () => {
      expect(p.fetched).toHaveLength(3);
      expect(++open).toBe(1);
      await Promise.resolve();
      open -= 1;
      return "text";
    };
    expect(await start()).toMatchObject({ status: "saved", problem: null, bytes: planOf().bytes, total: planOf().bytes });
    expect(p.asked).toEqual(["a", "b", "c"]);
    expect(store.recording(track("a").src)).toBe("file:///courses/u1/net/audio/a.v1.mp3");
    expect(await store.lesson("net", "b")).toBe("text");
  });

  it("finishes without a lesson or a recording that is gone from the server", async () => {
    p.onText = async (chapter) => (chapter === "b" ? null : "text");
    p.onFetch = async (src) => {
      if (src.includes("/c.")) throw new ApiError("gone", 404, "NOT_FOUND");
    };
    expect((await start()).status).toBe("saved");
    expect(await store.lesson("net", "b")).toBeNull();
    expect(store.recording(track("c").src)).toBeNull();
  });

  it("says how many lessons the server holds back, and asks again for only those", async () => {
    p.onText = async (chapter) => (chapter === "a" ? "text" : null);
    expect(await start()).toMatchObject({ status: "saved", without: 2 });
    const again = p.make();
    await again.open("u1");
    expect(again.get().courses.net!.without).toBe(2);
    p.onText = async () => "text";
    p.asked.length = 0;
    again.resume("net");
    await settled(again);
    expect(again.get().courses.net).toMatchObject({ status: "saved", without: 0 });
    expect(p.asked).toEqual(["b", "c"]);
  });

  it("refuses names that could leave the folder", async () => {
    expect((await start(planFor(overview(["a"], {}, "../other"), [])!)).status).toBe("failed");
    expect(p.names()).toEqual([]);
  });
});

describe("a download that does not finish", () => {
  it("tries again by itself after a short break in the connection", async () => {
    let failures = 2;
    p.onFetch = async () => {
      if (failures-- > 0) throw new Error("reset");
    };
    expect((await start()).status).toBe("saved");
    expect(p.waits.length).toBe(2);
  });

  it("says so when the connection stays away, and carries on with only what is missing", async () => {
    p.onFetch = async (src) => {
      if (src.includes("/c.")) throw new Error("no network");
    };
    const failed = await start();
    expect(failed.status).toBe("failed");
    expect(failed.problem).toContain("connection");
    expect(p.names()).toEqual(["courses/u1/net/audio/a.v1.mp3", "courses/u1/net/audio/b.v1.mp3", "courses/u1/net/course.json"]);

    p.onFetch = async () => undefined;
    p.fetched.length = 0;
    store.resume("net");
    await settled(store);
    expect(store.get().courses.net!.status).toBe("saved");
    expect(p.fetched).toEqual([track("c").src]);
  });

  it("carries on by itself after the app was closed halfway, with only what is missing", async () => {
    p.onText = async (chapter) => (chapter === "b" ? never() : "text");
    await store.start(planOf());
    while (!p.asked.includes("b")) await new Promise((done) => setTimeout(done));
    const again = p.make();
    p.onText = async () => "text";
    p.asked.length = 0;
    p.fetched.length = 0;
    await again.open("u1");
    expect(["waiting", "downloading"]).toContain(again.get().courses.net!.status);
    expect(again.get().courses.net!.bytes).toBe(3000 + TEXT_BYTES);
    await settled(again);
    expect(again.get().courses.net!.status).toBe("saved");
    expect(p.asked).toEqual(["b", "c"]);
    expect(p.fetched).toEqual([]);
  });

  it("carries on when the learner comes back to the app after the connection was lost", async () => {
    p.onFetch = async () => {
      throw new Error("no network");
    };
    expect((await start()).status).toBe("failed");
    p.onFetch = async () => undefined;
    store.wake();
    await settled(store);
    expect(store.get().courses.net!.status).toBe("saved");
  });

  it("leaves alone what the learner stopped, also after the app was closed", async () => {
    p.onFetch = hangs;
    await store.start(planOf());
    await store.stop("net");
    p.fetched.length = 0;
    store.wake();
    const again = p.make();
    await again.open("u1");
    again.wake();
    expect(store.get().courses.net!.status).toBe("stopped");
    expect(again.get().courses.net!.status).toBe("stopped");
    expect(p.fetched).toEqual([]);
    p.onFetch = async () => undefined;
    again.resume("net");
    await settled(again);
    expect(again.get().courses.net!.status).toBe("saved");
  });

  it("does not try again by itself when waiting will not help", async () => {
    p.room = 50_000_000;
    await start();
    p.room = 10_000_000_000;
    store.wake();
    expect(store.get().courses.net!.status).toBe("failed");
    const again = p.make();
    await again.open("u1");
    expect(again.get().courses.net!.status).toBe("stopped");
  });

  it("stops when asked, keeps what arrived, and can carry on", async () => {
    p.onFetch = async (src, signal) => (src.includes("/a.") ? undefined : hangs(src, signal));
    await store.start(planOf());
    await new Promise((done) => setTimeout(done));
    expect(store.get().courses.net!.status).toBe("downloading");
    await store.stop("net");
    expect(store.get().courses.net).toMatchObject({ status: "stopped", problem: null });
    expect(p.names()).toContain("courses/u1/net/audio/a.v1.mp3");
    expect(p.names()).not.toContain("courses/u1/net/audio/b.v1.mp3");
    p.onFetch = async () => undefined;
    store.resume("net");
    await settled(store);
    expect(store.get().courses.net!.status).toBe("saved");
  });

  it("does not start without enough room, and names both sizes", async () => {
    p.room = 50_000_000;
    const failed = await start();
    expect(failed).toMatchObject({ status: "failed" });
    expect(failed.problem).toContain("50 MB is free");
    expect(p.fetched).toEqual([]);
  });

  it("does not keep asking a server that says no", async () => {
    p.onText = async () => {
      throw new ApiError("Forbidden", 403, "FORBIDDEN");
    };
    const failed = await start();
    expect(failed.problem).toContain("not open on your account");
    expect(p.waits).toEqual([]);
  });

  it("downloads one course at a time", async () => {
    p.onFetch = hangs;
    await store.start(planOf(["a"]));
    await store.start(planOf(["a"], "sql"));
    expect(store.get().courses).toMatchObject({ net: { status: "downloading" }, sql: { status: "waiting" } });
    p.onFetch = async () => undefined;
    await store.stop("net");
    await settled(store, "sql");
    expect(store.get().courses).toMatchObject({ net: { status: "stopped" }, sql: { status: "saved" } });
  });
});

describe("taking downloads off the phone", () => {
  it("deletes a course, also while it downloads", async () => {
    p.onFetch = hangs;
    await store.start(planOf());
    await store.remove("net");
    expect(store.get().courses).toEqual({});
    expect(p.names()).toEqual([]);
    expect(store.overview("net")).toBeNull();
  });

  it("deletes everything on sign-out at once, even while waiting for the connection or the server", async () => {
    await start();
    p.onText = never;
    await store.start(planOf(["a", "z"], "sql"));
    await new Promise((done) => setTimeout(done));
    await store.clear();
    expect(p.names()).toEqual([]);
    expect(store.get()).toEqual({ ready: false, courses: {} });
    expect(store.recording(track("a").src)).toBeNull();

    await store.open("u1");
    p.onFetch = async () => {
      throw new Error("no network");
    };
    p.onWait = never;
    await store.start(planOf());
    await new Promise((done) => setTimeout(done));
    await store.clear();
    expect(p.names()).toEqual([]);
  });

  it("keeps everything when the session ends by itself, and shows it again after signing in", async () => {
    await start();
    const files = p.names();
    await store.putAway();
    expect(store.get()).toEqual({ ready: false, courses: {} });
    expect(store.recording(track("a").src)).toBeNull();
    expect(p.names()).toEqual(files);
    await store.open("u1");
    expect(store.get().courses.net).toMatchObject({ status: "saved" });
    expect(store.recording(track("a").src)).not.toBeNull();

    await store.putAway();
    await store.open("u2");
    expect(p.names()).toEqual([]);
  });

  it("carries on after signing in again when the session ended halfway a download", async () => {
    p.onText = async () => {
      throw new ApiError("Not signed in", 401, "AUTH_REQUIRED");
    };
    await start();
    await store.putAway();
    p.onText = async () => "text";
    await store.open("u1");
    await settled(store);
    expect(store.get().courses.net).toMatchObject({ status: "saved" });
    expect(p.fetched).toHaveLength(3);
  });

  it("never shows one learner's courses to the next", async () => {
    await start();
    const next = p.make();
    await next.open("u2");
    expect(next.get()).toEqual({ ready: true, courses: {} });
    expect(p.names()).toEqual([]);
  });

  it("deletes a course the learner lost access to", async () => {
    await start();
    await store.heard(overview([], { access: "none", syllabus: null }));
    expect(store.get().courses).toEqual({});
    expect(p.names()).toEqual([]);
  });

  it("throws away a record it cannot read", async () => {
    p.files.set("courses/u1/net/course.json", "{broken");
    p.files.set("courses/u1/net/audio/a.v1.mp3", "sound");
    const again = p.make();
    await again.open("u1");
    expect(p.names()).toEqual([]);
  });
});

describe("keeping a download up to date", () => {
  it("counts lessons that opened or changed", () => {
    expect(newSince(planOf(["a", "b"]), planOf(["a", "b"]))).toBe(0);
    expect(newSince(planOf(["a", "b"]), planOf(["a", "b", "c"]))).toBe(1);
    expect(newSince(planOf(["a"]), { chapters: ["a"], tracks: [track("a", 2)] })).toBe(1);
  });

  it("fetches the text again but only the new audio, and removes the old files at the end", async () => {
    await start(planOf(["a", "b"]));
    p.fetched.length = 0;
    p.asked.length = 0;
    p.onText = async (chapter) => {
      // The old text stays readable while the new one arrives.
      if (chapter === "a") expect(await store.lesson("net", "b")).toBe("text");
      return "newer";
    };
    const tracks = [track("a", 2), track("b")];
    await start(planFor(overview(["a", "b"]), tracks)!);
    expect(p.fetched).toEqual([track("a", 2).src]);
    expect(p.asked).toEqual(["a", "b"]);
    expect(await store.lesson("net", "a")).toBe("newer");
    expect(store.recording(track("a").src)).toBeNull();
    expect(p.names()).toEqual(["courses/u1/net/audio/a.v2.mp3", "courses/u1/net/audio/b.v1.mp3", "courses/u1/net/course.json", "courses/u1/net/text-2/a.md", "courses/u1/net/text-2/b.md"]);
  });

  it("keeps the newest progress for the course page", async () => {
    await start();
    await store.heard(overview(["a", "b", "c"], { enrollment: { percentComplete: 66, chaptersCompleted: 2 } }));
    const again = p.make();
    await again.open("u1");
    expect(again.overview("net")!.enrollment!.chaptersCompleted).toBe(2);
    expect(again.get().courses.net!.status).toBe("saved");
  });
});

describe("choosing between the server and the phone's copy", () => {
  it("prefers the server, and falls back only when it cannot be reached", async () => {
    expect(await orSaved(Promise.resolve("new"), () => "old")).toEqual({ data: "new", offline: false });
    expect(await orSaved(Promise.reject(offline()), () => "old")).toEqual({ data: "old", offline: true });
    expect(await orSaved(Promise.reject(new ApiError("down", 502, "X")), () => "old")).toEqual({ data: "old", offline: true });
    await expect(orSaved(Promise.reject(offline()), () => null)).rejects.toMatchObject({ code: OFFLINE });
  });

  it("does not hide a clear no from the server behind an old copy", async () => {
    await expect(orSaved(Promise.reject(new ApiError("Forbidden", 403, "X")), () => "old")).rejects.toMatchObject({ status: 403 });
  });

  it("stops waiting for a weak connection when there is a copy", async () => {
    expect(await orSaved(never(), () => "old", 0.01)).toEqual({ data: "old", offline: true });
    const slow = new Promise<string>((done) => setTimeout(() => done("new"), 30));
    expect(await orSaved(slow, () => null, 0.01)).toEqual({ data: "new", offline: false });
  });
});

it("finds the status in what each phone says about a refused address", () => {
  expect(statusIn("Error: Unable to download a file: response has status: 404")).toBe(404);
  expect(statusIn("response has status 503")).toBe(503);
  expect(statusIn("server returned HTTP 404")).toBe(404);
  expect(statusIn("The network connection was lost.")).toBeNull();
});

describe("an audiobook", () => {
  const audiobook = (ids = ["t1", "t2"], slug = "net"): Audiobook => ({
    slug,
    title: "Out Loud",
    description: null,
    authorName: "Sara Khan",
    category: "TECH",
    totalSeconds: 600,
    tracks: ids.map((id, at) => ({ id, title: id, position: at + 1, durationSeconds: 300, bytes: 1000, src: `/api/v1/audiobooks/${slug}/tracks/${id}/audio` })),
  });
  const planOfBook = (ids?: string[], slug?: string) => planForAudiobook(audiobook(ids, slug), bookFromAudiobook(audiobook(ids, slug), "https://edorax.test").tracks)!;
  const id = audiobookId("net");
  const startBook = async (plan = planOfBook()) => {
    await store.start(plan);
    await settled(store, id);
    return store.get().courses[id]!;
  };

  it("keeps every chapter in a file of its own, and asks for no lesson text", async () => {
    expect(await startBook()).toMatchObject({ status: "saved", bytes: 2000, total: 2000, recordings: 2, title: "Out Loud", audiobook: { slug: "net", author: "Sara Khan", label: "Tech" } });
    expect(p.names()).toEqual([`courses/u1/${id}/audio/t1.mp3`, `courses/u1/${id}/audio/t2.mp3`, `courses/u1/${id}/course.json`]);
    expect(p.asked).toEqual([]);
    expect(store.recording("https://edorax.test/api/v1/audiobooks/net/tracks/t2/audio")).toBe(`file:///courses/u1/${id}/audio/t2.mp3`);
    expect(store.audiobook("net")).toMatchObject({ slug: "net", authorName: "Sara Khan" });
  });

  it("never shares anything with a course of the same name", async () => {
    await start();
    await startBook();
    expect(store.overview("net")?.course.title).toBe("Networking");
    expect(store.overview(id)).toBeNull();
    await store.remove("net");
    expect(store.get().courses[id]?.status).toBe("saved");
    expect(p.names().every((name) => name.startsWith(`courses/u1/${id}/`))).toBe(true);
    await start();
    await store.remove(id);
    expect(store.get().courses.net?.status).toBe("saved");
    expect(store.audiobook("net")).toBeNull();
  });

  it("is still there after the app was closed, and goes with signing out", async () => {
    await startBook();
    const again = p.make();
    await again.open("u1");
    expect(again.get().courses[id]).toMatchObject({ status: "saved", audiobook: { slug: "net" } });
    expect(again.audiobook("net")?.tracks).toHaveLength(2);
    await again.clear();
    expect(p.names()).toEqual([]);
  });

  it("carries on from the chapter where it was cut off", async () => {
    p.onFetch = async (url) => {
      if (url.includes("/t2/")) throw offline();
    };
    expect(await startBook()).toMatchObject({ status: "failed" });
    p.onFetch = async () => undefined;
    p.fetched.length = 0;
    store.resume(id);
    await settled(store, id);
    expect(p.fetched).toEqual(["https://edorax.test/api/v1/audiobooks/net/tracks/t2/audio"]);
    expect(store.get().courses[id]?.status).toBe("saved");
  });

  it("says when there is not enough room, and what is new", async () => {
    p.room = 1000;
    expect((await startBook()).problem).toMatch(/^Not enough room on this phone\. The book needs /);
    p.room = null;
    store.resume(id);
    await settled(store, id);
    expect(store.newIn(planOfBook())).toBe(0);
    expect(store.newIn(planOfBook(["t1", "t2", "t3"]))).toBe(1);
  });

  it("has nothing to keep without chapters, and refuses a strange name", async () => {
    expect(planForAudiobook(audiobook([]), [])).toBeNull();
    await expect(store.start(planOfBook(["t1"], "../up"))).resolves.toBeUndefined();
    expect(p.names()).toEqual([]);
  });
});
