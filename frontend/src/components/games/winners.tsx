import type { ReactNode } from "react";
import type { GameBoards } from "@/shared/api/games";
import { clockText, countText, dayText } from "@/lib/games/format";
import { cn } from "@/lib/utils";

/** Today's fastest, the last day's winner and the all-time winners of one game. */
export function Winners({ boards }: { boards: GameBoards }) {
  const { today, lastWinners, allTime } = boards;
  return (
    <div className="divide-y divide-border border border-border bg-card">
      <Board
        title={lastWinners ? `${lastWinners.winners.length > 1 ? "Winners" : "Winner"}, ${dayText(lastWinners.day)}` : "Last winner"}
        empty="No winner yet. The first one is named when today ends."
        rows={lastWinners?.winners.map((entry) => ({ ...entry, score: clockText(entry.seconds) })) ?? []}
        crowned
      />
      <Board
        title="Fastest today"
        empty="Nobody is on today's list yet."
        rows={today.map((entry) => ({ ...entry, score: clockText(entry.seconds) }))}
      />
      <Board
        title="Most days won"
        empty="Win a day to be the first name here."
        rows={allTime.map((entry) => ({ ...entry, score: countText(entry.wins, "win") }))}
      />
    </div>
  );
}

interface Row {
  rank: number;
  name: string;
  isYou: boolean;
  score: string;
}

function Board({ title, empty, rows, crowned = false }: { title: string; empty: ReactNode; rows: Row[]; crowned?: boolean }) {
  return (
    <section aria-label={title} className="p-5">
      <h2 className="text-lg tracking-[-0.01em]">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-1 text-base text-muted-foreground">{empty}</p>
      ) : (
        <ol className="mt-2 grid gap-1">
          {rows.map((row, index) => (
            <li key={index} className={cn("-mx-2 flex items-center gap-3 rounded-md px-2 py-1.5 text-base", row.isYou && "bg-secondary")}>
              <span
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold tabular-nums",
                  crowned || row.rank === 1 ? "bg-brand-yellow text-[#0a0f2c]" : "text-muted-foreground",
                )}
              >
                {row.rank}
              </span>
              <span className="min-w-0 flex-1 truncate font-bold">
                {row.name}
                {row.isYou ? <span className="font-normal text-muted-foreground"> (you)</span> : null}
              </span>
              <span className="shrink-0 tabular-nums">{row.score}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
