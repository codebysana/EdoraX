import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { env } from "../../src/config/env.js";
import { prisma } from "../../src/db/prisma.js";
import { createSession } from "../../src/services/auth/session.js";
import { answerDay, checkPractice, loadGame, loadHub, loadPractice, startToday } from "../../src/services/games/daily.js";
import { solveSudokuSix } from "../../src/shared/games/sudoku-six-solver.js";
import type { GameView } from "../../src/shared/api/games.js";
import type { CableRunPuzzle } from "../../src/shared/games/cable-run.js";
import { GAME_IDS, type GameId } from "../../src/shared/games/catalog.js";
import type { SudokuSixPuzzle } from "../../src/shared/games/sudoku-six.js";
import type { TwoDozenPuzzle, TwoDozenStep } from "../../src/shared/games/two-dozen.js";
import { combine, fraction, isWhole, MATH_SIGNS, type Fraction } from "../../src/shared/games/fraction.js";
import { dayKeyToDate, shiftDayKey } from "../../src/shared/lib/local-date.js";
import { solveCableRun } from "../unit/services/games/solve-cable-run.js";

// The clock is passed in, so these days are long past and never meet a developer's real puzzles.
const app = createApp();
const tag = randomUUID().slice(0, 8);
const GAME = "two-dozen" as const;
const FIRST_DAY = "2019-03-04";
const LAST_DAY = "2019-12-31";
const userIds: string[] = [];
const flag = env.GAMIFICATION_LEADERBOARDS;

const time = (day: string, clock: string) => new Date(`${day}T${clock}Z`);
const later = (from: Date, seconds: number, ms = 0) => new Date(from.getTime() + seconds * 1000 + ms);

async function person(name: string, options: { listed?: boolean; hidden?: boolean; verified?: boolean } = {}) {
  const { listed = true, hidden = false, verified = true } = options;
  const user = await prisma.user.create({
    data: {
      email: `games-${randomUUID().slice(0, 8)}-${tag}@test.local`,
      name,
      role: "MENTEE",
      emailVerified: verified ? new Date() : null,
      leaderboardOptIn: listed,
      gamificationHidden: hidden,
    },
  });
  userIds.push(user.id);
  return user.id;
}

const authFor = async (id: string) => ({ Authorization: `Bearer ${(await createSession(id)).sessionToken}` });

/** Any way to 24, as the merges a player would tap. */
function solve(numbers: number[]): { steps: TwoDozenStep[] } {
  const search = (tiles: Array<{ id: number; value: Fraction }>, next: number): TwoDozenStep[] | null => {
    if (tiles.length === 1) return isWhole(tiles[0]!.value, 24) ? [] : null;
    for (const a of tiles) {
      for (const b of tiles) {
        if (a === b) continue;
        for (const sign of MATH_SIGNS) {
          const value = combine(a.value, sign, b.value);
          if (!value) continue;
          const rest = search([...tiles.filter((t) => t !== a && t !== b), { id: next, value }], next + 1);
          if (rest) return [{ left: a.id, sign, right: b.id }, ...rest];
        }
      }
    }
    return null;
  };
  return { steps: search(numbers.map((n, id) => ({ id, value: fraction(n)! })), 4)! };
}

const numbersOf = (view: GameView) => (view.you!.attempt!.puzzle as TwoDozenPuzzle).numbers;

/** Starts at `from` and sends a right answer `seconds` later. */
async function play(userId: string, from: Date, seconds: number, ms = 0) {
  const started = await startToday(GAME, userId, from);
  return answerDay(GAME, userId, started.day, solve(numbersOf(started)), later(from, seconds, ms));
}

const view = (userId: string, now: Date) => loadGame(GAME, { id: userId }, "signed-in", now);

async function clearDays() {
  await prisma.gameDay.deleteMany({ where: { day: { gte: dayKeyToDate(shiftDayKey(FIRST_DAY, -40)), lte: dayKeyToDate(LAST_DAY) } } });
}

beforeAll(clearDays);
afterEach(async () => {
  env.GAMIFICATION_LEADERBOARDS = flag;
  await clearDays();
});
afterAll(async () => {
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
});

describe("the daily puzzle and its clock", () => {
  it("is the same for everybody, even when many people open it at once", async () => {
    const people = await Promise.all(Array.from({ length: 8 }, (_, i) => person(`Player ${i}`)));
    const views = await Promise.all(people.map((id) => startToday(GAME, id, time("2019-03-04", "10:00:00"))));
    expect(new Set(views.map((v) => JSON.stringify(v.you!.attempt!.puzzle))).size).toBe(1);
  });

  it("does not show the puzzle before the start, and starting again does not reset the clock", async () => {
    const id = await person("Ada Lovelace");
    const start = time("2019-03-04", "10:00:00");
    expect((await view(id, start)).you!.attempt).toBeNull();
    await startToday(GAME, id, start);
    const again = await startToday(GAME, id, later(start, 50));
    expect(again.you!.attempt).toMatchObject({ elapsedSeconds: 50, seconds: null, place: null });
    const done = await answerDay(GAME, id, "2019-03-04", solve(numbersOf(again)), later(start, 61, 900));
    expect(done).toMatchObject({ correct: true, reason: null, attempt: { seconds: 61, place: 1 } });
  });

  it("keeps the first right answer, counts wrong ones and ignores a time sent by the browser", async () => {
    const id = await person("Grace Hopper");
    const start = time("2019-03-04", "10:00:00");
    const started = await startToday(GAME, id, start);
    const wrong = await answerDay(GAME, id, started.day, { steps: [], seconds: 1 }, later(start, 10));
    expect(wrong).toMatchObject({ correct: false, reason: "Use all four numbers.", attempt: { seconds: null, wrongTries: 1 } });
    const right = { ...solve(numbersOf(started)), seconds: 1 };
    const [a, b] = await Promise.all([
      answerDay(GAME, id, started.day, right, later(start, 30)),
      answerDay(GAME, id, started.day, right, later(start, 30)),
    ]);
    expect([a.attempt.seconds, b.attempt.seconds]).toEqual([30, 30]);
    expect((await answerDay(GAME, id, started.day, right, later(start, 90))).attempt.seconds).toBe(30);
    const row = await prisma.gameAttempt.findFirstOrThrow({ where: { userId: id } });
    expect(row.answer).not.toHaveProperty("seconds");
    // The learner gets their own answer back, so the finished board can be drawn again.
    expect((await view(id, later(start, 95))).you!.attempt!.answer).toEqual(row.answer);
  });

  it("refuses an answer from someone who never started", async () => {
    const id = await person("No Start");
    await expect(answerDay(GAME, id, "2019-03-04", { steps: [] }, time("2019-03-04", "10:00:00"))).rejects.toMatchObject({ code: "GAME_NOT_STARTED" });
  });
});

describe("every game", () => {
  const SOLVERS: Record<GameId, (puzzle: unknown) => unknown> = {
    "two-dozen": (puzzle) => solve((puzzle as TwoDozenPuzzle).numbers),
    "sudoku-six": (puzzle) => ({ cells: solveSudokuSix((puzzle as SudokuSixPuzzle).givens, 1)[0] }),
    "cable-run": (puzzle) => ({ path: solveCableRun(puzzle as CableRunPuzzle) }),
  };

  it("runs the same daily round, with its own streak and its own winner", async () => {
    const [fast, slow] = [await person("Fast Player"), await person("Slow Player")];
    // A Monday, so every puzzle is an easy one.
    const start = time("2019-03-04", "10:00:00");
    for (const [index, gameId] of GAME_IDS.entries()) {
      for (const [id, seconds] of [[fast, 60], [slow, 60 + index]] as const) {
        const started = await startToday(gameId, id, start);
        const { puzzle } = started.you!.attempt!;
        expect(started.you!.streak.count).toBe(0);
        const result = await answerDay(gameId, id, started.day, SOLVERS[gameId](puzzle), later(start, seconds));
        expect(result).toMatchObject({ correct: true, attempt: { seconds }, game: { gameId, you: { streak: { count: 1 } } } });
      }
    }
    const nextDay = await loadHub({ id: slow }, "signed-in", time("2019-03-05", "10:00:00"));
    expect(nextDay.games.map((game) => [game.gameId, game.you!.wins])).toEqual([["two-dozen", 1], ["sudoku-six", 0], ["cable-run", 0]]);
  });
});

describe("the day change", () => {
  it("counts a puzzle started at 23:59 and solved at 00:01 for the day it started", async () => {
    const id = await person("Night Owl");
    const done = await play(id, time("2019-03-04", "23:59:00"), 120);
    expect(done.attempt).toMatchObject({ day: "2019-03-04", seconds: 120, place: 1 });
    // It is already the next day, whose puzzle is untouched.
    expect(done.game).toMatchObject({ day: "2019-03-05", you: { attempt: null, streak: { count: 1, solvedToday: false } } });
    const settled = await view(id, time("2019-03-05", "00:31:00"));
    expect(settled.boards!.lastWinners).toMatchObject({ day: "2019-03-04", winners: [{ name: "Night O.", seconds: 120, isYou: true }] });
    expect(settled.you!.wins).toBe(1);
  });

  it("closes the old puzzle 30 minutes after midnight", async () => {
    const id = await person("Too Late");
    const started = await startToday(GAME, id, time("2019-03-04", "23:59:00"));
    await expect(answerDay(GAME, id, "2019-03-04", solve(numbersOf(started)), time("2019-03-05", "00:30:00"))).rejects.toMatchObject({ code: "GAME_DAY_CLOSED" });
  });

  it("names no winner while late answers can still come in", async () => {
    const [slow, fast] = [await person("Slow Early"), await person("Fast Late")];
    await play(slow, time("2019-03-04", "12:00:00"), 100);
    const lateStart = time("2019-03-04", "23:59:30");
    await startToday(GAME, fast, lateStart);
    expect((await view(slow, time("2019-03-05", "00:00:10"))).boards!.lastWinners).toBeNull();
    await play(fast, lateStart, 60);
    const after = await view(slow, time("2019-03-05", "00:40:00"));
    expect(after.boards!.lastWinners!.winners.map((w) => w.name)).toEqual(["Fast L."]);
  });
});

describe("streaks", () => {
  const playDays = async (id: string, days: string[]) => {
    for (const day of days) await play(id, time(day, "09:00:00"), 40);
  };

  it("grow by one a day, wait for today, forgive one missed day and end at two", async () => {
    const id = await person("Streaky");
    await playDays(id, ["2019-03-04", "2019-03-05", "2019-03-06"]);
    expect((await view(id, time("2019-03-06", "20:00:00"))).you!.streak).toEqual({ count: 3, longest: 3, graceUsed: false, solvedToday: true });
    expect((await view(id, time("2019-03-07", "20:00:00"))).you!.streak).toMatchObject({ count: 3, solvedToday: false });
    // The 7th is missed and the 8th is played: the run goes on.
    await playDays(id, ["2019-03-08"]);
    expect((await view(id, time("2019-03-08", "20:00:00"))).you!.streak).toMatchObject({ count: 4, graceUsed: true });
    // Missing the 9th and 10th ends it, but the longest run stays.
    await playDays(id, ["2019-03-11"]);
    expect((await view(id, time("2019-03-11", "20:00:00"))).you!.streak).toMatchObject({ count: 1, longest: 4 });
  });

  it("need a solve: starting is not enough, and a study day is not touched", async () => {
    const id = await person("Only Started");
    await startToday(GAME, id, time("2019-03-04", "09:00:00"));
    expect((await view(id, time("2019-03-04", "10:00:00"))).you!.streak.count).toBe(0);
    await play(id, time("2019-03-05", "09:00:00"), 40);
    expect(await prisma.xpEntry.count({ where: { userId: id } })).toBe(0);
    expect(await prisma.dailyActivity.count({ where: { enrollment: { userId: id } } })).toBe(0);
  });
});

describe("winners", () => {
  const day = "2019-03-04";
  const nextDay = time("2019-03-05", "08:00:00");

  it("rank by whole seconds; equal times win together, wherever and whenever they played", async () => {
    const [ana, ben, cat] = [await person("Ana Silva"), await person("Ben Okoro"), await person("Cat Lee")];
    await play(ana, time(day, "01:00:00"), 42, 900);
    await play(ben, time(day, "22:00:00"), 42, 100);
    await play(cat, time(day, "12:00:00"), 43);
    const today = (await view(cat, time(day, "23:00:00"))).boards!.today;
    expect(today.map(({ name, rank, seconds, isYou }) => [name, rank, seconds, isYou])).toEqual([
      ["Ana S.", 1, 42, false],
      ["Ben O.", 1, 42, false],
      ["Cat L.", 3, 43, true],
    ]);
    const after = (await view(ana, nextDay)).boards!;
    expect(after.lastWinners!.winners.map((w) => w.name).sort()).toEqual(["Ana S.", "Ben O."]);
    expect((await view(ben, nextDay)).you!.wins).toBe(1);
    expect((await view(cat, nextDay)).you!.wins).toBe(0);
  });

  it("are settled once, however many people look first", async () => {
    const ids = [await person("One A"), await person("Two B")];
    for (const id of ids) await play(id, time(day, "09:00:00"), 50);
    await Promise.all(Array.from({ length: 6 }, (_, i) => view(ids[i % 2]!, nextDay)));
    expect(await prisma.gameWin.count({ where: { gameId: GAME, day: dayKeyToDate(day) } })).toBe(2);
  });

  it("add up to the all-time list", async () => {
    const [top, second] = [await person("Top Dog"), await person("Second Best")];
    for (const d of ["2019-03-04", "2019-03-05"]) {
      await play(top, time(d, "09:00:00"), 20);
      await play(second, time(d, "09:00:00"), 30);
    }
    await play(second, time("2019-03-06", "09:00:00"), 30);
    const boards = (await view(top, time("2019-03-07", "09:00:00"))).boards!;
    const mine = boards.allTime.filter((row) => ["Top D.", "Second B."].includes(row.name));
    expect(mine.map((row) => [row.name, row.wins])).toEqual([["Top D.", 2], ["Second B.", 1]]);
  });

  it("list only people who said yes, and tell the others their place privately", async () => {
    const [secret, hidden, open] = [await person("Secret Fast", { listed: false }), await person("Hidden Faster", { hidden: true }), await person("Open Slow")];
    await play(hidden, time(day, "09:00:00"), 10);
    const done = await play(secret, time(day, "09:00:00"), 15);
    await play(open, time(day, "09:00:00"), 60);
    expect(done.attempt.place).toBe(1);
    expect(done.game.you).toMatchObject({ listed: false, listName: "Secret F." });
    expect((await view(open, time(day, "10:00:00"))).boards!.today.map((row) => row.name)).toEqual(["Open S."]);
    expect((await view(hidden, time(day, "10:00:00"))).boards).toBeNull();
    expect((await view(open, nextDay)).boards!.lastWinners!.winners.map((row) => row.name)).toEqual(["Open S."]);
  });

  it("hide a name at once when its owner opts out, without giving the win to someone else", async () => {
    const [winner, runnerUp] = [await person("Win Ner"), await person("Runner Up")];
    await play(winner, time(day, "09:00:00"), 20);
    await play(runnerUp, time(day, "09:00:00"), 30);
    await view(runnerUp, nextDay);
    await prisma.user.update({ where: { id: winner }, data: { leaderboardOptIn: false } });
    const seen = await view(runnerUp, nextDay);
    expect(seen.boards!.lastWinners).toEqual({ day, winners: [] });
    expect(seen.boards!.allTime.map((row) => row.name)).not.toContain("Win N.");
    expect(seen.you!.wins).toBe(0);
    expect((await view(winner, nextDay)).you!.wins).toBe(1);
  });

  it("skip a solve no person could tap that fast, but keep its streak", async () => {
    const [bot, human] = [await person("Bot Bot"), await person("Human Being")];
    const done = await play(bot, time(day, "09:00:00"), 2);
    await play(human, time(day, "09:00:00"), 33);
    expect(done.attempt).toMatchObject({ seconds: 2, place: null });
    expect(done.game.you!.streak.count).toBe(1);
    expect((await view(human, nextDay)).boards!.lastWinners!.winners.map((row) => row.name)).toEqual(["Human B."]);
  });

  it("disappear when leaderboards are switched off", async () => {
    const id = await person("Flag Off");
    env.GAMIFICATION_LEADERBOARDS = false;
    expect((await view(id, time(day, "09:00:00"))).boards).toBeNull();
  });
});

describe("practice", () => {
  it("opens finished days only and saves nothing", async () => {
    const now = time("2019-03-10", "09:00:00");
    const old = await loadPractice(GAME, "2019-03-09", now);
    const numbers = (old.puzzle as TwoDozenPuzzle).numbers;
    expect(await checkPractice(GAME, "2019-03-09", solve(numbers), now)).toEqual({ correct: true, reason: null });
    expect(await checkPractice(GAME, "2019-03-09", {}, now)).toMatchObject({ correct: false });
    expect(await prisma.gameAttempt.count({ where: { gameId: GAME, day: dayKeyToDate("2019-03-09") } })).toBe(0);
    for (const day of ["2019-03-10", "2019-03-11", "2019-01-01"]) await expect(loadPractice(GAME, day, now)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe("/api/v1/games", () => {
  const url = `/api/v1/games/${GAME}`;

  it("lets visitors look without the puzzle or any names", async () => {
    const hub = await request(app).get("/api/v1/games");
    expect(hub.status).toBe(200);
    expect(hub.body.data.games[0]).toMatchObject({ gameId: GAME, access: "guest", you: null, boards: null });
    expect(JSON.stringify(hub.body)).not.toContain("numbers");
    expect((await request(app).post(`${url}/start`)).status).toBe(401);
  });

  it("does not give today's puzzle away through practice", async () => {
    const today = (await request(app).get(url)).body.data.day as string;
    expect((await request(app).get(`${url}/practice/${today}`)).status).toBe(404);
    expect((await request(app).get(`${url}/practice/${shiftDayKey(today, 1)}`)).status).toBe(404);
    expect((await request(app).get(`${url}/practice/not-a-day`)).status).toBe(400);
  });

  it("plays a whole round over HTTP", async () => {
    const auth = await authFor(await person("Http Player"));
    expect((await request(app).get(url).set(auth)).body.data.access).toBe("signed-in");
    const started = await request(app).post(`${url}/start`).set(auth);
    expect(started.status).toBe(200);
    const view = started.body.data as GameView;
    const wrong = await request(app).post(`${url}/days/${view.day}/answer`).set(auth).send({ answer: { steps: [] } });
    expect(wrong.body.data).toMatchObject({ correct: false, attempt: { wrongTries: 1 } });
    const right = await request(app).post(`${url}/days/${view.day}/answer`).set(auth).send({ answer: solve(numbersOf(view)) });
    expect(right.body.data).toMatchObject({ correct: true, game: { you: { streak: { count: 1, solvedToday: true } } } });
  });

  it("answers 400 for a game that does not exist", async () => {
    expect((await request(app).get("/api/v1/games/chess")).status).toBe(400);
  });
});
