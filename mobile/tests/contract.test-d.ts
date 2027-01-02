// Checked by `pnpm typecheck`, never run. Each line fails to compile when the API's real answer no longer
// fits the shape the app reads (src/lib/api-types.ts).
import type { AudiobookListResponse, PublicAudiobook } from "../../server/src/shared/api/audiobooks";
import type { AuthSession } from "../../server/src/shared/api/auth";
import type { CourseOverview } from "../../server/src/shared/api/catalog";
import type { MenteeDashboardViewModel } from "../../server/src/shared/api/learner";
import type { GamesHubView } from "../../server/src/shared/api/games";
import type { GamificationSummary, LeaderboardHubView } from "../../server/src/shared/api/gamification";
import type { ChapterReaderView } from "../../server/src/shared/api/reader";
import type * as App from "../src/lib/api-types";

type Fits<Server extends App, App> = Server;

export type Checks = [
  Fits<AuthSession, App.AuthSession>,
  Fits<MenteeDashboardViewModel, App.Dashboard>,
  Fits<CourseOverview, App.CourseOverview>,
  Fits<{ lesson: ChapterReaderView }, App.ChapterDownload>,
  Fits<GamesHubView, { games: App.Game[] }>,
  Fits<GamificationSummary, App.Gamification>,
  Fits<LeaderboardHubView, App.Leaderboard>,
  Fits<AudiobookListResponse, { audiobooks: App.Audiobook[] }>,
  Fits<PublicAudiobook, App.Audiobook>,
];
