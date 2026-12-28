import { randomInt } from "node:crypto";
import type { Prisma } from "../../generated/prisma/index.js";
import { prisma } from "../../db/prisma.js";
import type {
  GameAccess,
  GameAnswerResult,
  GameAttemptView,
  GamePracticeResult,
  GamePracticeView,
  GameStreak,
  GameView,
  GamesHubView,
} from "../../shared/api/games.js";
import { GAME_IDS, type GameId } from "../../shared/games/catalog.js";
import { dateToDayKey, dayKeyToDate, shiftDayKey } from "../../shared/lib/local-date.js";
import { computeLongestStreak, computeStreak } from "../../shared/lib/streak.js";
import { ConflictError, NotFoundError } from "../../utils/errors.js";
import { gamificationFeatures } from "../gamification/flags.js";
import { leaderboardName } from "../gamification/leaderboard.js";
import { acceptsAnswers, canPractise, lastFinishedDay, nextPuzzleAt, puzzleDay } from "./days.js";
import { gameById } from "./registry.js";
import { loadBoards, placeForTime, settleFinishedDays } from "./standings.js";

// The daily loop every game shares: one puzzle a day, one try per learner on the server's clock,
// a streak, and old puzzles to practise. The browser never sends a time or a score.
//
// Game solves stay out of DailyActivity and the XP ledger on purpose: a puzzle is fun, not study,
// and must not keep a study streak alive or move the XP leagues.

/** Puzzles from this many days back do not come again. */
const NO_REPEAT_DAYS = 90;

export type Player = { id: string } | null;

/** The day's puzzle, made and stored on first use. Two first requests at once end up with the same one. */
async function puzzleFor(gameId: GameId, day: string): Promise<unknown> {
  const key = { gameId, day: dayKeyToDate(day) };
  const stored = await prisma.gameDay.findUnique({ where: { gameId_day: key }, select: { puzzle: true } });
  if (stored) return stored.puzzle;

  const near = await prisma.gameDay.findMany({
    where: { gameId, day: { gte: dayKeyToDate(shiftDayKey(day, -NO_REPEAT_DAYS)), lte: dayKeyToDate(shiftDayKey(day, NO_REPEAT_DAYS)) } },
    select: { puzzleKey: true },
  });
  const made = gameById(gameId).make({ day, avoid: new Set(near.map((row) => row.puzzleKey)), random: (max) => randomInt(max) });
  await prisma.gameDay.createMany({
    data: [{ ...key, puzzle: made.puzzle as Prisma.InputJsonValue, puzzleKey: made.key }],
    skipDuplicates: true,
  });
  return (await prisma.gameDay.findUniqueOrThrow({ where: { gameId_day: key }, select: { puzzle: true } })).puzzle;
}

const ATTEMPT_FIELDS = { startedAt: true, seconds: true, wrongTries: true, answer: true } as const;
type AttemptRow = { startedAt: Date; seconds: number | null; wrongTries: number; answer: unknown };

async function attemptView(gameId: GameId, day: string, puzzle: unknown, row: AttemptRow, now: Date): Promise<GameAttemptView> {
  return {
    day,
    puzzle,
    elapsedSeconds: row.seconds ?? secondsBetween(row.startedAt, now),
    seconds: row.seconds,
    answer: row.answer ?? null,
    wrongTries: row.wrongTries,
    place: row.seconds === null ? null : await placeForTime(gameId, day, row.seconds),
  };
}

function secondsBetween(from: Date, to: Date): number {
  return Math.max(0, Math.floor((to.getTime() - from.getTime()) / 1000));
}

/** Days solved in a row, by puzzle day. One missed day is forgiven per streak, as for study streaks. */
async function loadStreak(gameId: GameId, userId: string, today: string): Promise<GameStreak> {
  const solved = await prisma.gameAttempt.findMany({ where: { userId, gameId, seconds: { not: null } }, select: { day: true } });
  const days = solved.map((row) => dateToDayKey(row.day));
  const { count, graceUsed } = computeStreak(days, today);
  return { count, graceUsed, longest: computeLongestStreak(days, { currentStreak: count }), solvedToday: days.includes(today) };
}

async function loadYou(gameId: GameId, userId: string, today: string, now: Date) {
  const [user, row, streak, wins] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, leaderboardOptIn: true, gamificationHidden: true } }),
    prisma.gameAttempt.findUnique({
      where: { userId_gameId_day: { userId, gameId, day: dayKeyToDate(today) } },
      select: ATTEMPT_FIELDS,
    }),
    loadStreak(gameId, userId, today),
    prisma.gameWin.count({ where: { userId, gameId } }),
  ]);
  return {
    hidden: user.gamificationHidden,
    you: {
      attempt: row ? await attemptView(gameId, today, await puzzleFor(gameId, today), row, now) : null,
      streak,
      wins,
      listed: user.leaderboardOptIn && !user.gamificationHidden,
      listName: leaderboardName(user.name),
    },
  };
}

export async function loadGame(gameId: GameId, player: Player, access: GameAccess, now: Date = new Date()): Promise<GameView> {
  await settleFinishedDays(gameId, now);
  const day = puzzleDay(now);
  const [solvedToday, mine] = await Promise.all([
    prisma.gameAttempt.count({ where: { gameId, day: dayKeyToDate(day), seconds: { not: null } } }),
    player && access === "signed-in" ? loadYou(gameId, player.id, day, now) : null,
  ]);
  const showBoards = mine !== null && !mine.hidden && gamificationFeatures().leaderboards;
  return {
    gameId,
    access,
    day,
    nextPuzzleAt: nextPuzzleAt(day).toISOString(),
    solvedToday,
    practiceDay: lastFinishedDay(now),
    you: mine?.you ?? null,
    boards: showBoards ? await loadBoards(gameId, day, player!.id) : null,
  };
}

export async function loadHub(player: Player, access: GameAccess, now: Date = new Date()): Promise<GamesHubView> {
  return { games: await Promise.all(GAME_IDS.map((id) => loadGame(id, player, access, now))) };
}

/** Shows today's puzzle and starts the clock. Asking again shows the same puzzle on the same clock. */
export async function startToday(gameId: GameId, userId: string, now: Date = new Date()): Promise<GameView> {
  const day = puzzleDay(now);
  await puzzleFor(gameId, day);
  await prisma.gameAttempt.createMany({ data: [{ userId, gameId, day: dayKeyToDate(day), startedAt: now }], skipDuplicates: true });
  return loadGame(gameId, { id: userId }, "signed-in", now);
}

/** Checks an answer. The first right one stops the clock for good. */
export async function answerDay(gameId: GameId, userId: string, day: string, answer: unknown, now: Date = new Date()): Promise<GameAnswerResult> {
  const key = { userId, gameId, day: dayKeyToDate(day) };
  const attempt = await prisma.gameAttempt.findUnique({ where: { userId_gameId_day: key }, select: ATTEMPT_FIELDS });
  if (!attempt) throw new ConflictError("Start the puzzle first.", "GAME_NOT_STARTED");

  const puzzle = await puzzleFor(gameId, day);
  let reason: string | null = null;
  if (attempt.seconds === null) {
    if (!acceptsAnswers(day, now)) throw new ConflictError("This puzzle has closed. A new one is ready.", "GAME_DAY_CLOSED");
    const result = gameById(gameId).check(puzzle, answer);
    // `solvedAt: null` in both filters keeps the first right answer when two arrive together.
    if (result.ok) {
      await prisma.gameAttempt.updateMany({
        where: { ...key, solvedAt: null },
        data: { solvedAt: now, seconds: secondsBetween(attempt.startedAt, now), answer: result.answer as Prisma.InputJsonValue },
      });
    } else {
      reason = result.reason;
      await prisma.gameAttempt.updateMany({ where: { ...key, solvedAt: null }, data: { wrongTries: { increment: 1 } } });
    }
  }

  const row = await prisma.gameAttempt.findUniqueOrThrow({ where: { userId_gameId_day: key }, select: ATTEMPT_FIELDS });
  return {
    correct: row.seconds !== null,
    reason: row.seconds !== null ? null : reason,
    attempt: await attemptView(gameId, day, puzzle, row, now),
    game: await loadGame(gameId, { id: userId }, "signed-in", now),
  };
}

function assertPractice(day: string, now: Date) {
  if (!canPractise(day, now)) throw new NotFoundError("This puzzle is not open to practise.");
}

/** An old puzzle, open to everyone. Nothing is saved, so it never touches a streak or a winners list. */
export async function loadPractice(gameId: GameId, day: string, now: Date = new Date()): Promise<GamePracticeView> {
  assertPractice(day, now);
  return { gameId, day, puzzle: await puzzleFor(gameId, day) };
}

export async function checkPractice(gameId: GameId, day: string, answer: unknown, now: Date = new Date()): Promise<GamePracticeResult> {
  assertPractice(day, now);
  const result = gameById(gameId).check(await puzzleFor(gameId, day), answer);
  return { correct: result.ok, reason: result.ok ? null : result.reason };
}
