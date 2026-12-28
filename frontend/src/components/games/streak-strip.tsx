import type { GameStreak } from "@/shared/api/games";
import { cn } from "@/lib/utils";

/** The learner's own numbers for one game: streak now, best streak, days won. */
export function StreakStrip({ streak, wins }: { streak: GameStreak; wins: number }) {
  const facts = [
    { label: "Day streak", value: streak.count, lit: streak.solvedToday },
    { label: "Best streak", value: streak.longest, lit: false },
    { label: "Days won", value: wins, lit: false },
  ];
  return (
    <div>
      <dl className="grid grid-cols-3 divide-x divide-border border border-border bg-card">
        {facts.map((fact) => (
          <div key={fact.label} className={cn("flex flex-col-reverse px-3 py-3 text-center", fact.lit && "bg-brand-yellow text-[#0a0f2c]")}>
            <dt className={cn("text-sm", !fact.lit && "text-muted-foreground")}>{fact.label}</dt>
            <dd className="font-heading text-2xl tabular-nums">{fact.value}</dd>
          </div>
        ))}
      </dl>
      {streak.graceUsed ? (
        <p className="mt-2 text-sm text-muted-foreground">One missed day is already forgiven in this streak.</p>
      ) : null}
    </div>
  );
}
