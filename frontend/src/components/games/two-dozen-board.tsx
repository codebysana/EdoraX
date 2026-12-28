"use client";

import { useEffect, useReducer, useRef } from "react";
import { RotateCcw, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { GameBoardProps } from "@/components/games/board-types";
import { useArrowKeys } from "@/components/games/use-arrow-keys";
import { useGameKeys } from "@/components/games/use-game-keys";
import { MATH_SIGNS, fractionText, type Fraction, type MathSign } from "@/shared/games/fraction";
import { SIGN_TEXT, TWO_DOZEN_TARGET, type TwoDozenAnswer, type TwoDozenPuzzle } from "@/shared/games/two-dozen";
import { matchTyped, newTwoDozenPlay, placesOf, playTwoDozen, tilesOf, twoDozenAnswer } from "@/lib/games/two-dozen-play";
import { playFeedback } from "@/lib/sound-feedback";
import { cn } from "@/lib/utils";

const SIGN_NAME: Record<MathSign, string> = { "+": "plus", "-": "minus", "*": "times", "/": "divided by" };
const SIGN_KEYS: Record<string, MathSign> = { "+": "+", "-": "-", "*": "*", x: "*", X: "*", "/": "/" };
/** How long to wait for a second digit when both 1 and 12 are on the board. */
const DIGIT_WAIT_MS = 600;

const FOCUS = "outline-none focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-focus";

export function TwoDozenBoard({ puzzle, answer, locked, solved, onAnswer }: GameBoardProps) {
  const { numbers } = puzzle as TwoDozenPuzzle;
  const [play, move] = useReducer(playTwoDozen, null, () => newTwoDozenPlay(numbers, answer as TwoDozenAnswer | null));
  const onArrowKeys = useArrowKeys();
  const typed = useRef({ text: "", timer: 0 });

  const tiles = tilesOf(play);
  const only = tiles.length === 1 ? tiles[0]! : null;
  const picked = tiles.find((tile) => tile.id === play.picked);
  const sum = only?.text ?? (picked ? `${picked.text}${play.sign ? ` ${SIGN_TEXT[play.sign]}` : ""}` : "");

  useEffect(() => {
    if (solved) return;
    const done = twoDozenAnswer(play);
    if (done) onAnswer(done);
    // Sent when the board changes; the room offers to send it again if the network drops it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play.steps]);

  function pickTyped(digit: string) {
    const wait = typed.current;
    window.clearTimeout(wait.timer);
    let match = matchTyped(tiles, wait.text + digit, play.picked);
    wait.text += digit;
    if (match.id === null && !match.more) {
      wait.text = digit;
      match = matchTyped(tiles, digit, play.picked);
    }
    const choose = () => {
      wait.text = "";
      if (match.id !== null) move({ type: "pick", id: match.id });
    };
    if (match.more) wait.timer = window.setTimeout(choose, DIGIT_WAIT_MS);
    else choose();
  }

  useEffect(() => {
    const wait = typed.current;
    return () => window.clearTimeout(wait.timer);
  }, []);

  useGameKeys(!locked, (key) => {
    const sign = SIGN_KEYS[key];
    if (/^\d$/.test(key)) pickTyped(key);
    else if (sign) move({ type: "sign", sign });
    else if (key === "Backspace") move({ type: "undo" });
    else if (key === "Escape") move({ type: "clear" });
    else return false;
    return true;
  });

  return (
    <div onKeyDown={onArrowKeys}>
      <div className="flex min-h-16 items-center gap-3 border-b-2 border-foreground pb-3">
        <p className="min-w-0 flex-1 font-heading text-lg leading-snug break-words sm:text-xl">
          {sum || <span className="font-sans text-base text-muted-foreground">Make</span>}
          {only ? " =" : ""}
        </p>
        <span
          className={cn(
            "grid size-14 shrink-0 place-items-center rounded-full bg-brand-yellow font-heading text-xl text-[#0a0f2c] transition-transform duration-300 motion-reduce:transition-none",
            solved && "origin-right scale-115",
          )}
        >
          {TWO_DOZEN_TARGET}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3" role="group" aria-label="Numbers">
        {placesOf(play).map((tile, place) =>
          tile ? (
            <button
              key={place}
              type="button"
              disabled={locked}
              aria-pressed={play.picked === tile.id}
              aria-label={fractionText(tile.value)}
              onClick={() => {
                playFeedback("tick");
                move({ type: "pick", id: tile.id });
              }}
              className={cn(
                "grid h-28 touch-manipulation place-items-center rounded-lg font-heading transition-colors select-none sm:h-32",
                FOCUS,
                play.picked === tile.id || (only && solved) ? "bg-brand-yellow text-[#0a0f2c]" : "bg-primary text-primary-foreground hover:bg-primary/90",
              )}
            >
              <NumberText value={tile.value} />
            </button>
          ) : (
            <div key={place} aria-hidden className="h-28 rounded-lg border-2 border-dashed border-border sm:h-32" />
          ),
        )}
      </div>

      <div className={cn("mt-3 grid grid-cols-4 gap-3", solved && "hidden")} role="group" aria-label="Signs">
        {MATH_SIGNS.map((sign) => (
          <button
            key={sign}
            type="button"
            disabled={locked || only !== null}
            aria-pressed={play.sign === sign}
            aria-label={SIGN_NAME[sign]}
            onClick={() => move({ type: "sign", sign })}
            className={cn(
              "h-14 touch-manipulation rounded-lg border-2 font-heading text-2xl transition-colors select-none disabled:opacity-40",
              FOCUS,
              play.sign === sign ? "border-brand-yellow bg-brand-yellow text-[#0a0f2c]" : "border-foreground bg-card hover:bg-secondary",
            )}
          >
            {SIGN_TEXT[sign]}
          </button>
        ))}
      </div>

      <p role="status" className={cn("mt-3 min-h-6 text-base font-bold", solved && "sr-only")}>
        {play.note}
      </p>

      <div className={cn("mt-1 grid grid-cols-2 gap-3", solved && "hidden")}>
        <Button variant="secondary" disabled={locked || (play.steps.length === 0 && play.picked === null)} onClick={() => move({ type: "undo" })}>
          <Undo2 aria-hidden /> Undo
        </Button>
        <Button variant="secondary" disabled={locked || play.steps.length === 0} onClick={() => move({ type: "restart" })}>
          <RotateCcw aria-hidden /> Start again
        </Button>
      </div>
    </div>
  );
}

function NumberText({ value }: { value: Fraction }) {
  if (value.d === 1) return <span className="text-5xl">{fractionText(value).replace("-", "−")}</span>;
  return (
    <span className="flex items-center gap-1.5 text-3xl leading-none">
      {value.n < 0 ? "−" : null}
      <span className="flex flex-col items-center">
        <span className="border-b-3 border-current px-2 pb-1.5">{Math.abs(value.n)}</span>
        <span className="pt-1.5">{value.d}</span>
      </span>
    </span>
  );
}
