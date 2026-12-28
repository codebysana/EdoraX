import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Flame } from "lucide-react";
import { AreaHero, AreaPage, AreaSection } from "@/components/areas/area-page";
import { GameArt } from "@/components/games/game-art";
import { serverApiFetch } from "@/lib/api-server";
import { clockText, countText, dayText } from "@/lib/games/format";
import { areaById } from "@/lib/learn-areas";
import { SITE_SHARE_IMAGE } from "@/lib/site";
import type { GameView, GamesHubView } from "@/shared/api/games";
import { GAMES } from "@/shared/games/catalog";

export const metadata: Metadata = {
  title: "Daily puzzle games",
  description: "Free puzzle games with a new puzzle every day, the same for everyone. Keep a streak in each game and be the fastest to win the day.",
  alternates: { canonical: "/puzzles" },
  openGraph: { title: "Daily puzzle games on Edorax", url: "/puzzles", images: [SITE_SHARE_IMAGE] },
};

const RULES = [
  ["One puzzle a day", "Everyone gets the same one. It changes at midnight UTC, which is 5 AM in Pakistan."],
  ["The fastest time wins the day", "The clock starts when you open the puzzle. Equal times share the win."],
  ["A streak for every game", "Solve it each day to grow it. One missed day is forgiven."],
  ["Your name is your choice", "Winners lists show only people who joined them, by first name and last initial."],
] as const;

export default async function PuzzlesPage() {
  const { games } = await serverApiFetch<GamesHubView>("/api/v1/games");
  return (
    <AreaPage>
      <AreaHero
        eyebrow="Puzzles"
        title="Daily puzzles"
        status={areaById("puzzles").status}
        mood="wink"
        intro="A few minutes of thinking, new every day. Solve it, keep your streak, and see if anyone in the world was faster."
      />

      <ul className="mt-9 grid gap-5 lg:grid-cols-2">
        {games.map((game) => (
          <GameCard key={game.gameId} game={game} />
        ))}
      </ul>

      <AreaSection id="rules" title="How the days work">
        <dl className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
          {RULES.map(([title, body]) => (
            <div key={title} className="border-t-2 border-foreground pt-3">
              <dt className="text-lg font-bold">{title}</dt>
              <dd className="text-base text-muted-foreground">{body}</dd>
            </div>
          ))}
        </dl>
      </AreaSection>
    </AreaPage>
  );
}

function GameCard({ game }: { game: GameView }) {
  const info = GAMES[game.gameId];
  const attempt = game.you?.attempt;
  const streak = game.you?.streak.count ?? 0;
  const last = game.boards?.lastWinners;
  const action = !game.you ? "Try a puzzle" : attempt?.seconds != null ? "See today's list" : attempt ? "Carry on, the clock is running" : "Play today's puzzle";
  return (
    <li>
      <Link
        href={`/puzzles/${info.id}`}
        className="group flex h-full gap-5 border border-border bg-card p-5 outline-none transition-colors hover:border-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus sm:p-6"
      >
        <GameArt gameId={info.id} className="size-20 sm:size-32" />
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 className="text-2xl tracking-[-0.02em]">{info.name}</h2>
          <p className="mt-1 text-base text-muted-foreground">{info.tagline}</p>
          <div className="mt-3 grid gap-1 text-base">
            {attempt?.seconds != null ? <p className="font-bold text-ok">Solved today in {clockText(attempt.seconds)}</p> : null}
            {streak > 0 ? (
              <p className="flex items-center gap-1.5 font-bold">
                <Flame aria-hidden className="size-5 fill-brand-yellow" /> {countText(streak, "day")} in a row
              </p>
            ) : null}
            {last ? (
              <p className="text-muted-foreground">
                {dayText(last.day)}: won by {last.winners.map((winner) => winner.name).join(", ")} in {clockText(last.winners[0]!.seconds)}
              </p>
            ) : null}
            {game.solvedToday > 0 ? <p className="text-muted-foreground">{countText(game.solvedToday, "person has", "people have")} solved it today</p> : null}
          </div>
          <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-base font-bold text-primary">
            {action}
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </span>
        </div>
      </Link>
    </li>
  );
}
