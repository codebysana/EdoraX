"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "../../lib/utils";
import { BeatButton, BeatFrame } from "./beat-frame";
import {
  ArrowPicture,
  BendPicture,
  ChancePicture,
  DrawPicture,
  NeuronsPicture,
  PathPicture,
  PercentPicture,
  ProfitPicture,
  ReadPicture,
  SpreadPicture,
  TEXT,
  TreesPicture,
  TriesPicture,
  type PictureProps,
} from "./plot-pictures";
import { FOCUS_RING, LABEL_HALO, NEUTRAL, TONES } from "./tones";
import {
  axisTicks,
  bendTrack,
  bestLine,
  correlation,
  cosine,
  describePlot,
  dragPoints,
  dragValues,
  handleRange,
  isDone,
  isOut,
  keyStep,
  lineError,
  lineOf,
  MAX_DRAWS,
  MAX_TREES,
  mean,
  median,
  missSquare,
  movePlot,
  percentTicks,
  plotFrame,
  plotKind,
  plotRange,
  plotSentence,
  sayNumber,
  slopeDerivative,
  splitAt,
  spreadLabels,
  startPlot,
  stepPlot,
  tickText,
  type PlotData,
  type PlotKind,
  type PlotState,
} from "../models/plot";

// Dots on two axes and one thing to move: both ends of a line, one dot, a ball
// on a curve, a border, a group or a curve that bends. The learner touches the
// picture itself, and one sentence under it says what changed. See plot.spec.md.

const HINT: Record<PlotKind, string> = {
  line: "Drag either end of the line.",
  drag: "Drag the ringed dot up and down.",
  valley: "Drag the ball along the curve.",
  cut: "Drag the ring left and right.",
  spread: "Drag the ring up and down.",
  bend: "Drag the ring up to bend the curve.",
  draw: "Press Draw a few times.",
  percent: "Press Count in percent.",
  chance: "Drag either ring left and right.",
  profit: "Drag the ring left and right.",
  trees: "Press Add a tree a few times.",
  path: "Drag the ring along the line.",
  neurons: "Press Add a neuron.",
  threshold: "Drag the ring left and right.",
  read: "Drag the ring along the bottom.",
  arrow: "Drag the ringed tip anywhere.",
};

/** Before the first measurement, and on the server. */
const FALLBACK = { w: 420, h: 300 };

export function Plot(data: PlotData) {
  const kind = plotKind(data);
  const [state, setState] = useState<PlotState>(() => startPlot(data));
  // The ball glides after a step, and follows the finger with no delay in a drag.
  const [glide, setGlide] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(FALLBACK);

  // One unit of the picture is one pixel, so text and touch targets keep their size at every width.
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize({ w: Math.round(width), h: Math.round(height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const f = plotFrame(data, state.big, size.w, size.h);
  const done = isDone(data, state);
  const out = isOut(data, state);
  const steps = data.valley?.step;
  const restart = out || (steps && done && state.trail.length > 0) || (data.draw && state.trail.length >= MAX_DRAWS) || (data.trees && state.trail.length >= MAX_TREES) || (data.neurons && state.a >= data.neurons.steps.length);
  const tries = data.valley?.tries ?? false;

  const move = (handle: "a" | "b", value: number) => {
    setGlide(false);
    setState((s) => movePlot(data, s, handle, value));
  };
  const reset = (big: boolean) => {
    setGlide(false);
    setState(startPlot(data, big));
  };
  const step = () => {
    if (restart) return reset(state.big);
    setGlide(true);
    setState((s) => stepPlot(data, s));
  };

  const free = data.arrow !== undefined || (data.drag?.follow.includes("correlation") ?? false);

  const handle = (key: "a" | "b", label: string, at: { x: number; y: number }, axis: "x" | "y") => (
    <Handle
      label={label}
      at={at}
      size={size}
      axis={axis}
      value={state[key]}
      range={handleRange(data, state.big, key)}
      keyStep={keyStep(data, state.big, key)}
      glide={glide}
      onPixel={(px, py) => {
        move(key, axis === "x" ? f.toX(px) : track ? track.at(py) : f.toY(py));
        if (free) move("b", f.toX(px));
      }}
      onValue={(v) => move(key, v)}
      across={free ? { value: state.b, keyStep: keyStep(data, false, "b"), onValue: (v) => move("b", v) } : undefined}
    />
  );

  const controls = data.percent ? (
    <BeatButton pressed={state.big} onClick={() => reset(!state.big)}>
      Count in percent
    </BeatButton>
  ) : steps || tries || data.draw || data.trees || data.neurons ? (
    <>
      <BeatButton onClick={step}>{restart ? "Start again" : data.draw ? "Draw" : data.trees ? "Add a tree" : data.neurons ? "Add a neuron" : tries ? "Try it" : "Step"}</BeatButton>
      {steps?.big ? (
        <BeatButton pressed={state.big} onClick={() => reset(!state.big)}>
          Big steps
        </BeatButton>
      ) : null}
      {tries ? <BeatButton onClick={() => reset(false)}>Start again</BeatButton> : null}
    </>
  ) : (
    <BeatButton onClick={() => reset(false)}>Start again</BeatButton>
  );
  const track = data.bend ? bendTrack(f, data.bend.max) : undefined;

  return (
    <BeatFrame
      label={data.title}
      limits={data.limits}
      hint={data.hint ?? (steps ? "Drag the ball, or press Step." : free ? "Drag the ringed dot anywhere." : tries ? "Drag the ball left and right, then press Try it." : HINT[kind])}
      controls={controls}
    >
      <div ref={box} className="relative h-[290px] w-full select-none sm:h-[380px]">
        <svg viewBox={`0 0 ${size.w} ${size.h}`} role="img" aria-label={describePlot(data)} className="block h-full w-full">
          <Axes data={data} state={state} f={f} h={size.h} />
          {kind === "line" ? <LinePicture data={data} state={state} f={f} /> : null}
          {kind === "drag" ? <DragPicture data={data} state={state} f={f} /> : null}
          {kind === "valley" && !tries ? <ValleyPicture data={data} state={state} f={f} out={out} /> : null}
          {tries ? <TriesPicture data={data} state={state} f={f} /> : null}
          {kind === "spread" ? <SpreadPicture data={data} state={state} f={f} /> : null}
          {kind === "bend" ? <BendPicture data={data} state={state} f={f} /> : null}
          {kind === "draw" ? <DrawPicture data={data} state={state} f={f} /> : null}
          {kind === "percent" ? <PercentPicture data={data} state={state} f={f} /> : null}
          {kind === "chance" ? <ChancePicture data={data} state={state} f={f} /> : null}
          {kind === "read" ? <ReadPicture data={data} state={state} f={f} /> : null}
          {kind === "arrow" ? <ArrowPicture data={data} state={state} f={f} /> : null}
          {kind === "profit" || kind === "threshold" ? <ProfitPicture data={data} state={state} f={f} /> : null}
          {kind === "trees" ? <TreesPicture data={data} state={state} f={f} /> : null}
          {kind === "path" ? <PathPicture data={data} state={state} f={f} /> : null}
          {kind === "neurons" ? <NeuronsPicture data={data} state={state} f={f} /> : null}
          {kind === "cut" ? <CutPicture data={data} state={state} f={f} /> : null}
        </svg>
        {kind === "line" ? (
          <>
            {handle("a", `Left end of the line, ${data.y.label}`, { x: f.L, y: f.py(state.a) }, "y")}
            {handle("b", `Right end of the line, ${data.y.label}`, { x: f.R, y: f.py(state.b) }, "y")}
          </>
        ) : null}
        {data.drag ? handle("a", `${data.drag.label}, ${data.y.label}${free ? ` and ${data.x.label}` : ""}`, { x: f.px(state.b), y: f.py(state.a) }, "y") : null}
        {data.valley && !out
          ? handle("a", `Ball, ${data.x.label}`, { x: f.px(state.a), y: tries ? f.B : f.py(lineError(data.valley.points, state.a, data.valley.start)) }, "x")
          : null}
        {data.spread ? handle("a", `Top dot of ${data.spread.groups[1].label}, ${data.y.label}`, { x: f.px(2), y: f.py(state.a) }, "y") : null}
        {track ? handle("a", "Bendiness, how many columns the curve is made from", { x: track.x, y: track.y(state.a) }, "y") : null}
        {data.chance ? (
          <>
            {handle("a", `Where the chance is 50 percent, ${data.x.label}`, { x: f.px(state.a), y: f.py(0.5) }, "x")}
            {handle("b", `Where the chance is 90 percent, ${data.x.label}`, { x: f.px(state.b), y: f.py(0.9) }, "x")}
          </>
        ) : null}
        {data.path ? handle("a", data.x.label, { x: f.px(state.a), y: f.py(data.points!.find((p) => p[0] === state.a)![1]) }, "x") : null}
        {data.read ? handle("a", data.x.label, { x: f.px(state.a), y: f.B }, "x") : null}
        {data.arrow ? handle("a", `Tip of ${data.arrow.moving.label}, ${data.y.label} and ${data.x.label}`, { x: f.px(state.b), y: f.py(state.a) }, "y") : null}
        {kind === "cut" || kind === "profit" || kind === "threshold" ? handle("a", `Border, ${data.x.label}`, { x: f.px(state.a), y: f.B }, "x") : null}
      </div>
      {data.arrow ? (
        <Scale value={cosine(data.arrow.fixed.to, [state.b, state.a])} words={["opposite", "right angle", "same way"]} />
      ) : free ? (
        <Scale value={correlation(dragPoints(data, state))} words={["opposite", "neither", "together"]} />
      ) : null}
      <p
        aria-live="polite"
        className={cn("mt-2 min-h-[4.5rem] px-1 text-[15px] font-semibold leading-6 sm:min-h-12", done && !data.percent ? "text-emerald-700 dark:text-emerald-300" : "text-foreground")}
      >
        {plotSentence(data, state)}
      </p>
    </BeatFrame>
  );
}

// ---------- the thing to drag ----------

type HandleProps = {
  label: string;
  at: { x: number; y: number };
  size: { w: number; h: number };
  axis: "x" | "y";
  value: number;
  range: [number, number];
  keyStep: number;
  glide: boolean;
  /** Where the handle's centre should go, in picture pixels. */
  onPixel: (px: number, py: number) => void;
  onValue: (value: number) => void;
  /** A dot that also moves sideways: the left and right arrow keys move this value. */
  across?: { value: number; keyStep: number; onValue: (value: number) => void };
};

/**
 * A ring on a 44 pixel target. It is an HTML element over the picture, because phones ignore
 * touch-action inside an SVG. Only the ring holds the touch: the rest of the picture scrolls the page.
 */
function Handle({ label, at, size, axis, value, range, keyStep: by, glide, onPixel, onValue, across }: HandleProps) {
  // From the pointer to the ring's centre, so the ring does not jump when it is picked up.
  const grab = useRef<{ dx: number; dy: number } | null>(null);
  const local = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.parentElement!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const end = () => {
    grab.current = null;
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (across && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      across.onValue(across.value + (e.key === "ArrowRight" ? across.keyStep : -across.keyStep));
      return;
    }
    const to: Record<string, number> = {
      ArrowUp: value + by,
      ArrowRight: value + by,
      ArrowDown: value - by,
      ArrowLeft: value - by,
      PageUp: value + by * 10,
      PageDown: value - by * 10,
      Home: range[0],
      End: range[1],
    };
    if (!(e.key in to)) return;
    e.preventDefault();
    onValue(to[e.key]);
  };
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation={axis === "x" ? "horizontal" : "vertical"}
      aria-valuemin={range[0]}
      aria-valuemax={range[1]}
      aria-valuenow={value}
      aria-valuetext={across ? `${sayNumber(value)} up, ${sayNumber(across.value)} across` : sayNumber(value)}
      style={{ left: `${(at.x / size.w) * 100}%`, top: `${(at.y / size.h) * 100}%` }}
      className={cn(
        "absolute flex size-11 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none items-center justify-center rounded-full active:cursor-grabbing",
        glide && "transition-[left,top] duration-200 motion-reduce:transition-none",
        FOCUS_RING
      )}
      onKeyDown={onKeyDown}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        const p = local(e);
        grab.current = { dx: at.x - p.x, dy: at.y - p.y };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!grab.current) return;
        const p = local(e);
        onPixel(p.x + grab.current.dx, p.y + grab.current.dy);
      }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <span className="size-5 rounded-full border-4 border-blue-600 bg-card dark:border-blue-400" />
    </div>
  );
}

// ---------- the pictures ----------

function Axes({ data, state, f, h }: PictureProps & { h: number }) {
  const range = plotRange(data, state.big);
  // On a path each dot has its own label, often a year. A narrow picture shows every second or third one.
  const every = Math.ceil(((data.points?.length ?? 0) * 44) / (f.R - f.L));
  const xTicks = data.spread ? [] : data.path ? data.points!.map((p) => p[0]).filter((_, i) => i % every === 0) : axisTicks(...range.x, Math.max(3, Math.min(8, (f.R - f.L) / 70)));
  // The height of a valley is an average square, which has no unit a learner can read. Only its shape matters.
  const yTicks = data.chance ? [0, 0.5, 1] : data.profit || data.threshold ? [0, 1] : data.valley || data.draw ? [] : data.percent && state.big ? percentTicks(...range.y) : axisTicks(...range.y, 4);
  return (
    <g>
      {yTicks.map((t) => (
        <g key={t}>
          <line x1={f.L} x2={f.R} y1={f.py(t)} y2={f.py(t)} strokeWidth={1} className="stroke-border" />
          <text x={f.L - 14} y={f.py(t) + 4} textAnchor="end" className={cn(NEUTRAL.mutedText, TEXT, "tabular-nums")}>
            {data.profit || data.threshold ? (t ? "Yes" : "No") : tickText(t)}
          </text>
        </g>
      ))}
      <line x1={f.L} x2={f.R} y1={f.B} y2={f.B} strokeWidth={1} className={NEUTRAL.faintStroke} />
      {xTicks.map((t) => (
        <text key={t} x={f.px(t)} y={f.B + 22} textAnchor="middle" className={cn(NEUTRAL.mutedText, TEXT, "tabular-nums")}>
          {data.path ? t : tickText(t)}
        </text>
      ))}
      <text x={(f.L + f.R) / 2} y={h - 8} textAnchor="middle" className={cn(NEUTRAL.text, TEXT, "font-medium")}>
        {data.x.label}
      </text>
      <text x={8} y={16} className={cn(NEUTRAL.text, TEXT, "font-medium")}>
        {data.y.label}
      </text>
    </g>
  );
}

function Dots({ data, f }: Omit<PictureProps, "state">) {
  return (data.points ?? []).map(([x, y], i) => <circle key={i} cx={f.px(x)} cy={f.py(y)} r={5} strokeWidth={1.5} className="fill-foreground stroke-card" />);
}

function LinePicture({ data, state, f }: PictureProps) {
  const clip = useId().replace(/:/g, "");
  const { slope, start } = lineOf(data, state);
  return (
    <g>
      <clipPath id={clip}>
        <rect x={f.L} y={f.T} width={f.R - f.L} height={f.B - f.T} />
      </clipPath>
      {data.line?.squares ? (
        <g clipPath={`url(#${clip})`}>
          {(data.points ?? []).map((p, i) => {
            const s = missSquare(f, p, slope * p[0] + start);
            return <rect key={i} x={s.x} y={s.y} width={s.size} height={s.size} strokeWidth={1.5} className={cn(TONES.warn.stroke, "fill-amber-500/20")} />;
          })}
        </g>
      ) : null}
      <line x1={f.L} y1={f.py(state.a)} x2={f.R} y2={f.py(state.b)} strokeWidth={3} strokeLinecap="round" className={TONES.accent.stroke} />
      <Dots data={data} f={f} />
    </g>
  );
}

const FOLLOW = {
  mean: { label: "Mean", of: mean, stroke: TONES.warn.stroke, text: TONES.warn.text, dash: undefined },
  median: { label: "Median", of: median, stroke: "stroke-teal-600 dark:stroke-teal-400", text: "fill-teal-800 dark:fill-teal-200", dash: "7 5" },
};

function Averages({ data, state, f }: PictureProps) {
  const ys = dragValues(data, state);
  const follow = data.drag!.follow.flatMap((k) => (k === "mean" || k === "median" ? [{ ...FOLLOW[k], y: f.py(FOLLOW[k].of(ys)) }] : []));
  const labelY = spreadLabels(follow.map((l) => l.y), 16);
  return follow.map((l, i) => (
    <g key={l.label}>
      <line x1={f.L} x2={f.R} y1={l.y} y2={l.y} strokeWidth={2.5} strokeDasharray={l.dash} className={l.stroke} />
      <text x={f.R + 6} y={labelY[i] + 4} className={cn(l.text, TEXT, "font-semibold")}>
        {l.label}
      </text>
    </g>
  ));
}

/** The best line for every dot, and the one the other dots would have. The gap between them is what one dot did. */
function BestLines({ data, state, f }: PictureProps) {
  const clip = useId().replace(/:/g, "");
  const [lo, hi] = plotRange(data).x;
  const lines = [
    { label: "Without", pts: data.points ?? [], width: 2, dash: "7 5", stroke: NEUTRAL.doneStroke, text: NEUTRAL.text },
    { label: "With", pts: dragPoints(data, state), width: 3, dash: undefined, stroke: TONES.accent.stroke, text: TONES.accent.text },
  ].map((l) => {
    const { slope, start } = bestLine(l.pts);
    return { ...l, y1: f.py(slope * lo + start), y2: f.py(slope * hi + start) };
  });
  // A steep line leaves the picture before the right edge, so its name stays at the top or the bottom.
  const labelY = spreadLabels(lines.map((l) => Math.min(f.B, Math.max(f.T, l.y2))), 16);
  return (
    <g>
      <clipPath id={clip}>
        <rect x={f.L} y={f.T} width={f.R - f.L} height={f.B - f.T} />
      </clipPath>
      {lines.map((l, i) => (
        <g key={l.label}>
          <line x1={f.L} y1={l.y1} x2={f.R} y2={l.y2} strokeWidth={l.width} strokeDasharray={l.dash} clipPath={`url(#${clip})`} className={l.stroke} />
          <text x={f.R + 6} y={labelY[i] + 4} className={cn(l.text, TEXT, "font-semibold")}>
            {l.label}
          </text>
        </g>
      ))}
    </g>
  );
}

/**
 * Where a correlation or a cosine is between -1 and 1: a bar that grows from 0, not a dot, because a dot on a
 * track looks like something to drag. The sentence under it says the number.
 */
function Scale({ value, words }: { value: number; words: [string, string, string] }) {
  return (
    <div aria-hidden className="mx-3 mt-2 text-[12px] text-muted-foreground sm:text-[13px]">
      <div className="relative h-4">
        <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-muted-foreground/45" />
        {[0, 50, 100].map((at) => (
          <span key={at} style={{ left: `${at}%` }} className="absolute top-0 h-4 w-0.5 -translate-x-1/2 bg-muted-foreground/45" />
        ))}
        <span
          style={{ left: `${50 + Math.min(0, value) * 50}%`, width: `${Math.abs(value) * 50}%` }}
          className={cn("absolute top-1/2 h-2 min-w-0.5 -translate-y-1/2", TONES.accent.bar)}
        />
      </div>
      <div className="mt-1 grid grid-cols-3">
        <span>{`-1: ${words[0]}`}</span>
        <span className="text-center">{`0: ${words[1]}`}</span>
        <span className="text-right">{`1: ${words[2]}`}</span>
      </div>
    </div>
  );
}

function DragPicture({ data, state, f }: PictureProps) {
  const drag = data.drag!;
  const x = f.px(state.b);
  const y = f.py(state.a);
  // Above the ring, or below it when there is no room above.
  const nameY = y - 18 < f.T + 8 ? y + 28 : y - 18;
  return (
    <g>
      {drag.follow.includes("correlation") ? null : (
        <line x1={x} x2={x} y1={f.T} y2={f.B} strokeWidth={1.5} strokeDasharray="2 4" className={NEUTRAL.faintStroke} />
      )}
      {drag.follow.includes("line") ? <BestLines data={data} state={state} f={f} /> : <Averages data={data} state={state} f={f} />}
      <Dots data={data} f={f} />
      <text x={x} y={nameY} textAnchor="middle" className={cn(NEUTRAL.text, LABEL_HALO, TEXT, "font-semibold")}>
        {drag.label}
      </text>
    </g>
  );
}

function ValleyPicture({ data, state, f, out }: PictureProps & { out: boolean }) {
  const { points, start, tangent } = data.valley!;
  const [lo, hi] = plotRange(data, state.big).x;
  const at = (s: number): [number, number] => [f.px(s), f.py(lineError(points, s, start))];
  const curve = Array.from({ length: 121 }, (_, i) => at(lo + ((hi - lo) * i) / 120))
    .map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join("");
  const [bx, by] = at(state.a);
  // The slope of the curve in pixels: how far it falls for one pixel to the right.
  const rise = (slopeDerivative(points, state.a, start) * (f.py(1) - f.py(0))) / (f.px(1) - f.px(0));
  const half = 38 / Math.hypot(1, rise);
  return (
    <g>
      <path d={curve} fill="none" strokeWidth={2.5} strokeLinejoin="round" className="stroke-foreground" />
      {state.trail.map((s, i) => {
        const [x, y] = at(s);
        return <circle key={i} cx={x} cy={y} r={4.5} className={cn(TONES.accent.solidFill, "opacity-50")} />;
      })}
      {tangent && !out ? (
        <line x1={bx - half} y1={by - half * rise} x2={bx + half} y2={by + half * rise} strokeWidth={3.5} strokeLinecap="round" className={TONES.warn.stroke} />
      ) : null}
    </g>
  );
}

function CutPicture({ data, state, f }: PictureProps) {
  const sides = splitAt(data.points ?? [], state.a);
  const x = f.px(state.a);
  return (
    <g>
      <rect x={x} y={f.T} width={f.R - x} height={f.B - f.T} className="fill-blue-600/[0.07] dark:fill-blue-400/10" />
      <line x1={x} x2={x} y1={f.T} y2={f.B} strokeWidth={3} className={TONES.accent.stroke} />
      <line x1={f.L} x2={x} y1={f.py(sides.left)} y2={f.py(sides.left)} strokeWidth={2.5} className={TONES.warn.stroke} />
      <line x1={x} x2={f.R} y1={f.py(sides.right)} y2={f.py(sides.right)} strokeWidth={2.5} className={TONES.warn.stroke} />
      <Dots data={data} f={f} />
    </g>
  );
}
