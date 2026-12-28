import type { Prisma } from "../../generated/prisma/index.js";
import { prisma } from "../../db/prisma.js";
import type { GameBoardEntry, GameBoards, GameChampion } from "../../shared/api/games.js";
import type { GameId } from "../../shared/games/catalog.js";
import { dateToDayKey, dayKeyToDate } from "../../shared/lib/local-date.js";
import { leaderboardName } from "../gamification/leaderboard.js";
import { isFinished } from "./days.js";
import { gameById } from "./registry.js";

// Daily winners and all-time winners, for every game. The fastest time wins; equal times (in whole
// seconds, so a slow connection matters less) win together. Privacy follows the course leaderboards:
// only learners who switched leaderboards on and show game elements are listed. No enrollment is
// needed, because the games are there to bring people back.
//
// A finished day is settled once, by whoever reads the game first. After that it is history.

const BOARD_SIZE = 10;

const LISTED = { leaderboardOptIn: true, gamificationHidden: false, suspendedAt: null } satisfies Prisma.UserWhereInput;

/** Shared ranks: 1, 1, 3. `rows` must already be in order. */
export function withRanks<T>(rows: readonly T[], value: (row: T) => number): Array<T & { rank: number }> {
  let rank = 0;
  return rows.map((row, index) => {
    if (index === 0 || value(row) !== value(rows[index - 1]!)) rank = index + 1;
    return { ...row, rank };
  });
}

/** Solves that count on a day's list: listed people, and not faster than a person can tap. */
function rankedWhere(gameId: GameId, day: string): Prisma.GameAttemptWhereInput {
  return { gameId, day: dayKeyToDate(day), seconds: { gte: gameById(gameId).minSeconds }, user: LISTED };
}

/** Writes the winners of every finished day that has none yet. */
export async function settleFinishedDays(gameId: GameId, now: Date): Promise<void> {
  const open = await prisma.gameDay.findMany({ where: { gameId, settledAt: null }, select: { day: true }, orderBy: { day: "asc" } });
  for (const { day: date } of open) {
    const day = dateToDayKey(date);
    if (!isFinished(day, now)) continue;
    await prisma.$transaction(async (tx) => {
      // The claim locks the row, so a second reader waits here and then finds the day settled.
      const claimed = await tx.gameDay.updateMany({ where: { gameId, day: date, settledAt: null }, data: { settledAt: now } });
      if (claimed.count === 0) return;
      const where = rankedWhere(gameId, day);
      const best = await tx.gameAttempt.findFirst({ where, orderBy: { seconds: "asc" }, select: { seconds: true } });
      if (best?.seconds == null) return;
      const seconds = best.seconds;
      const winners = await tx.gameAttempt.findMany({ where: { AND: [where, { seconds }] }, select: { userId: true } });
      await tx.gameWin.createMany({ data: winners.map(({ userId }) => ({ userId, gameId, day: date, seconds })) });
    });
  }
}

/** The place a time takes on the day's list: one more than the number of listed people who were faster. */
export async function placeForTime(gameId: GameId, day: string, seconds: number): Promise<number | null> {
  if (seconds < gameById(gameId).minSeconds) return null;
  return 1 + (await prisma.gameAttempt.count({ where: { AND: [rankedWhere(gameId, day), { seconds: { lt: seconds } }] } }));
}

export async function loadBoards(gameId: GameId, today: string, viewerId: string): Promise<GameBoards> {
  const [todayRows, lastDay, champions] = await Promise.all([
    prisma.gameAttempt.findMany({
      where: rankedWhere(gameId, today),
      orderBy: [{ seconds: "asc" }, { solvedAt: "asc" }],
      take: BOARD_SIZE,
      select: { userId: true, seconds: true, user: { select: { name: true } } },
    }),
    prisma.gameWin.findFirst({ where: { gameId, day: { lt: dayKeyToDate(today) } }, orderBy: { day: "desc" }, select: { day: true } }),
    prisma.gameWin.groupBy({
      by: ["userId"],
      where: { gameId, user: LISTED },
      _count: { userId: true },
      orderBy: [{ _count: { userId: "desc" } }, { userId: "asc" }],
      take: BOARD_SIZE,
    }),
  ]);

  const [lastWinners, championNames] = await Promise.all([
    lastDay
      ? prisma.gameWin.findMany({
          where: { gameId, day: lastDay.day, user: LISTED },
          orderBy: { userId: "asc" },
          take: BOARD_SIZE,
          select: { userId: true, seconds: true, user: { select: { name: true } } },
        })
      : [],
    prisma.user.findMany({ where: { id: { in: champions.map((row) => row.userId) } }, select: { id: true, name: true } }),
  ]);
  const names = new Map(championNames.map((user) => [user.id, user.name]));

  const entry = (row: { userId: string; seconds: number | null; user: { name: string | null }; rank: number }): GameBoardEntry => ({
    rank: row.rank,
    name: leaderboardName(row.user.name),
    isYou: row.userId === viewerId,
    seconds: row.seconds ?? 0,
  });
  const allTime: GameChampion[] = withRanks(champions, (row) => row._count.userId).map((row) => ({
    rank: row.rank,
    name: leaderboardName(names.get(row.userId) ?? null),
    isYou: row.userId === viewerId,
    wins: row._count.userId,
  }));

  return {
    today: withRanks(todayRows, (row) => row.seconds ?? 0).map(entry),
    lastWinners: lastDay ? { day: dateToDayKey(lastDay.day), winners: lastWinners.map((row) => entry({ ...row, rank: 1 })) } : null,
    allTime,
  };
}
