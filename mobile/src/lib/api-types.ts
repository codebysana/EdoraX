// The parts of the API's answers that the app reads. The full contract lives in server/src/shared/api.
// tests/contract.test-d.ts fails the type check when the two drift apart.

export type SessionUser = { id: string; email: string; name: string | null };

export type AuthSession = { user: SessionUser; session: { token: string; expiresAt: string } };

export type CourseState =
  | "PAYMENT_REQUIRED"
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "NEEDS_REVISION"
  | "AWAITING_REVIEW"
  | "COMPLETED"
  | "DROPPED";

export type DashboardCourse = {
  id: string;
  slug: string;
  title: string;
  coverUrl: string | null;
  state: CourseState;
  percentComplete: number;
  chaptersCompleted: number;
  chaptersTotal: number;
  currentModule: string | null;
  targetChapter: { title: string; slug: string } | null;
  href: string;
  actionLabel: string;
};

export type Dashboard = {
  learner: { name: string };
  courses: DashboardCourse[];
  habit: { streakCount: number };
  overview: { chaptersCompleted: number; weekSeconds: number };
  /** The last seven days, oldest first. */
  activity: { week: { day: string; seconds: number }[] };
  gamification: Gamification;
};

/** A part the server or the learner has switched off comes back as null. */
export type Gamification = {
  hidden: boolean;
  xp: { total: number; thisWeek: number } | null;
  level: { level: number; toNext: number; percent: number } | null;
  career: { title: string; nextTitle: string | null; tierIndex: number; totalTiers: number; percent: number; requiredForNext: { courses: number; minScore: number } | null } | null;
};

export type BoardCategory = "weekly_xp" | "all_time_xp" | "streak";

export type BoardEntry = { rank: number; name: string; score: number; isYou: boolean };

export type League = {
  tier: string;
  nextTier: string | null;
  rank: number;
  groupSize: number;
  promotionZone: number;
  goal: number;
  goalMet: boolean;
};

export type Leaderboard =
  | { status: "disabled" | "opt_in_required" }
  | { status: "unavailable"; reason: "organization_disabled" | "not_active" | "no_courses" }
  | { status: "ready"; metricLabel: string; groupSize: number; you: { rank: number; score: number }; entries: BoardEntry[]; league: League | null };

export type Highlight = {
  id: string;
  color: "YELLOW" | "GREEN" | "BLUE" | "PINK";
  quote: string;
  note: string | null;
  createdAt: string;
  chapterTitle: string;
  chapterSlug: string;
  courseSlug: string;
  courseTitle: string;
};

export type Game = {
  gameId: "two-dozen" | "sudoku-six" | "cable-run";
  solvedToday: number;
  you: { attempt: { seconds: number | null } | null; streak: { count: number } } | null;
};

export type VoiceSession = {
  id: string;
  mode: "scenario" | "interview" | "exercise" | "learn-new" | "recall";
  status: "ACTIVE" | "FINISHED" | "ABANDONED";
  title: string;
  turnCount: number;
  startedAt: string;
  summary: object | null;
};

export type SyllabusChapter = {
  id: string;
  slug: string;
  title: string;
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
  locked?: boolean;
  unlocksAfter?: string | null;
};

export type SyllabusModule = {
  id: string;
  order: number;
  title: string;
  chapters: SyllabusChapter[];
  completedCount: number;
};

export type CourseOverview = {
  course: { slug: string; title: string; description: string | null; coverUrl: string | null; estimatedHours: number | null };
  access: "active" | "payment_required" | "none";
  enrollment: { percentComplete: number; chaptersCompleted: number } | null;
  track: { variantSlug: string } | null;
  syllabus: { modules: SyllabusModule[]; chapterCount: number; continueHref: string | null } | null;
};

/** The part of a downloaded lesson the app keeps. No content means the lesson is not open yet. */
export type ChapterDownload = { lesson: { content: { source: string } | null } };

/** A book made to be heard. `src` is a path on the website that plays without signing in. */
export type Audiobook = {
  slug: string;
  title: string;
  description: string | null;
  authorName: string;
  category: string;
  totalSeconds: number;
  tracks: { id: string; title: string; position: number; durationSeconds: number; bytes: number; src: string }[];
};
