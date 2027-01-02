import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import * as website from "../../frontend/src/lib/audiobook-cover";
import type { Audiobook } from "../src/lib/api-types";
import { audiobookId, bookFromAudiobook, categoryLabel, heardSoFar } from "../src/lib/audiobooks";
import { coverForPhone, coverSvg } from "../src/lib/book-cover";
import { lastHeard, readLastHeard, type ListenState } from "../src/lib/listening";
import { createPlayerStore, lastHeardKey, listenKey, type Book, type SoundStatus } from "../src/lib/player-store";

const ORIGIN = "https://www.edorax.com";
const audio = (id: string) => `/api/v1/audiobooks/net/tracks/${id}/audio`;
const audiobook: Audiobook = {
  slug: "net",
  title: "Out Loud: A Book",
  description: "About it.",
  authorName: "Sara Khan",
  category: "SOFT_SKILLS",
  totalSeconds: 900,
  // The server's order is not promised, the position is.
  tracks: [
    { id: "t2", title: "Second", position: 2, durationSeconds: 300, bytes: 2000, src: audio("t2") },
    { id: "t1", title: "First", position: 1, durationSeconds: 600, bytes: 1000, src: audio("t1") },
  ],
};
const book = bookFromAudiobook(audiobook, ORIGIN);

describe("a book for the player", () => {
  it("has its chapters in order, at addresses the phone can open", () => {
    expect(book.title).toBe("Out Loud: A Book");
    expect(book.tracks.map(({ chapter, minutes, bytes, src }) => ({ chapter, minutes, bytes, src }))).toEqual([
      { chapter: "t1", minutes: 10, bytes: 1000, src: `${ORIGIN}${audio("t1")}` },
      { chapter: "t2", minutes: 5, bytes: 2000, src: `${ORIGIN}${audio("t2")}` },
    ]);
    expect(book.audiobook).toEqual({ slug: "net", author: "Sara Khan", label: "Soft skills" });
  });

  it("has an id that no course can have", () => {
    expect(book.course).toBe(audiobookId("net"));
    expect(audiobookId("net")).not.toBe("net");
    // Course names on the server are letters, digits and dashes.
    expect(audiobookId("net")).toMatch(/~/);
  });

  it("leaves a full address as it is", () => {
    const elsewhere = { ...audiobook, tracks: [{ ...audiobook.tracks[0]!, src: "https://audio.test/a.mp3" }] };
    expect(bookFromAudiobook(elsewhere, ORIGIN).tracks[0]!.src).toBe("https://audio.test/a.mp3");
  });
});

describe("a book and a course with the same name", () => {
  const course: Book = { course: "net", title: "Networking", tracks: [{ chapter: "t1", title: "Ports", module: "One", minutes: 5, src: "https://audio.test/t1.mp3" }] };
  let box: Map<string, string>;
  let report: (status: Partial<SoundStatus>) => void;
  let loaded: string[];
  let described: unknown[];
  let player: ReturnType<typeof createPlayerStore>;
  beforeEach(() => {
    box = new Map();
    loaded = [];
    described = [];
    let listener: (status: SoundStatus) => void = () => undefined;
    const nothing = () => undefined;
    player = createPlayerStore({
      sound: { load: (src) => void loaded.push(src), play: nothing, pause: nothing, seekTo: nothing, setSpeed: nothing, describe: (words) => void described.push(words), onStatus: (next) => void (listener = next) },
      storage: { get: async (key) => box.get(key) ?? null, set: async (key, value) => void box.set(key, value) },
    });
    report = (status) => listener({ currentTime: 0, duration: 600, playing: true, isLoaded: true, isBuffering: false, didJustFinish: false, ...status });
  });
  const placeIn = (key: string) => (JSON.parse(box.get(listenKey("u1", key)) ?? "null") as ListenState | null)?.tracks.t1?.p;

  it("each keep their own place", async () => {
    await player.open("u1", book);
    report({});
    report({ currentTime: 120 });
    player.keepPlace();
    await player.open("u1", course);
    report({});
    report({ currentTime: 40 });
    player.keepPlace();
    expect(loaded).toEqual([`${ORIGIN}${audio("t1")}`, "https://audio.test/t1.mp3"]);
    expect([placeIn(audiobookId("net")), placeIn("net")]).toEqual([120, 40]);
  });

  it("a book is offered again as a book, and a place saved by an older app as a course", async () => {
    await player.open("u1", book);
    report({});
    report({ currentTime: 120 });
    player.keepPlace();
    expect(readLastHeard(box.get(lastHeardKey("u1"))!)).toMatchObject({ course: audiobookId("net"), audiobook: { slug: "net", author: "Sara Khan", label: "Soft skills" }, title: "First", position: 120 });
    const older = lastHeard(course, 0, 30, 300)!;
    expect(readLastHeard(JSON.stringify({ ...older, audiobook: undefined }))!.audiobook).toBeUndefined();
    expect(readLastHeard(JSON.stringify({ ...older, audiobook: { slug: 4 } }))).toBeNull();
  });

  it("the lock screen names the author of a book, and Edorax for a course", async () => {
    await player.open("u1", book);
    await player.open("u1", course);
    expect(described).toEqual([
      { title: "First", course: "Out Loud: A Book", artist: "Sara Khan" },
      { title: "Ports", course: "Networking", artist: "Edorax" },
    ]);
  });
});

describe("what is heard of a book", () => {
  const heard = (tracks: ListenState["tracks"]) => heardSoFar(book.tracks, { chapter: "t1", at: 1, tracks });
  it("counts whole chapters and the part of one", () => {
    expect(heardSoFar(book.tracks, null)).toEqual({ started: false, finished: false, done: 0, percent: 0, minutesLeft: 15 });
    expect(heard({ t1: { p: 300, d: 600 } })).toEqual({ started: true, finished: false, done: 0, percent: (5 / 15) * 100, minutesLeft: 10 });
    expect(heard({ t1: { p: 10, d: 600, done: true }, t2: { p: 60, d: 300 } })).toEqual({ started: true, finished: false, done: 1, percent: (11 / 15) * 100, minutesLeft: 4 });
  });
  it("is finished with every chapter heard, whatever was replayed", () => {
    expect(heard({ t1: { p: 10, d: 600, done: true }, t2: { p: 300, d: 300, done: true } })).toMatchObject({ finished: true, done: 2, percent: 100, minutesLeft: 0 });
  });
  it("does not count a chapter that left the book", () => {
    expect(heard({ gone: { p: 500, d: 600, done: true } })).toMatchObject({ started: false, done: 0, percent: 0 });
  });
});

describe("the same covers and words as the website", () => {
  const inputs = [
    { slug: "collaboration-out-loud", title: "Collaboration, Out Loud", author: "Zeeshan Adil", label: "Soft skills" },
    { slug: "aws-solution-architecture-out-loud", title: "AWS Solution Architecture, Out Loud", author: "Zeeshan Adil", label: "Cloud and DevOps" },
    { slug: "cracking-the-agentic-interview", title: "Cracking the Agentic Interview", author: "A & B <C>", label: "Tech" },
    { slug: "net", title: "Networking, Hands On: How Your Devices Really Reach the Internet", author: "Sara", label: "A very long label that has to shrink to fit" },
    ...Array.from({ length: 40 }, (_, at) => ({ slug: `book-${at}`, title: `Book number ${at}`, author: "Sara", label: "Tech" })),
  ];
  it("draws each cover the same", () => {
    const fonts = { heading: "H", body: "B" };
    for (const input of inputs) expect(coverSvg(input, { fonts })).toBe(website.coverSvg(input, { fonts }));
  });
  it("names the app's own font files, which are one per weight", () => {
    const svg = coverForPhone(inputs[3]!);
    expect(svg).toContain('font-family="Unbounded_700Bold"');
    expect(svg).toContain('font-family="DMSans_700Bold"');
    expect(svg).toContain('font-family="DMSans_500Medium"');
    expect(svg).not.toMatch(/font-weight|style=/);
  });
  // The phone's drawing library shows "&amp;" as it stands, and a "<" would begin a tag.
  it("writes special letters as they are read", () => {
    const svg = coverForPhone({ ...inputs[2]!, title: 'Ask "Why" & Wait' });
    expect(svg).toContain(">A & B ‹C></text>");
    expect(svg).not.toMatch(/&(amp|lt|gt|quot);/);
  });
  it("calls the categories the same", () => {
    const source = readFileSync(new URL("../../frontend/src/lib/course-categories.ts", import.meta.url), "utf8");
    const theirs = [...source.matchAll(/value: "(\w+)",\s+param: "[^"]+",\s+label: "([^"]+)"/g)].map(([, value, label]) => [value, label]);
    expect(theirs.length).toBeGreaterThan(2);
    for (const [value, label] of theirs) expect(categoryLabel(value!)).toBe(label);
    expect(categoryLabel("SOMETHING_NEW")).toBe("Audiobook");
  });
});
