import { cn } from "@/lib/utils";

/**
 * Classic horizontal rating distribution breakdown (like App Store / Coursera)
 * grouping 1-to-10 scores into 3 instantly readable bands: 9-10, 7-8, and 1-6.
 */
export function ScoreSpread({
  bins,
  attentionBelow = 7,
}: {
  bins: number[];
  attentionBelow?: number;
}) {
  let strong = 0; // 9-10
  let good = 0; // attentionBelow..8 (7-8)
  let low = 0; // 1..(attentionBelow-1) (1-6)

  for (let i = 0; i < bins.length; i++) {
    const count = bins[i] ?? 0;
    const score = i + 1;
    if (score >= 9) strong += count;
    else if (score >= attentionBelow) good += count;
    else low += count;
  }

  const total = strong + good + low;
  const rows = [
    {
      label: "9 - 10",
      hint: "Strong",
      count: strong,
      barClass: "bg-primary",
    },
    {
      label: `${attentionBelow} - 8`,
      hint: "Good",
      count: good,
      barClass: "bg-primary/55",
    },
    {
      label: `1 - ${attentionBelow - 1}`,
      hint: "Needs work",
      count: low,
      barClass: "bg-red-500",
    },
  ];

  return (
    <div
      role="img"
      aria-label={`Score distribution: ${strong} rated 9 to 10, ${good} rated ${attentionBelow} to 8, ${low} rated below ${attentionBelow}`}
      className="space-y-2"
    >
      {rows.map((row) => {
        const pct = total > 0 ? Math.round((row.count / total) * 100) : 0;
        return (
          <div key={row.label} className="grid grid-cols-[3.5rem_1fr_4.5rem] items-center gap-3 text-xs">
            <span className="font-mono text-[11px] font-medium tabular-nums text-muted-foreground">
              {row.label}
            </span>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
              <div
                className={cn("h-full rounded-full transition-all", row.barClass)}
                style={{ width: row.count > 0 ? `${Math.max(4, pct)}%` : "0%" }}
              />
            </div>
            <span className="text-right tabular-nums text-muted-foreground">
              <strong className="font-semibold text-foreground">{row.count}</strong>{" "}
              <span className="text-[11px]">({pct}%)</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}
