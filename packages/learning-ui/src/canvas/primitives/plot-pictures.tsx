import { useId } from "react";
import { cn } from "../../lib/utils";
import { NEUTRAL, TONES } from "./tones";
import {
  bendTrack,
  bendyCurve,
  chanceAt,
  deviation,
  forestAt,
  groupsNow,
  growTrees,
  isInside,
  lineError,
  mean,
  pileUp,
  plotRange,
  readLine,
  type PlotData,
  type PlotFrame,
  type PlotState,
} from "../models/plot";

// The pictures of a plot that have no line, dot, ball or border to drag. Each one draws inside the frame
// that plot.tsx gives it. See plot.spec.md.

export type PictureProps = { data: PlotData; state: PlotState; f: PlotFrame };
export const TEXT = "text-[12px] sm:text-[13px]";

/** Two groups side by side, each with its average and a band as tall as its spread, up and down. */
export function SpreadPicture({ data, state, f }: PictureProps) {
  const groups = groupsNow(data, state);
  const middle = f.py(mean(groups[0]));
  return (
    <g>
      {groups.map((values, i) => {
        const x = f.px(i + 1);
        const s = deviation(values);
        const top = f.py(mean(values) + s);
        return (
          <g key={i}>
            <rect x={x - 30} y={top} width={60} height={Math.max(1, f.py(mean(values) - s) - top)} className="fill-amber-500/20" />
            {/* The top dot of the second group is the ring, so it is not drawn twice. */}
            {values.map((v, k) => (i === 1 && v === state.a ? null : <circle key={k} cx={x} cy={f.py(v)} r={5} strokeWidth={1.5} className="fill-foreground stroke-card" />))}
            <text x={x} y={f.B + 22} textAnchor="middle" className={cn(NEUTRAL.text, TEXT, "font-semibold")}>
              {data.spread!.groups[i].label}
            </text>
          </g>
        );
      })}
      <line x1={f.L} x2={f.R} y1={middle} y2={middle} strokeWidth={2} className={TONES.warn.stroke} />
      <text x={f.R + 6} y={middle + 4} className={cn(TONES.warn.text, TEXT, "font-semibold")}>
        Mean
      </text>
    </g>
  );
}

/** The best curve for this many columns, the dots it knows, and hollow dots it never saw. */
export function BendPicture({ data, state, f }: PictureProps) {
  const clip = useId().replace(/:/g, "");
  const points = data.points ?? [];
  const curve = bendyCurve(points, state.a);
  const xs = points.map((p) => p[0]);
  const [lo, hi] = [Math.min(...xs), Math.max(...xs)];
  const path = Array.from({ length: 241 }, (_, i) => lo + ((hi - lo) * i) / 240)
    .map((x, i) => `${i ? "L" : "M"}${f.px(x).toFixed(1)} ${f.py(curve(x)).toFixed(1)}`)
    .join("");
  const track = bendTrack(f, data.bend!.max);
  return (
    <g>
      <clipPath id={clip}>
        <rect x={f.L} y={f.T} width={f.R - f.L} height={f.B - f.T} />
      </clipPath>
      <path d={path} fill="none" strokeWidth={3} strokeLinejoin="round" clipPath={`url(#${clip})`} className={TONES.accent.stroke} />
      {points.map(([x, y], i) => (
        <circle key={i} cx={f.px(x)} cy={f.py(y)} r={5} strokeWidth={1.5} className="fill-foreground stroke-card" />
      ))}
      {data.bend!.fresh.map(([x, y], i) => (
        <circle key={i} cx={f.px(x)} cy={f.py(y)} r={5} strokeWidth={2.5} className={cn("fill-card", TONES.warn.stroke)} />
      ))}
      <line x1={track.x} x2={track.x} y1={f.T} y2={f.B} strokeWidth={2} strokeLinecap="round" className={NEUTRAL.faintStroke} />
      <text x={track.x} y={f.T - 14} textAnchor="middle" className={cn(NEUTRAL.mutedText, TEXT)}>
        Bendy
      </text>
      <text x={track.x} y={f.B + 28} textAnchor="middle" className={cn(NEUTRAL.mutedText, TEXT)}>
        Stiff
      </text>
    </g>
  );
}

/** One dot for each draw, piled up where scores are alike, and a band from the lowest to the highest. */
export function DrawPicture({ state, f }: PictureProps) {
  const xs = state.trail.map(f.px);
  const last = xs.length - 1;
  const levels = pileUp(xs, 11);
  const [lo, hi] = [Math.min(...xs), Math.max(...xs)];
  return (
    <g>
      {xs.length > 1 ? <rect x={lo} y={f.T} width={Math.max(1, hi - lo)} height={f.B - f.T} className="fill-amber-500/15" /> : null}
      {xs.map((x, i) => (
        <circle key={i} cx={Math.round(x / 11) * 11} cy={f.B - 8 - levels[i] * 11} r={5} className={i === last ? TONES.accent.solidFill : "fill-foreground"} />
      ))}
    </g>
  );
}

/** A bar of the same percentage on each dot. On a plain axis the bars differ. On an axis in percent they do not. */
export function PercentPicture({ data, f }: PictureProps) {
  const up = 1 + data.percent!.size / 100;
  return (
    <g>
      {(data.points ?? []).map(([x, y], i) => (
        <g key={i}>
          <line x1={f.px(x)} x2={f.px(x)} y1={f.py(y)} y2={f.py(y * up)} strokeWidth={7} className={TONES.warn.stroke} />
          <circle cx={f.px(x)} cy={f.py(y)} r={5} strokeWidth={1.5} className="fill-foreground stroke-card" />
        </g>
      ))}
    </g>
  );
}

/** A valley nobody has drawn yet: only the tries so far, and the ball waiting at the bottom. */
export function TriesPicture({ data, state, f }: PictureProps) {
  const { points, start } = data.valley!;
  const last = state.trail.length - 1;
  const x = f.px(state.a);
  return (
    <g>
      <line x1={x} x2={x} y1={f.T} y2={f.B} strokeWidth={1.5} strokeDasharray="2 4" className={NEUTRAL.faintStroke} />
      {state.trail.map((s, i) => (
        <circle key={i} cx={f.px(s)} cy={f.py(lineError(points, s, start))} r={i === last ? 6.5 : 5} strokeWidth={1.5} className={cn("stroke-card", i === last ? TONES.accent.solidFill : "fill-foreground")} />
      ))}
    </g>
  );
}


const DOT = "fill-foreground stroke-card";
/** A hollow dot, so yes and no differ in shape and not only in colour. */
const HOLLOW = cn("fill-card", TONES.warn.stroke);

/** An S-curve over the yes dots at the top and the no dots at the bottom. */
export function ChancePicture({ data, state, f }: PictureProps) {
  const [lo, hi] = plotRange(data).x;
  const path = Array.from({ length: 121 }, (_, i) => lo + ((hi - lo) * i) / 120)
    .map((x, i) => `${i ? "L" : "M"}${f.px(x).toFixed(1)} ${f.py(chanceAt(x, state.a, state.b)).toFixed(1)}`)
    .join("");
  const x = f.px(state.a);
  return (
    <g>
      <line x1={x} x2={x} y1={f.T} y2={f.B} strokeWidth={1.5} strokeDasharray="2 4" className={NEUTRAL.faintStroke} />
      <path d={path} fill="none" strokeWidth={3} strokeLinejoin="round" className={TONES.accent.stroke} />
      {(data.points ?? []).map(([px, y], i) => (
        <circle key={i} cx={f.px(px)} cy={f.py(y)} r={5} strokeWidth={y ? 1.5 : 2.5} className={y ? DOT : HOLLOW} />
      ))}
    </g>
  );
}

/** Yes and no in two rows. The tinted side gets a call. */
export function ProfitPicture({ data, state, f }: PictureProps) {
  const x = f.px(state.a);
  return (
    <g>
      <rect x={x} y={f.T} width={Math.max(0, f.R - x)} height={f.B - f.T} className="fill-blue-600/[0.07] dark:fill-blue-400/10" />
      <line x1={x} x2={x} y1={f.T} y2={f.B} strokeWidth={3} className={TONES.accent.stroke} />
      {(data.points ?? []).map(([px, y], i) => (
        <circle key={i} cx={f.px(px)} cy={f.py(y)} r={6} strokeWidth={y ? 1.5 : 2.5} className={y ? DOT : HOLLOW} />
      ))}
    </g>
  );
}

/** The newest tree as a thin line, and the average of every tree as a thick one. */
export function TreesPicture({ data, state, f }: PictureProps) {
  const [lo, hi] = plotRange(data).x;
  const trees = growTrees(data.points ?? [], data.trees!.depth, state.trail.length);
  const line = (at: (x: number) => number) =>
    Array.from({ length: 241 }, (_, i) => lo + ((hi - lo) * i) / 240)
      .map((x, i) => `${i ? "L" : "M"}${f.px(x).toFixed(1)} ${f.py(at(x)).toFixed(1)}`)
      .join("");
  return (
    <g>
      {trees.length ? (
        <>
          <path d={line(trees[trees.length - 1])} fill="none" strokeWidth={1.5} className={TONES.warn.stroke} />
          <path d={line((x) => forestAt(trees, x))} fill="none" strokeWidth={3.5} strokeLinejoin="round" className={TONES.accent.stroke} />
        </>
      ) : null}
      {(data.points ?? []).map(([x, y], i) => (
        <circle key={i} cx={f.px(x)} cy={f.py(y)} r={5} strokeWidth={1.5} className={DOT} />
      ))}
    </g>
  );
}

/** Dots joined in order. What is already passed is drawn in the accent colour. */
export function PathPicture({ data, state, f }: PictureProps) {
  const points = data.points ?? [];
  const line = (list: [number, number][]) => list.map(([x, y], i) => `${i ? "L" : "M"}${f.px(x).toFixed(1)} ${f.py(y).toFixed(1)}`).join("");
  return (
    <g>
      <path d={line(points)} fill="none" strokeWidth={2} className={NEUTRAL.faintStroke} />
      <path d={line(points.filter((p) => p[0] <= state.a))} fill="none" strokeWidth={3} strokeLinecap="round" className={TONES.accent.stroke} />
      {points.map(([x, y], i) => (
        <circle key={i} cx={f.px(x)} cy={f.py(y)} r={5} strokeWidth={1.5} className={DOT} />
      ))}
    </g>
  );
}

/** What a small network calls yes, as an area, with the dots it learned from. A dot on the wrong side gets a cross. */
export function NeuronsPicture({ data, state, f }: PictureProps) {
  const { yes, steps } = data.neurons!;
  const shape = steps[state.a - 1];
  const all = [...yes.map((p) => ({ p, yes: true })), ...(data.points ?? []).map((p) => ({ p, yes: false }))];
  return (
    <g>
      <path d={`${shape.map(([x, y], i) => `${i ? "L" : "M"}${f.px(x).toFixed(1)} ${f.py(y).toFixed(1)}`).join("")}Z`} strokeWidth={2.5} strokeLinejoin="round" className={cn("fill-blue-600/10 dark:fill-blue-400/15", TONES.accent.stroke)} />
      {all.map(({ p, yes: isYes }, i) => {
        const [x, y] = [f.px(p[0]), f.py(p[1])];
        return (
          <g key={i}>
            <circle cx={x} cy={y} r={5.5} strokeWidth={isYes ? 1.5 : 2.5} className={isYes ? DOT : HOLLOW} />
            {isInside(p, shape) !== isYes ? <path d={`M${x + 7} ${y - 13}l7 7m0 -7l-7 7`} strokeWidth={2.5} strokeLinecap="round" className={TONES.bad.stroke} /> : null}
          </g>
        );
      })}
    </g>
  );
}

/** The line, and the way to read it: up from the bottom, then left to the answer. */
export function ReadPicture({ data, state, f }: PictureProps) {
  const { slope, start } = readLine(data);
  const [lo, hi] = plotRange(data).x;
  const clip = useId().replace(/:/g, "");
  const [x, y] = [f.px(state.a), f.py(slope * state.a + start)];
  return (
    <g>
      <clipPath id={clip}>
        <rect x={f.L} y={f.T} width={f.R - f.L} height={f.B - f.T} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <line x1={f.L} y1={f.py(slope * lo + start)} x2={f.R} y2={f.py(slope * hi + start)} strokeWidth={3} className={TONES.accent.stroke} />
        <path d={`M${x} ${f.B}V${y}H${f.L}`} fill="none" strokeWidth={2.5} strokeDasharray="6 5" className={TONES.warn.stroke} />
        <circle cx={x} cy={y} r={5.5} className={TONES.warn.solidFill} />
      </g>
      {/* The arrow head shows which way to read. */}
      {y > f.T && y < f.B ? <path d={`M${f.L + 9} ${y - 6}L${f.L} ${y}L${f.L + 9} ${y + 6}`} fill="none" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className={TONES.warn.stroke} /> : null}
      {(data.points ?? []).map(([px, py], i) => (
        <circle key={i} cx={f.px(px)} cy={f.py(py)} r={5} strokeWidth={1.5} className={DOT} />
      ))}
    </g>
  );
}

/** Two arrows from the same start, and a wedge for the angle between them. */
export function ArrowPicture({ data, state, f }: PictureProps) {
  const { fixed, moving } = data.arrow!;
  const [ox, oy] = [f.px(0), f.py(0)];
  const tip: [number, number] = [state.b, state.a];
  const turn = (to: [number, number]) => Math.atan2(f.py(to[1]) - oy, f.px(to[0]) - ox);
  const [a, b] = [turn(fixed.to), turn(tip)];
  const gap = ((b - a + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
  const arrow = (to: [number, number], tone: string, label: string, isRing: boolean) => {
    const [x, y] = [f.px(to[0]), f.py(to[1])];
    const angle = Math.atan2(y - oy, x - ox);
    const head = (turn: number) => `${x - 12 * Math.cos(angle + turn)} ${y - 12 * Math.sin(angle + turn)}`;
    // The name stands past the tip and on the side away from the other arrow, so two close arrows keep their names apart.
    const side = angle + ((gap < 0 ? -1 : 1) * (isRing ? 1 : -1) * Math.PI) / 3;
    const away = isRing ? 24 : 16;
    const [nx, ny] = [x + away * Math.cos(side), y + away * Math.sin(side) + 4];
    return (
      <g>
        <line x1={ox} y1={oy} x2={x} y2={y} strokeWidth={3} strokeLinecap="round" className={tone} />
        {isRing ? null : <path d={`M${head(0.45)}L${x} ${y}L${head(-0.45)}`} fill="none" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className={tone} />}
        <text x={Math.min(f.R + 24, Math.max(f.L - 4, nx))} y={Math.max(f.T - 4, ny)} textAnchor={Math.cos(side) < -0.3 ? "end" : Math.cos(side) > 0.3 ? "start" : "middle"} className={cn(NEUTRAL.text, TEXT, "font-semibold")}>
          {label}
        </text>
      </g>
    );
  };
  const at = (t: number) => `${ox + 30 * Math.cos(t)} ${oy + 30 * Math.sin(t)}`;
  return (
    <g>
      <line x1={f.L} x2={f.R} y1={oy} y2={oy} strokeWidth={1.5} className={NEUTRAL.faintStroke} />
      <line x1={ox} x2={ox} y1={f.T} y2={f.B} strokeWidth={1.5} className={NEUTRAL.faintStroke} />
      {tip[0] || tip[1] ? <path d={`M${ox} ${oy}L${at(a)}A30 30 0 0 ${gap > 0 ? 1 : 0} ${at(b)}Z`} className="fill-amber-500/30" /> : null}
      {arrow(fixed.to, "stroke-foreground", fixed.label, false)}
      {arrow(tip, TONES.accent.stroke, moving.label, true)}
    </g>
  );
}
