// GENERATED from server/src/shared — do not edit here. Run `pnpm sync-shared` in server/.
import type { GameId } from "../games/catalog";

// Wire contract for the daily puzzle games. `puzzle` is typed per game in shared/games.

/** Who is asking. Only a signed-in learner with a verified email can play today's puzzle. */
export type GameAccess = "signed-in" | "guest" | "unverified";

export interface GameStreak {
  /** Days in a row, counting today once it is solved. */
  count: number;
  longest: number;
  /** One missed day was forgiven in this streak. */
  graceUsed: boolean;
  solvedToday: boolean;
}

export interface GameAttemptView {
  day: string;
  puzzle: unknown;
  /** Time on the server's clock since the puzzle was first shown. */
  elapsedSeconds: number;
  /** Final time in whole seconds; null while playing. */
  seconds: number | null;
  /** The learner's own right answer, so the finished board can be shown again. Null while playing. */
  answer: unknown;
  wrongTries: number;
  /** Where the time stands among everyone on today's list, whether or not the learner is on it. Null while playing, or when too fast to rank. */
  place: number | null;
}

export interface GameBoardEntry {
  /** Equal times share a rank. */
  rank: number;
  /** First name and last initial. */
  name: string;
  isYou: boolean;
  seconds: number;
}

export interface GameChampion {
  rank: number;
  name: string;
  isYou: boolean;
  /** Days won. */
  wins: number;
}

export interface GameBoards {
  /** Today's fastest, best first. It can still change until the day ends. */
  today: GameBoardEntry[];
  /** The last finished day; null when nobody has won it yet or it is still being counted. */
  lastWinners: { day: string; winners: GameBoardEntry[] } | null;
  /** Most daily wins ever. */
  allTime: GameChampion[];
}

export interface GameView {
  gameId: GameId;
  access: GameAccess;
  /** Today's puzzle day (UTC). */
  day: string;
  /** When the next puzzle opens. */
  nextPuzzleAt: string;
  /** Everyone who solved today's puzzle, listed or not. */
  solvedToday: number;
  /** The newest day that is open to practise. */
  practiceDay: string;
  /** Null for visitors. */
  you: {
    attempt: GameAttemptView | null;
    streak: GameStreak;
    wins: number;
    /** The learner allows their name on winners lists. */
    listed: boolean;
    /** The name others would see. */
    listName: string;
  } | null;
  /** Null for visitors, and for learners who hide game elements. */
  boards: GameBoards | null;
}

export interface GamesHubView {
  games: GameView[];
}

export interface GameAnswerResult {
  correct: boolean;
  /** Why a wrong answer is wrong. */
  reason: string | null;
  attempt: GameAttemptView;
  game: GameView;
}

export interface GamePracticeView {
  gameId: GameId;
  day: string;
  puzzle: unknown;
}

export interface GamePracticeResult {
  correct: boolean;
  reason: string | null;
}
