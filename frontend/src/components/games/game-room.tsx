"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Copy, Play, RefreshCw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { GAME_BOARDS } from "@/components/games/boards";
import { GameArt } from "@/components/games/game-art";
import { GameClock } from "@/components/games/game-clock";
import { StreakStrip } from "@/components/games/streak-strip";
import { useNow } from "@/components/games/use-now";
import { Winners } from "@/components/games/winners";
import { ApiError, apiFetch } from "@/lib/api-client";
import { celebrate } from "@/lib/celebrate";
import { clockText, countText, dayText, placeText, resultText, shiftDay, untilText } from "@/lib/games/format";
import { SITE_URL } from "@/lib/site";
import { playFeedback } from "@/lib/sound-feedback";
import { setGamificationPreferences } from "@/server/actions/gamification";
import type { GameAnswerResult, GameAttemptView, GamePracticeResult, GamePracticeView, GameView } from "@/shared/api/games";
import { cn } from "@/lib/utils";
import { GAMES, PRACTICE_DAYS, type GameInfo } from "@/shared/games/catalog";

// The room around every daily game: start, clock, answer, result, streak and winners. A game only
// brings its own board (components/games/boards.ts).

const NOT_SENT = "Your answer did not reach us. Check your connection and send it again.";

function problemText(error: unknown): string {
  return error instanceof ApiError && error.status < 500 ? error.message : NOT_SENT;
}

export function GameRoom({ initial, practice, signInHref }: { initial: GameView; practice: GamePracticeView | null; signInHref: string }) {
  const info = GAMES[initial.gameId];
  return (
    <div>
      <Link href="/puzzles" className="-ml-1 inline-flex min-h-11 items-center gap-1 text-base font-bold text-primary underline-offset-4 hover:underline">
        <ChevronLeft aria-hidden className="size-5" /> All puzzles
      </Link>
      {practice ? (
        <PracticeRoom key={practice.day} info={info} view={initial} practice={practice} signInHref={signInHref} />
      ) : (
        <TodayRoom info={info} initial={initial} />
      )}
    </div>
  );
}

function RoomLayout({ info, label, clock, main, side }: { info: GameInfo; label: string; clock?: React.ReactNode; main: React.ReactNode; side: React.ReactNode }) {
  return (
    <div className="mt-1 grid gap-8 lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] lg:gap-14">
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <div>
            <h1 className="text-[28px] leading-tight tracking-[-0.035em] sm:text-[34px]">{info.name}</h1>
            <p className="text-base text-muted-foreground">{label}</p>
          </div>
          {clock}
        </div>
        {main}
      </div>
      <aside className="grid min-w-0 content-start gap-6 lg:pt-2">{side}</aside>
    </div>
  );
}

function HowTo({ info }: { info: GameInfo }) {
  return (
    <ol className="grid list-decimal gap-1.5 pl-5 text-base marker:font-bold marker:text-primary">
      {info.howTo.map((step) => (
        <li key={step}>{step}</li>
      ))}
    </ol>
  );
}

function HowToFold({ info }: { info: GameInfo }) {
  return (
    <details className="border border-border bg-card px-5 py-3">
      <summary className="cursor-pointer text-base font-bold">How to play</summary>
      <div className="pt-3 pb-2">
        <HowTo info={info} />
      </div>
    </details>
  );
}

function Problem({ text, action }: { text: string; action?: React.ReactNode }) {
  return (
    <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 border-l-4 border-brand-yellow bg-secondary px-4 py-3 text-base">
      <span>{text}</span>
      {action}
    </div>
  );
}

// ---- Today's puzzle -------------------------------------------------------------

function TodayRoom({ info, initial }: { info: GameInfo; initial: GameView }) {
  const [view, setView] = useState(initial);
  // Kept apart from the view, because a puzzle finished just after midnight belongs to the day before.
  const [attempt, setAttempt] = useState<GameAttemptView | null>(initial.you?.attempt ?? null);
  const [problem, setProblem] = useState<string | null>(null);
  const [unsent, setUnsent] = useState<unknown>(null);
  const [pending, startTransition] = useTransition();
  const resultRef = useRef<HTMLDivElement>(null);
  const Board = GAME_BOARDS[info.id];
  const path = `/api/v1/games/${info.id}`;
  const solved = attempt !== null && attempt.seconds !== null;

  function start() {
    setProblem(null);
    startTransition(async () => {
      try {
        const next = await apiFetch<GameView>(`${path}/start`, { method: "POST" });
        setView(next);
        setAttempt(next.you?.attempt ?? null);
      } catch (error) {
        setProblem(error instanceof ApiError && error.status < 500 ? error.message : "The puzzle did not open. Check your connection and try again.");
      }
    });
  }

  function send(answer: unknown) {
    if (!attempt) return;
    setProblem(null);
    setUnsent(null);
    startTransition(async () => {
      try {
        const result = await apiFetch<GameAnswerResult>(`${path}/days/${attempt.day}/answer`, { method: "POST", json: { answer } });
        setView(result.game);
        setAttempt(result.attempt);
        if (result.correct) {
          celebrate("medium", resultRef.current);
          resultRef.current?.focus({ preventScroll: true });
        } else {
          playFeedback("error");
          setProblem(result.reason);
        }
      } catch (error) {
        setProblem(problemText(error));
        if (!(error instanceof ApiError) || error.status >= 500) setUnsent(answer);
      }
    });
  }

  function openNext() {
    startTransition(async () => {
      try {
        const next = await apiFetch<GameView>(path);
        setView(next);
        setAttempt(next.you?.attempt ?? null);
        setProblem(null);
      } catch (error) {
        setProblem(problemText(error));
      }
    });
  }

  function join() {
    startTransition(async () => {
      try {
        await setGamificationPreferences({ leaderboardOptIn: true });
        setView(await apiFetch<GameView>(path));
      } catch {
        setProblem("Your choice was not saved. Try again.");
      }
    });
  }

  const you = view.you;
  return (
    <RoomLayout
      info={info}
      label={dayText(attempt?.day ?? view.day)}
      clock={attempt ? <GameClock key={`${attempt.day}-${attempt.elapsedSeconds}`} startSeconds={attempt.elapsedSeconds} finalSeconds={attempt.seconds} /> : null}
      main={
        <>
          {attempt ? (
            <Board key={attempt.day} puzzle={attempt.puzzle} answer={attempt.answer} locked={pending || solved} solved={solved} onAnswer={send} />
          ) : (
            <div className="border border-border bg-card p-6">
              <div className="flex flex-col items-start gap-5 sm:flex-row">
                <GameArt gameId={info.id} />
                <div className="min-w-0">
                  <p className="mb-3 text-lg font-bold">{info.tagline}</p>
                  <HowTo info={info} />
                </div>
              </div>
              <Button size="lg" className="mt-6 w-full" disabled={pending} onClick={start}>
                <Play aria-hidden /> Start today&apos;s puzzle
              </Button>
              <p className="mt-3 text-center text-sm text-muted-foreground">The clock starts when you see the puzzle, and it does not stop if you leave.</p>
            </div>
          )}
          {problem ? (
            <Problem
              text={problem}
              action={
                unsent !== null ? (
                  <Button size="sm" disabled={pending} onClick={() => send(unsent)}>
                    <RefreshCw aria-hidden /> Send again
                  </Button>
                ) : null
              }
            />
          ) : null}
          <div ref={resultRef} tabIndex={-1} className="outline-none">
            {solved && you ? <Result info={info} view={view} you={you} attempt={attempt} pending={pending} onJoin={join} onNext={openNext} /> : null}
          </div>
        </>
      }
      side={
        <>
          {you ? <StreakStrip streak={you.streak} wins={you.wins} /> : null}
          {view.boards ? <Winners boards={view.boards} /> : null}
          {attempt ? <HowToFold info={info} /> : null}
          <p className="text-base text-muted-foreground">
            Want more?{" "}
            <Link className="font-bold text-primary underline underline-offset-4" href={`/puzzles/${info.id}?day=${view.practiceDay}`}>
              Practise earlier puzzles
            </Link>
          </p>
        </>
      }
    />
  );
}

function Result({
  info,
  view,
  you,
  attempt,
  pending,
  onJoin,
  onNext,
}: {
  info: GameInfo;
  view: GameView;
  you: NonNullable<GameView["you"]>;
  attempt: GameAttemptView;
  pending: boolean;
  onJoin: () => void;
  onNext: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const now = useNow();
  const seconds = attempt.seconds ?? 0;
  const opensAt = attempt.day === view.day ? view.nextPuzzleAt : null;
  const left = opensAt && now !== null ? untilText(opensAt, now) : null;
  const ready = opensAt === null || (now !== null && left === null);

  async function copy() {
    const text = resultText({ name: info.name, day: attempt.day, seconds, streak: you.streak.count, url: `${SITE_URL}/puzzles/${info.id}` });
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section aria-label="Your result" className="mt-5 border-2 border-foreground bg-card p-5">
      <p className="font-heading text-2xl tracking-[-0.02em]">Solved in {clockText(seconds)}</p>
      <p className="mt-1 text-base text-muted-foreground">
        {[
          attempt.place === null
            ? "Too quick to rank, but it counts for your streak."
            : view.boards
              ? you.listed
                ? `${placeText(attempt.place)} on the list so far.`
                : `That time would be ${placeText(attempt.place)} on the list.`
              : null,
          you.streak.count > 1 ? `${countText(you.streak.count, "day")} in a row.` : null,
        ]
          .filter(Boolean)
          .join(" ")}
      </p>
      {view.boards && !you.listed ? (
        <div className="mt-4 bg-secondary p-4">
          <p className="text-base">
            Only listed players can win the day. Others would see you as <strong>{you.listName}</strong>, here and on the course leaderboards. You can leave any time in your profile settings.
          </p>
          <Button size="sm" className="mt-3" disabled={pending} onClick={onJoin}>
            Put me on the list
          </Button>
        </div>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {ready ? (
          <Button size="sm" disabled={pending} onClick={onNext}>
            Open the new puzzle
          </Button>
        ) : null}
        <Button size="sm" variant="outline" onClick={copy}>
          <Copy aria-hidden /> <span role="status">{copied ? "Copied" : "Copy my result"}</span>
        </Button>
        {left && opensAt ? (
          <p className="text-base text-muted-foreground">
            Next puzzle in {left}, at {new Date(opensAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} your time.
          </p>
        ) : null}
      </div>
    </section>
  );
}

// ---- Earlier puzzles ------------------------------------------------------------

function PracticeRoom({ info, view, practice, signInHref }: { info: GameInfo; view: GameView; practice: GamePracticeView; signInHref: string }) {
  const [solved, setSolved] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [unsent, setUnsent] = useState<unknown>(null);
  const [pending, startTransition] = useTransition();
  const resultRef = useRef<HTMLDivElement>(null);
  const Board = GAME_BOARDS[info.id];
  const signedIn = view.access === "signed-in";
  const older = practice.day > shiftDay(view.practiceDay, 1 - PRACTICE_DAYS) ? shiftDay(practice.day, -1) : null;
  const newer = practice.day < view.practiceDay ? shiftDay(practice.day, 1) : null;

  function send(answer: unknown) {
    setProblem(null);
    setUnsent(null);
    startTransition(async () => {
      try {
        const result = await apiFetch<GamePracticeResult>(`/api/v1/games/${info.id}/practice/${practice.day}/check`, { method: "POST", json: { answer } });
        if (result.correct) {
          setSolved(true);
          celebrate("small", resultRef.current);
        } else {
          playFeedback("error");
          setProblem(result.reason);
        }
      } catch (error) {
        setProblem(problemText(error));
        if (!(error instanceof ApiError) || error.status >= 500) setUnsent(answer);
      }
    });
  }

  const dayLink = (day: string) => `/puzzles/${info.id}?day=${day}`;
  const linkStyle = cn(buttonVariants({ variant: "outline", size: "sm" }));
  return (
    <RoomLayout
      info={info}
      label={`Practice: ${dayText(practice.day)}. No clock, and it does not count.`}
      main={
        <>
          <Board puzzle={practice.puzzle} answer={null} locked={pending || solved} solved={solved} onAnswer={send} />
          {problem ? (
            <Problem
              text={problem}
              action={
                unsent !== null ? (
                  <Button size="sm" disabled={pending} onClick={() => send(unsent)}>
                    <RefreshCw aria-hidden /> Send again
                  </Button>
                ) : null
              }
            />
          ) : null}
          <div ref={resultRef} role="status">
            {solved ? <p className="mt-5 border-2 border-foreground bg-card p-5 font-heading text-2xl tracking-[-0.02em]">Solved. Well done.</p> : null}
          </div>
          <nav aria-label="Earlier puzzles" className="mt-5 flex flex-wrap gap-3">
            {older ? (
              <Link href={dayLink(older)} className={linkStyle}>
                <ChevronLeft aria-hidden /> {dayText(older)}
              </Link>
            ) : null}
            {newer ? (
              <Link href={dayLink(newer)} className={linkStyle}>
                {dayText(newer)} <ChevronRight aria-hidden />
              </Link>
            ) : null}
          </nav>
        </>
      }
      side={
        <>
          <div className="border-2 border-primary bg-card p-5">
            <h2 className="text-xl tracking-[-0.02em]">Today&apos;s puzzle is waiting</h2>
            <p className="mt-1 text-base text-muted-foreground">
              {view.access === "guest"
                ? "Sign in to play it on the clock, keep a daily streak and try to win the day."
                : view.access === "unverified"
                  ? "Confirm your email address to play it on the clock, keep a daily streak and try to win the day."
                  : "Play it on the clock, keep your streak and try to win the day."}
            </p>
            <Link href={signedIn ? `/puzzles/${info.id}` : signInHref} className={buttonVariants({ className: "mt-4" })}>
              {signedIn ? "Play today's puzzle" : view.access === "guest" ? "Sign in to play" : "Confirm my email"}
            </Link>
          </div>
          <div className="border border-border bg-card p-5">
            <h2 className="mb-2 text-lg tracking-[-0.01em]">How to play</h2>
            <HowTo info={info} />
          </div>
        </>
      }
    />
  );
}
