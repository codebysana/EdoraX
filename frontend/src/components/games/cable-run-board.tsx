"use client";

import { useEffect, useReducer, useRef, type PointerEvent } from "react";
import { RotateCcw, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { GameBoardProps } from "@/components/games/board-types";
import { useGameKeys } from "@/components/games/use-game-keys";
import { cableAnswer, newCablePlay, playCable, plugsReached } from "@/lib/games/cable-run-play";
import { cn } from "@/lib/utils";
import { tileTowards, type CableDirection, type CableRunAnswer, type CableRunPuzzle } from "@/shared/games/cable-run";

const KEYS: Record<string, CableDirection> = { ArrowUp: "up", ArrowRight: "right", ArrowDown: "down", ArrowLeft: "left" };
const TURN: Record<CableDirection, number> = { up: 0, right: 90, down: 180, left: 270 };
/** One tile is 100 units wide, so every size below reads as a percentage of a tile. */
const TILE = 100;

export function CableRunBoard({ puzzle: raw, answer, locked, solved, onAnswer }: GameBoardProps) {
  const puzzle = raw as CableRunPuzzle;
  const [play, move] = useReducer(playCable, null, () => newCablePlay(puzzle, answer as CableRunAnswer | null));
  const dragging = useRef(false);
  const { size, plugs, oneWay } = puzzle;
  const { path } = play;
  const total = size * size;
  const end = path[path.length - 1]!;
  const middle = (tile: number) => ({ x: (tile % size) * TILE + TILE / 2, y: Math.floor(tile / size) * TILE + TILE / 2 });

  useEffect(() => {
    if (solved) return;
    const done = cableAnswer(play);
    if (done) onAnswer(done);
    // Sent when the cable changes; the room offers to send it again if the network drops it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  useGameKeys(!locked, (key) => {
    const direction = KEYS[key];
    if (direction) {
      const tile = tileTowards(size, end, direction);
      if (tile !== null) move({ type: "to", tile });
    } else if (key === "Backspace") move({ type: "undo" });
    else return false;
    return true;
  });

  function tileAt(event: PointerEvent<SVGSVGElement>): number | null {
    const box = event.currentTarget.getBoundingClientRect();
    const column = Math.floor(((event.clientX - box.left) / box.width) * size);
    const row = Math.floor(((event.clientY - box.top) / box.height) * size);
    return column < 0 || row < 0 || column >= size || row >= size ? null : row * size + column;
  }

  function onPointerDown(event: PointerEvent<SVGSVGElement>) {
    const tile = tileAt(event);
    if (locked || tile === null || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragging.current = true;
    move({ type: "press", tile });
  }

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    const tile = dragging.current && !locked ? tileAt(event) : null;
    if (tile !== null && tile !== end) move({ type: "to", tile });
  }

  const reached = plugsReached(play);
  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between text-base">
        <span>
          <strong className="font-heading tabular-nums">{path.length}</strong> of {total} tiles
        </span>
        <span>
          <strong className="font-heading tabular-nums">{reached}</strong> of {plugs.length} plugs
        </span>
      </div>
      <svg
        viewBox={`-2 -2 ${size * TILE + 4} ${size * TILE + 4}`}
        role="img"
        aria-label={`A board of ${size} by ${size} tiles. Plugs in order: ${plugs.map((tile, i) => `${i + 1} at row ${Math.floor(tile / size) + 1}, column ${(tile % size) + 1}`).join("; ")}.${oneWay.length ? ` One-way tiles: ${oneWay.map((entry) => `row ${Math.floor(entry.tile / size) + 1}, column ${(entry.tile % size) + 1}, ${entry.direction}`).join("; ")}.` : ""}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
        className={cn("block w-full touch-none select-none", !locked && "cursor-pointer")}
      >
        {Array.from({ length: total }, (_, tile) => {
          const { x, y } = middle(tile);
          return (
            <rect
              key={tile}
              x={x - TILE / 2}
              y={y - TILE / 2}
              width={TILE}
              height={TILE}
              strokeWidth="2"
              className={cn("stroke-border transition-colors", path.includes(tile) ? "fill-secondary" : "fill-card")}
            />
          );
        })}
        <polyline
          points={path.map((tile) => `${middle(tile).x},${middle(tile).y}`).join(" ")}
          fill="none"
          strokeWidth="30"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-primary"
        />
        {solved ? null : <circle cx={middle(end).x} cy={middle(end).y} r="40" strokeWidth="8" className="fill-primary stroke-brand-yellow" />}
        {oneWay.map(({ tile, direction }) => {
          const { x, y } = middle(tile);
          // On a covered tile the arrow gets small and sits on the cable, so the way out stays visible.
          const scale = path.includes(tile) ? 0.6 : 1;
          return <path key={tile} transform={`translate(${x} ${y}) rotate(${TURN[direction]}) scale(${scale})`} d="M-26 34 V-8 L0 -36 L26 -8 V34 Z" className="fill-brand-yellow" />;
        })}
        {plugs.map((tile, i) => {
          const { x, y } = middle(tile);
          return (
            <g key={tile}>
              <circle cx={x} cy={y} r="31" strokeWidth="5" className="fill-foreground stroke-card" />
              <text x={x} y={y + 12} textAnchor="middle" fontSize="34" fontWeight="700" className="fill-background font-heading">
                {i + 1}
              </text>
            </g>
          );
        })}
      </svg>

      <p role="status" className={cn("mt-3 min-h-6 text-base font-bold", solved && "sr-only")}>
        {play.note}
      </p>
      <p className="sr-only" aria-live="polite">
        {`Row ${Math.floor(end / size) + 1}, column ${(end % size) + 1}`}
      </p>

      <div className={cn("mt-1 grid grid-cols-2 gap-3", solved && "hidden")}>
        <Button variant="secondary" disabled={locked || path.length < 2} onClick={() => move({ type: "undo" })}>
          <Undo2 aria-hidden /> Back one tile
        </Button>
        <Button variant="secondary" disabled={locked || path.length < 2} onClick={() => move({ type: "restart" })}>
          <RotateCcw aria-hidden /> Start again
        </Button>
      </div>
    </div>
  );
}
