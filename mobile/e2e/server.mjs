// A small stand-in for Edorax with a made-up learner, so a test phone can be signed in without a real account.
// It answers in the same shapes as the API, and speaks plain http to this computer only.
import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import { crc32, deflateSync } from "node:zlib";

export const PORT = 8099;
export const EMAIL = "sara@example.com";
export const PASSWORD = "made-up-password";

const MODULES = [
  ["Start here", ["What you will be able to do", "Set up your laptop"]],
  ["How a page reaches you", ["Set the scene: the page that would not load", "Names become addresses", "Ports and connections", "What a packet carries", "Quiz: the basics"]],
  ["Inside your home network", ["Your router does three jobs", "Private addresses", "Lab: find every device", "Wired and wireless", "A tidy home network"]],
  ["Across the internet", ["Hops and routes", "Why some paths are slow", "Lab: trace a slow route", "Who owns the road", "When a cable breaks"]],
  ["When it breaks", ["A method for any network fault", "Reading an error message", "Interview drill"]],
];
const HERE = 4;
let count = 0;
const modules = MODULES.map(([title, names], order) => {
  const chapters = names.map((name, index) => {
    const at = count++;
    const locked = order === 4;
    return { id: `c${at}`, slug: `c${at}`, title: name, status: at < HERE ? "COMPLETED" : at === HERE ? "IN_PROGRESS" : "NOT_STARTED", locked, unlocksAfter: locked && index === 0 ? "When a cable breaks" : null };
  });
  return { id: `m${order}`, order, title, chapters, completedCount: chapters.filter((chapter) => chapter.status === "COMPLETED").length };
});
const chapters = modules.flatMap((module) => module.chapters);
const TITLES = { networking: "Networking, Hands On: How Your Devices Really Reach the Internet", communication: "Communication & Articulating Ideas" };

const overview = (slug) => ({
  course: { slug, title: TITLES[slug], description: null, coverUrl: null, estimatedHours: 24 },
  access: "active",
  enrollment: { percentComplete: 20, chaptersCompleted: HERE },
  track: null,
  syllabus: { chapterCount: count, continueHref: `/courses/${slug}/c${HERE}`, modules },
});
const course = (slug, state, done, target) => ({ id: slug, slug, title: TITLES[slug], coverUrl: null, state, percentComplete: (done / count) * 100, chaptersCompleted: done, chaptersTotal: count, currentModule: null, targetChapter: { title: target, slug: `c${HERE}` }, href: `/courses/${slug}/c${HERE}`, actionLabel: "Continue" });
const growth = {
  hidden: false,
  xp: { total: 4280, thisWeek: 340 },
  level: { level: 9, toNext: 220, percent: 63 },
  career: { title: "Associate Engineer", nextTitle: "Engineer", tierIndex: 2, totalTiers: 7, percent: 40, requiredForNext: { courses: 3, minScore: 70 } },
};
const day = (ago) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);
const dashboard = () => ({
  learner: { name: "Sara Khan" },
  courses: [course("networking", "IN_PROGRESS", HERE, "Ports and connections"), course("communication", "IN_PROGRESS", 12, "Say the point first")],
  habit: { streakCount: 4 },
  overview: { chaptersCompleted: 16, weekSeconds: 9240 },
  activity: { week: [0, 1500, 0, 2400, 1800, 2700, 840].map((seconds, index) => ({ day: day(6 - index), seconds })) },
  gamification: growth,
});
const NAMES = ["Hamza R.", "Ayesha M.", "Bilal S.", "Noor A.", "Sara K.", "Usman T.", "Zainab H.", "Omar F."];
const board = (category) => ({
  status: "ready",
  metricLabel: category === "streak" ? "days" : "XP",
  groupSize: 28,
  you: { rank: 5, score: 340 },
  entries: NAMES.map((name, index) => ({ rank: index + 1, name, score: category === "streak" ? 40 - index * 3 : [910, 720, 655, 410, 340, 325, 280, 190][index], isYou: index === 4 })),
  league: category === "weekly_xp" ? { tier: "SILVER", nextTier: "GOLD", rank: 5, groupSize: 28, promotionZone: 4, goal: 500, goalMet: false } : null,
});
const game = (gameId, seconds) => ({ gameId, solvedToday: 30, you: { attempt: seconds ? { seconds } : null, streak: { count: 0 } } });
const highlights = [{ id: "h1", color: "YELLOW", quote: "A port is a number the kernel uses to decide which program gets the bytes.", note: "Good one for interviews", createdAt: "2026-12-27T10:00:00Z", chapterTitle: "Ports and connections", chapterSlug: "c4", courseSlug: "networking", courseTitle: TITLES.networking }];
const calls = [{ id: "v1", mode: "interview", status: "FINISHED", title: "Backend and system design", turnCount: 14, startedAt: "2026-12-26T10:00:00Z", summary: {} }];
const source = "## Why ports exist\n\nYour laptop has **one address** but runs many programs.\n\n<Callout type=\"tip\" title=\"Try it\">\nRun `ss -tln` and look at the last number on each line.\n</Callout>\n\n<Quiz id=\"1\" />";

/** A minute of silence. The phone looks at the sound itself, not at the name of the file. */
const SECONDS = 60;
const RATE = 8000;
const sound = Buffer.alloc(44 + SECONDS * RATE, 128);
sound.write("RIFF", 0);
sound.writeUInt32LE(36 + SECONDS * RATE, 4);
sound.write("WAVEfmt ", 8);
sound.writeUInt32LE(16, 16);
sound.writeUInt16LE(1, 20);
sound.writeUInt16LE(1, 22);
sound.writeUInt32LE(RATE, 24);
sound.writeUInt32LE(RATE, 28);
sound.writeUInt16LE(1, 32);
sound.writeUInt16LE(8, 34);
sound.write("data", 36);
sound.writeUInt32LE(SECONDS * RATE, 40);
const recordings = { version: 1, chapters: Object.fromEntries(chapters.map(({ slug }) => [slug, { file: `${slug}.mp3`, minutes: SECONDS / 60, bytes: sound.length }])) };

/** Books that play without signing in. The first has the name of a course on purpose: the two must never share a place or a file. */
const audiobook = (slug, title, authorName, category, names) => ({
  slug,
  title,
  description: `A made-up book about ${names[0].toLowerCase()}, for people who would rather listen than read.`,
  authorName,
  category,
  publishedAt: "2026-12-30T10:00:00Z",
  totalSeconds: names.length * SECONDS,
  tracks: names.map((name, index) => ({ id: `${slug}-t${index + 1}`, title: name, position: index + 1, durationSeconds: SECONDS, bytes: sound.length, src: `/api/v1/audiobooks/${slug}/tracks/${slug}-t${index + 1}/audio` })),
});
const audiobooks = [
  audiobook("networking", "Signals, Out Loud", "Omar Farooq", "TECH", ["The first signal", "Noise on the line", "A clear answer"]),
  audiobook("rest-and-focus", "Rest & Focus", "Zainab Haider", "SOFT_SKILLS", ["Why rest works", "An hour of focus"]),
  audiobook("cloud-stories", "Designing Cloud Systems, Told as Stories: What Breaks First", "Bilal Siddiqui", "CLOUD_DEVOPS", ["One server", "Two servers"]),
];

const page = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head><body style="font:18px sans-serif;margin:24px"><h1>${title}</h1>${body}</body></html>`;

/** A field near the foot of the screen, where the keyboard comes up. */
const low = (label) => `<div id="gap"></div><p><input aria-label="${label}"></p><script>gap.style.height = Math.max(0, innerHeight - gap.offsetTop - 110) + "px"</script>`;

/** Everything the app asked for, newest last. */
export const asked = [];
/** Milliseconds a recording takes to come, for a download that can be cut off halfway. */
export const pace = { recording: 0 };

/** More courses than the two above, for measuring how a full account scrolls. `picture` is [width, height], or null for none; `noCopies` refuses to make small ones. */
export const more = { name: "Course", courses: 0, picture: null, chapters: 0, noCopies: false };
const extra = () =>
  Array.from({ length: more.courses }, (_, index) => ({
    ...course("networking", "IN_PROGRESS", HERE, "Ports and connections"),
    id: `x${index}`,
    slug: `x${index}`,
    title: `${more.name} ${index + 1}`,
    coverUrl: more.picture && `/cover/${index}-${more.picture.join("x")}.png`,
  }));

/** One module that holds them all, and is open because the learner is in it. */
function longCourse(slug) {
  const module = { id: "long", order: 0, title: "A long module", completedCount: HERE, chapters: Array.from({ length: more.chapters }, (_, at) => ({ ...chapters[0], id: `c${at}`, slug: `c${at}`, title: `Chapter ${at + 1} of a long module`, status: at < HERE ? "COMPLETED" : "NOT_STARTED" })) };
  const about = overview("networking");
  return { ...about, course: { ...about.course, slug, title: more.name }, syllabus: { ...about.syllabus, chapterCount: more.chapters, continueHref: `/courses/${slug}/c${HERE}`, modules: [module] } };
}

const drawn = new Map();
/** A picture as large as the website's own, made here: stripes and noise, so that it is not one flat colour. */
function png(width, height, seed) {
  const id = `${width}x${height}-${seed}`;
  if (!drawn.has(id)) {
    const rows = Buffer.alloc((width * 3 + 1) * height);
    for (let y = 0; y < height; y++) for (let x = 0; x < width * 3; x++) rows[y * (width * 3 + 1) + 1 + x] = ((x >> 5) * 23 + (y >> 4) * 11 + seed * 40 + ((x * y) & 7)) & 255;
    const part = (name, data) => {
      const body = Buffer.concat([Buffer.from(name), data]);
      const ends = Buffer.alloc(8);
      ends.writeUInt32BE(data.length, 0);
      ends.writeUInt32BE(crc32(body), 4);
      return Buffer.concat([ends.subarray(0, 4), body, ends.subarray(4)]);
    };
    const head = Buffer.alloc(13);
    head.writeUInt32BE(width, 0);
    head.writeUInt32BE(height, 4);
    head.set([8, 2, 0, 0, 0], 8);
    drawn.set(id, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part("IHDR", head), part("IDAT", deflateSync(rows, { level: 1 })), part("IEND", Buffer.alloc(0))]));
  }
  return drawn.get(id);
}

function answer(method, url) {
  const path = url.pathname.replace("/api/v1", "");
  if (path === "/auth/me") return { user: { id: "u1", email: EMAIL, name: "Sara Khan" } };
  if (path === "/auth/logout" || path === "/auth/password-reset") return {};
  if (path === "/auth/web-handoff" && method === "POST") return { code: "one-time" };
  if (path === "/learner/dashboard") {
    const all = dashboard();
    return { ...all, courses: [...all.courses, ...extra()] };
  }
  if (path === "/learner/gamification") return growth;
  if (path === "/learner/highlights") return highlights;
  if (path === "/learner/leaderboards") return board(url.searchParams.get("category"));
  if (path === "/games") return { games: [game("two-dozen", 94), game("sudoku-six"), game("cable-run")] };
  if (path === "/voice/sessions") return { sessions: calls };
  const [, courses, slug, , chapter] = path.split("/");
  if (courses === "courses" && /^x\d+$/.test(slug) && path.endsWith("/overview")) return longCourse(slug);
  if (courses !== "courses" || !TITLES[slug]) return undefined;
  if (path.endsWith("/overview")) return overview(slug);
  if (path.endsWith("/download")) return { lesson: { content: { source: `${source}\n\nThis is ${chapter}.` } } };
  return undefined;
}

/** The recording, or the part of it that a player asks for. */
async function play(request, response) {
  await sleep(pace.recording);
  const range = /bytes=(\d+)-(\d*)/.exec(request.headers.range ?? "");
  if (!range) return response.writeHead(200, { "Content-Type": "audio/mpeg", "Content-Length": sound.length, "Accept-Ranges": "bytes" }).end(sound);
  const from = Number(range[1]);
  const to = range[2] ? Number(range[2]) : sound.length - 1;
  return response.writeHead(206, { "Content-Type": "audio/mpeg", "Content-Length": to - from + 1, "Content-Range": `bytes ${from}-${to}/${sound.length}` }).end(sound.subarray(from, to + 1));
}

export function start() {
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, `http://localhost:${PORT}`);
    asked.push(`${request.method} ${url.pathname}`);
    const send = (status, type, body, headers = {}) => response.writeHead(status, { "Content-Type": type, "Content-Length": Buffer.byteLength(body), ...headers }).end(body);
    const json = (status, body) => send(status, "application/json", JSON.stringify(body));
    let sent = "";
    for await (const part of request) sent += part;

    if (url.pathname === "/api/v1/auth/login") {
      const { email, password } = JSON.parse(sent || "{}");
      if (email !== EMAIL || password !== PASSWORD) return json(401, { success: false, code: "INVALID_CREDENTIALS", message: "That email and password do not match." });
      return json(200, { success: true, data: { user: { id: "u1", email, name: "Sara Khan" }, session: { token: "made-up", expiresAt: "2035-01-01T00:00:00Z" } } });
    }
    if (url.pathname === "/api/v1/auth/providers") return json(200, { success: true, data: { google: true, googleApp: true } });
    if (url.pathname === "/api/v1/auth/web-handoff" && request.method === "GET") return response.writeHead(302, { Location: url.searchParams.get("redirectTo"), "Set-Cookie": "session=made-up; Path=/; HttpOnly" }).end();
    if (url.pathname === "/api/v1/audiobooks") return json(200, { success: true, data: { audiobooks } });
    const [, bookSlug, trackId] = /^\/api\/v1\/audiobooks\/([^/]+)(?:\/tracks\/([^/]+)\/audio)?$/.exec(url.pathname) ?? [];
    if (bookSlug) {
      const book = audiobooks.find(({ slug }) => slug === bookSlug);
      if (!book || (trackId && !book.tracks.some(({ id }) => id === trackId))) return json(404, { success: false, code: "NOT_FOUND", message: "Audiobook not found" });
      return trackId ? play(request, response) : json(200, { success: true, data: book });
    }
    if (url.pathname.startsWith("/api/v1/")) {
      if (request.headers.authorization !== "Bearer made-up" && !request.headers.cookie?.includes("session=made-up")) return json(401, { success: false, code: "UNAUTHENTICATED", message: "Not signed in" });
      const data = answer(request.method, url);
      return data === undefined ? json(404, { success: false, code: "NOT_FOUND", message: "Not found" }) : json(200, { success: true, data });
    }
    if (url.pathname === "/_next/image") {
      // The website makes smaller copies, never larger ones, and only in the widths it knows.
      const [, seed, wide, high] = /^\/cover\/(\d+)-(\d+)x(\d+)\.png$/.exec(url.searchParams.get("url") ?? "") ?? [];
      const width = Number(url.searchParams.get("w"));
      if (more.noCopies || !seed || ![256, 384, 640, 828, 1080, 1200].includes(width)) return send(400, "text/plain", "");
      const to = Math.min(width, Number(wide));
      return send(200, "image/png", png(to, Math.round((to * high) / wide), Number(seed)));
    }
    const cover = /^\/cover\/(\d+)-(\d+)x(\d+)\.png$/.exec(url.pathname);
    if (cover) return send(200, "image/png", png(Number(cover[2]), Number(cover[3]), Number(cover[1])));
    if (url.pathname.endsWith("/manifest.json")) return json(200, recordings);
    if (url.pathname.endsWith(".mp3")) return play(request, response);
    const lesson = /^\/courses\/([^/]+)\/c(\d+)$/.exec(url.pathname);
    if (lesson) return send(200, "text/html", page(chapters[lesson[2]].title, `<p>The lesson as the website shows it.</p><p><a href="/courses/${lesson[1]}/c${Number(lesson[2]) + 1}">Next lesson</a></p><p><a href="/courses/${lesson[1]}/checkout">Buy more</a></p>${low("Your words")}`));
    if (url.pathname.startsWith("/puzzles/") || url.pathname === "/voice" || url.pathname === "/mock-interviews") return send(200, "text/html", page("A page of the website", `<p>${url.pathname}</p>${low("Your answer")}`));
    return send(404, "text/html", page("Not here", ""));
  });
  return new Promise((ready) => server.listen(PORT, "127.0.0.1", () => ready(server)));
}
