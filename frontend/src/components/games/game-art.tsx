import type { GameId } from "@/shared/games/catalog";
import { cn } from "@/lib/utils";

// A small picture per game, drawn from its own pieces. It never shows a real puzzle.

const INK = "#0a0f2c";

function TwoDozenArt() {
  return (
    <>
      {[
        [8, 8],
        [52, 8],
        [8, 52],
        [52, 52],
      ].map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="40" height="40" rx="6" className="fill-primary" />
      ))}
      <circle cx="72" cy="72" r="15" className="fill-brand-yellow" />
      <text x="72" y="77.5" textAnchor="middle" className="font-heading" fontSize="15" fontWeight="700" fill={INK}>
        24
      </text>
    </>
  );
}

function SudokuSixArt() {
  const numbers: [number, number, number][] = [[0, 0, 5], [2, 0, 1], [1, 1, 3], [0, 2, 6], [2, 3, 2]];
  return (
    <>
      <rect x="8" y="8" width="84" height="84" className="fill-primary" />
      <rect x="36" y="50" width="28" height="21" className="fill-brand-yellow" />
      {numbers.map(([column, row, n]) => (
        <text key={`${column}-${row}`} x={22 + column * 28} y={24 + row * 21} textAnchor="middle" fontSize="16" fontWeight="700" className="fill-primary-foreground font-heading">
          {n}
        </text>
      ))}
      <path d="M36 8V92M64 8V92M8 29H92M8 71H92" strokeWidth="1.5" className="stroke-primary-foreground/50" />
      <path d="M8 50H92" strokeWidth="4" className="stroke-primary-foreground" />
    </>
  );
}

function CableRunArt() {
  return (
    <>
      <rect x="8" y="8" width="84" height="84" className="fill-secondary" />
      <path d="M36 8V92M64 8V92M8 36H92M8 64H92" strokeWidth="1.5" className="stroke-primary/30" />
      <path d="M22 22H78V50H22V78H78" fill="none" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" className="stroke-primary" />
      {[
        [22, 22],
        [50, 50],
        [78, 78],
      ].map(([x, y], i) => (
        <g key={x}>
          <circle cx={x} cy={y} r="11" fill={INK} />
          <text x={x} y={(y ?? 0) + 4.5} textAnchor="middle" fontSize="12" fontWeight="700" fill="#ffffff" className="font-heading">
            {i + 1}
          </text>
        </g>
      ))}
    </>
  );
}

const ART: Record<GameId, () => React.ReactNode> = {
  "two-dozen": TwoDozenArt,
  "sudoku-six": SudokuSixArt,
  "cable-run": CableRunArt,
};

export function GameArt({ gameId, className }: { gameId: GameId; className?: string }) {
  const Art = ART[gameId];
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={cn("size-28 shrink-0", className)}>
      <Art />
    </svg>
  );
}
