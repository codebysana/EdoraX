import { useId } from "react";
import { cn } from "../../lib/utils";
import { NEUTRAL, TONES } from "./tones";
import {
  bendTrack,
  bendyCurve,
  deviation,
  groupsNow,
  lineError,
  mean,
  pileUp,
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

