"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "../../lib/utils";
import { buttonVariants } from "../../components/ui/button";
import { layoutScreen, textWidth, wrapText, type SpecScreen } from "../models/ui-specimen";
import { BeatFrame } from "./beat-frame";
import { BeatActionButton } from "./beat-choice";
import { VerdictBanner } from "./svg-parts";
import { FOCUS_RING, TONES, type Tone } from "./tones";
import { SpecimenSvg } from "./ui-specimen-svg";

// SpecimenDecide: the learner makes real choices on a few results drawn from
// data, under several screen designs in a fixed order, and sees which choices
// were wrong only at the end. The facts stay the same; only what each design
// shows changes. Nothing is revealed between designs, so a later design cannot
// be passed from memory, and the last design is the one that shows the most.
// Built for "say why, and how sure" (Product Sense 8.3), and reusable wherever
// a design changes the decisions people make.

export type DecideDesign = {
  id: string;
  /** Step label, about 10 characters or fewer. */
  label: string;
  /** One line about the design itself (not the learner's result), shown at the end. */
  after: string;
};

export type DecideCase = {
  id: string;
  /** Short name of the result, used in the final table. */
  title: string;
  /** Whether taking the first action (for example Join) is the right choice. */
  fits: boolean;
  /** One or two plain sentences: what was really true. */
  truth: string;
  /** The result drawn under each design, keyed by design id. */
  screens: Record<string, SpecScreen>;
};

export type SpecimenDecideConfig = {
  /** The person's need, shown above every card. */
  need: string;
  /** Run in this order; the last should show the most. */
  designs: DecideDesign[];
  cases: DecideCase[];
  /** The two choices: the first takes the result, the second passes on it. */
  actions: readonly [string, string];
  hint: string;
};

export type DecideChoice = "take" | "pass";
export type DecideRow = { id: string; title: string; choice: DecideChoice; right: boolean; truth: string };

/** Score one run of choices against the facts. Pure, so tests can check it. */
export function decideScore(cases: DecideCase[], choices: DecideChoice[]): { right: number; rows: DecideRow[] } {
  const rows = choices.slice(0, cases.length).map((choice, i) => {
    const c = cases[i];
    return { id: c.id, title: c.title, choice, right: (choice === "take") === c.fits, truth: c.truth };
  });
  return { right: rows.filter((r) => r.right).length, rows };
}

/** Where a run stands: which design is being decided, and on which card. Pure. */
export function decideProgress(designCount: number, caseCount: number, choices: DecideChoice[][]): { design: number; card: number; done: boolean } {
  for (let d = 0; d < designCount; d++) {
    const n = choices[d]?.length ?? 0;
    if (n < caseCount) return { design: d, card: n, done: false };
  }
  return { design: designCount - 1, card: caseCount, done: true };
}

const W = 324;
const BANNER = 48;
const TEXT = 13;
const LINE = 17;

export function SpecimenDecide({ title, limits, need, designs, cases, actions, hint }: SpecimenDecideConfig & { title: string; limits: string }) {
  const [choices, setChoices] = useState<DecideChoice[][]>(() => designs.map(() => []));
  const progress = decideProgress(designs.length, cases.length, choices);
  const design = designs[progress.design];
  const current = progress.done ? null : cases[progress.card];
  const resultRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (progress.done) resultRef.current?.focus();
  }, [progress.done]);

  const layouts = useMemo(() => designs.map((d) => cases.map((c) => layoutScreen(c.screens[d.id]))), [designs, cases]);
  const needLines = wrapText(need, W - 40, TEXT, 600);
  const needH = 14 + needLines.length * LINE;
  const cardTop = BANNER + needH + 10;
  const cardH = Math.max(...layouts[progress.design].map((l) => l.height));

  // Final table: one block per case, with a mark for each design.
  const scores = designs.map((_, d) => decideScore(cases, choices[d] ?? []));
  const blocks = cases.map((c) => ({ head: wrapText(c.title, W - 32, TEXT, 700), body: wrapText(c.truth, W - 32, TEXT) }));
  const blockH = (b: (typeof blocks)[number]) => (b.head.length + b.body.length) * LINE + 30;
  const tableTop = BANNER + 8;
  const tableH = blocks.reduce((sum, b) => sum + blockH(b), 0);
  // Each mark sits after the previous label, so long labels never touch.
  const markX = designs.map((_, k) => 16 + designs.slice(0, k).reduce((sum, d) => sum + 18 + textWidth(d.label, 12, 600) + 16, 0));
  const height = progress.done ? tableTop + tableH + 8 : cardTop + cardH + 26 + 8;

  const last = scores[scores.length - 1].right;
  const verdict: { text: string; tone: Tone } = progress.done
    ? { text: designs.map((d, i) => `${d.label} ${scores[i].right}/${cases.length}`).join(", "), tone: last === cases.length ? "good" : "warn" }
    : progress.card === 0 && progress.design > 0
      ? { text: `Same groups, new design: ${design.label}`, tone: "accent" }
      : { text: `${design.label}: card ${progress.card + 1} of ${cases.length}`, tone: "accent" };

  const decide = (choice: DecideChoice) => {
    if (progress.done) return;
    setChoices((all) => all.map((run, d) => (d === progress.design ? [...run, choice] : run)));
  };
  const restart = () => setChoices(designs.map(() => []));

  const steps = (
    <ol className="flex flex-wrap items-center gap-1.5" aria-label="Designs, in order">
      {designs.map((d, i) => {
        const state = progress.done || i < progress.design ? "done" : i === progress.design ? "now" : "next";
        return (
          <li
            key={d.id}
            aria-current={state === "now" ? "step" : undefined}
            className={cn(
              "rounded-full px-3 py-1.5 text-sm font-semibold ring-1",
              state === "now" ? "bg-blue-600 text-white ring-blue-600 dark:bg-blue-400 dark:text-blue-950 dark:ring-blue-400" : state === "done" ? TONES.good.chip : "text-muted-foreground ring-border",
            )}
          >
            {i + 1}. {d.label}
          </li>
        );
      })}
    </ol>
  );
  const controls = (
    <>
      {steps}
      <BeatActionButton onClick={restart} disabled={choices.every((r) => r.length === 0)}>
        Start again
      </BeatActionButton>
    </>
  );

  const layout = current ? layouts[progress.design][progress.card] : null;
  const live = progress.done
    ? `${verdict.text}. ${cases.map((c, i) => `${c.title}: ${c.truth} ${designs.map((d, k) => `${d.label} ${scores[k].rows[i]?.right ? "right" : "wrong"}`).join(", ")}.`).join(" ")}`
    : `${verdict.text}. ${need} ${current?.screens[design.id].alt ?? ""}`;

  let y = tableTop;
  return (
    <BeatFrame label={title} controls={controls} hint={hint} limits={limits}>
      <svg viewBox={`0 0 ${W} ${height}`} role="img" className="mx-auto block h-auto w-full max-w-[400px] select-none">
        <title>{live}</title>
        <VerdictBanner width={W} text={verdict.text} tone={verdict.tone} />
        {layout && current ? (
          <g>
            <rect x={12} y={BANNER} width={W - 24} height={needH} rx={10} className="fill-muted stroke-border" strokeWidth={1} />
            {needLines.map((line, i) => (
              <text key={i} x={24} y={BANNER + 20 + i * LINE} className="fill-foreground text-[13px] font-semibold">
                {line}
              </text>
            ))}
            <SpecimenSvg layout={layout} x={Math.max(0, (W - layout.width) / 2)} y={cardTop} frame={current.screens[design.id].frame ?? "none"} background={current.screens[design.id].background ?? "card"} />
            {cases.map((c, i) => (
              <circle key={c.id} cx={W / 2 + (i - (cases.length - 1) / 2) * 16} cy={cardTop + cardH + 16} r={4.5} className={i < progress.card ? TONES.accent.solidFill : "fill-none stroke-border"} strokeWidth={1.5} />
            ))}
          </g>
        ) : (
          blocks.map((b, i) => {
            const top = y;
            y += blockH(b);
            return (
              <g key={cases[i].id}>
                {b.head.map((t, j) => (
                  <text key={`h${j}`} x={16} y={top + 14 + j * LINE} className="fill-foreground text-[13px] font-bold">
                    {t}
                  </text>
                ))}
                {b.body.map((t, j) => (
                  <text key={`b${j}`} x={16} y={top + 14 + (b.head.length + j) * LINE} className="fill-muted-foreground text-[13px]">
                    {t}
                  </text>
                ))}
                {designs.map((d, k) => {
                  const right = scores[k].rows[i]?.right;
                  const tone = right ? TONES.good : TONES.bad;
                  const mx = markX[k];
                  const my = top + 14 + (b.head.length + b.body.length) * LINE - 2;
                  return (
                    <g key={d.id}>
                      <circle cx={mx + 7} cy={my} r={7} className={tone.solidFill} />
                      {right ? (
                        <path d={`M ${mx + 3.5} ${my} l 2.5 2.6 l 4.5 -5.2`} className="fill-none stroke-white dark:stroke-emerald-950" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                      ) : (
                        <path d={`M ${mx + 4.3} ${my - 2.7} l 5.4 5.4 M ${mx + 9.7} ${my - 2.7} l -5.4 5.4`} className="fill-none stroke-white dark:stroke-red-950" strokeWidth={1.8} strokeLinecap="round" />
                      )}
                      <text x={mx + 18} y={my + 4} className={cn(tone.text, "text-[12px] font-semibold")}>
                        {d.label}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })
        )}
      </svg>
      {progress.done ? (
        <div className="mt-2 space-y-1.5">
          <p ref={resultRef} tabIndex={-1} className="text-sm font-semibold text-foreground outline-none">
            Your results: {designs.map((d, i) => `${d.label} ${scores[i].right} of ${cases.length}`).join(", ")}.
          </p>
          <ul className="space-y-1 text-sm text-foreground">
            {designs.map((d) => (
              <li key={d.id}>
                <span className="font-semibold">{d.label}:</span> {d.after}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(["take", "pass"] as const).map((choice, i) => (
            <button
              key={choice}
              type="button"
              onClick={() => decide(choice)}
              className={cn(buttonVariants({ variant: i === 0 ? "default" : "outline" }), "h-12 rounded-full text-base font-semibold", FOCUS_RING)}
            >
              {actions[i]}
            </button>
          ))}
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {live}
      </p>
    </BeatFrame>
  );
}
