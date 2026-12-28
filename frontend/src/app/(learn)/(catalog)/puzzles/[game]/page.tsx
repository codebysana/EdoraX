import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AreaPage } from "@/components/areas/area-page";
import { GameRoom } from "@/components/games/game-room";
import { serverApiFetch, serverApiFetchOrNotFound } from "@/lib/api-server";
import { isDay } from "@/lib/games/format";
import { SITE_SHARE_IMAGE } from "@/lib/site";
import type { GamePracticeView, GameView } from "@/shared/api/games";
import { GAMES, isGameId } from "@/shared/games/catalog";

type Props = { params: Promise<{ game: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { game } = await params;
  if (!isGameId(game)) return {};
  const info = GAMES[game];
  return {
    title: `${info.name}, a daily puzzle game`,
    description: `${info.tagline} A new puzzle every day, the same for everyone, with streaks and a daily winner.`,
    alternates: { canonical: `/puzzles/${info.id}` },
    openGraph: { title: `${info.name} on Edorax`, url: `/puzzles/${info.id}`, images: [SITE_SHARE_IMAGE] },
  };
}

// Today's puzzle for a signed-in learner; an earlier one for visitors, or when ?day= asks for it.
export default async function GamePage({ params, searchParams }: Props) {
  const { game } = await params;
  if (!isGameId(game)) notFound();
  const { day } = await searchParams;
  if (day !== undefined && (typeof day !== "string" || !isDay(day))) notFound();

  const view = await serverApiFetch<GameView>(`/api/v1/games/${game}`);
  const practiceDay = day ?? (view.access === "signed-in" ? null : view.practiceDay);
  const practice = practiceDay ? await serverApiFetchOrNotFound<GamePracticeView>(`/api/v1/games/${game}/practice/${encodeURIComponent(practiceDay)}`) : null;
  const signInHref = view.access === "unverified" ? "/verify-email" : `/login?redirectTo=${encodeURIComponent(`/puzzles/${game}`)}`;

  return (
    <AreaPage>
      <GameRoom initial={view} practice={practice} signInHref={signInHref} />
    </AreaPage>
  );
}
