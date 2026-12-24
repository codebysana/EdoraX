// Plot as a pure model: dots on two axes and one thing the learner drags. A
// plot holds exactly one of these: `line` (both ends move, with an optional
// square on each miss), `drag` (one more dot, with an average, the best line or
// the correlation that answers to it),
// `valley` (a ball on the curve of errors, with optional steps) or `cut` (a
// border that splits the dots in two). No React here, and no import but zod:
// the publisher in Edorax-core copies this file whole.
import { z } from "zod";

const num = z.number().finite();
const point = z.tuple([num, num]);
/** At most 8 parts on one picture, so at most 8 dots. */
const points = z.array(point).min(2).max(8);

const plotBaseSchema = z
  .object({
    title: z.string().min(1),
    purpose: z.string().default(""),
    limits: z.string().min(1),
    x: z.object({ label: z.string().min(1).max(44), min: num, max: num }).passthrough(),
    /** A valley takes its height from its data, so it needs no max. */
    y: z.object({ label: z.string().min(1).max(44), min: num.default(0), max: num.optional() }).passthrough(),
    points: points.optional(),
    /** A straight line across the plot. `left` and `right` are its y values at x.min and x.max. */
    line: z.object({ left: num, right: num, squares: z.boolean().default(false) }).passthrough().optional(),
    /**
     * One more dot that moves up and down. `follow` is what answers to it: the mean or the median of every
     * y value, the best straight `line`, or the `correlation`. With `correlation` the dot moves in every direction.
     */
    drag: z
      .object({ label: z.string().min(1).max(12), from: point, follow: z.array(z.enum(["mean", "median", "line", "correlation"])).min(1).max(2) })
      .passthrough()
      .optional(),
    /** x is the slope of a line with a fixed `start`. The curve is its average squared miss on `points`. */
    valley: z
      .object({
        points,
        start: num,
        at: num,
        tangent: z.boolean().default(false),
        step: z
          .object({ size: num.positive(), big: z.object({ size: num.positive(), min: num, max: num }).passthrough().optional() })
          .passthrough()
          .optional(),
      })
      .passthrough()
      .optional(),
    /** A border at one x value. Each side is predicted by its own average. */
    cut: z.object({ at: num }).passthrough().optional(),
    /** The sentence under the picture. Names in braces are filled in: see PLOT_WORDS. */
    say: z.string().min(1).max(200),
    /** Said instead of `say` when the learner reaches the best place. */
    done: z.string().min(1).max(200).optional(),
    hint: z.string().max(140).optional(),
  })
  .passthrough();

type PlotBase = z.infer<typeof plotBaseSchema>;
export type PlotKind = "line" | "drag" | "valley" | "cut";
export type Point = [number, number];

/** The names each kind can fill in, in `say` and `done`. */
export const PLOT_WORDS: Record<PlotKind, readonly string[]> = {
  line: ["slope", "start", "error"],
  drag: ["value", "mean", "median", "slope", "correlation", "without"],
  valley: ["x", "way", "error"],
  cut: ["x", "left", "right", "error"],
};

const KINDS = ["line", "drag", "valley", "cut"] as const;

/** The names this plot can fill in. A dragged dot has only the ones that go with its `follow`. */
function wordsFor(data: PlotBase, kind: PlotKind): readonly string[] {
  if (data.drag?.follow.includes("line")) return ["value", "slope", "without"];
  if (data.drag?.follow.includes("correlation")) return ["value", "correlation", "without"];
  return data.drag ? ["value", "mean", "median"] : PLOT_WORDS[kind];
}

/** Problems with the data in plain English. Empty when fine. */
export function checkPlot(data: PlotBase): string[] {
  const problems: string[] = [];
  const found = KINDS.filter((k) => data[k] !== undefined);
  if (found.length !== 1) {
    return [`a plot needs exactly one of line, drag, valley or cut, found ${found.length ? found.join(" and ") : "none"}`];
  }
  const kind = found[0];
  const { x, y } = data;
  if (x.min >= x.max) problems.push("x: min must be below max");
  const inX = (v: number) => v >= x.min && v <= x.max;

  if (data.valley) {
    if (data.points) problems.push("a valley keeps its dots in valley.points, not in points");
    if (y.max !== undefined) problems.push("a valley takes its height from its data, so leave out y.max");
    if (!data.done) problems.push("a valley needs done: what to say at the lowest place");
    if (!inX(data.valley.at)) problems.push(`valley.at ${data.valley.at} is outside x`);
    if (data.valley.points.every((p) => p[0] === 0)) problems.push("valley.points: every x is 0, so the slope changes nothing");
    else {
      const low = bestSlope(data.valley.points, data.valley.start);
      if (!inX(low)) problems.push(`the lowest place of the valley, ${sayNumber(low)}, is outside x`);
    }
    const big = data.valley.step?.big;
    if (big) {
      if (big.min > x.min || big.max < x.max) problems.push("valley.step.big: min and max must be at least as wide as x");
      if (big.size <= (data.valley.step?.size ?? 0)) problems.push("valley.step.big.size must be larger than valley.step.size");
    }
  } else {
    const top = y.max;
    if (top === undefined) problems.push("y.max is missing");
    else if (y.min >= top) problems.push("y: min must be below max");
    else {
      const inY = (v: number) => v >= y.min && v <= top;
      if (!data.points) problems.push(`a plot with ${kind} needs points`);
      (data.points ?? []).forEach((p, i) => {
        if (!inX(p[0]) || !inY(p[1])) problems.push(`point ${i + 1} (${p[0]}, ${p[1]}) is outside the axes`);
      });
      if (data.line && (!inY(data.line.left) || !inY(data.line.right))) problems.push("line: left and right must be inside y");
      if (data.drag && (!inX(data.drag.from[0]) || !inY(data.drag.from[1]))) problems.push("drag.from is outside the axes");
      if (data.drag && (data.points?.length ?? 0) > 7) problems.push("drag adds one dot, so points can hold at most 7");
    }
    const xs = (data.points ?? []).map((p) => p[0]);
    const ys = (data.points ?? []).map((p) => p[1]);
    const follow: readonly string[] = data.drag?.follow ?? [];
    const alone = follow.find((f) => f === "line" || f === "correlation");
    if (alone && follow.length > 1) problems.push(`drag.follow: ${alone} stands alone`);
    if (alone === "correlation" && ys.length && Math.min(...ys) === Math.max(...ys)) problems.push("points: every y is the same");
    if ((data.line || data.cut || alone) && xs.length && Math.min(...xs) === Math.max(...xs)) problems.push("points: every x is the same");
    else if (data.cut && xs.length && (data.cut.at <= Math.min(...xs) || data.cut.at > Math.max(...xs)))
      problems.push(`cut.at ${data.cut.at} leaves one side with no dots`);
  }
  if (data.drag && data.done) problems.push("drag has no best place, so leave out done");
  const words = wordsFor(data, kind);
  for (const key of ["say", "done"] as const) {
    for (const [, name] of (data[key] ?? "").matchAll(/\{([^}]*)\}/g)) {
      if (!words.includes(name)) problems.push(`${key}: unknown name {${name}}, use ${words.map((w) => `{${w}}`).join(", ")}`);
    }
  }
  return problems;
}

/** The schema for a ```canvas fence with `renderer: plot`. It also runs checkPlot, so bad data never reaches the picture. */
export const plotDataSchema = plotBaseSchema.superRefine((data, ctx) => {
  for (const message of checkPlot(data)) ctx.addIssue({ code: "custom", message });
});

export type PlotData = z.infer<typeof plotDataSchema>;

export function plotKind(data: PlotData): PlotKind {
  return KINDS.find((k) => data[k] !== undefined) ?? "line";
}

// ---------- maths ----------

export function mean(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** The average squared miss of a line. A miss is the prediction minus the real value. */
export function lineError(pts: Point[], slope: number, start: number): number {
  return mean(pts.map(([x, y]) => (slope * x + start - y) ** 2));
}

/** The line with the smallest average squared miss. */
export function bestLine(pts: Point[]): { slope: number; start: number } {
  const mx = mean(pts.map((p) => p[0]));
  const my = mean(pts.map((p) => p[1]));
  const slope = mean(pts.map(([x, y]) => (x - mx) * (y - my))) / mean(pts.map(([x]) => (x - mx) ** 2));
  return { slope, start: my - slope * mx };
}

/** How closely x and y move together, from -1 to 1. The same number as pandas `corr`. */
export function correlation(pts: Point[]): number {
  const mx = mean(pts.map((p) => p[0]));
  const my = mean(pts.map((p) => p[1]));
  const both = mean(pts.map(([x, y]) => (x - mx) * (y - my)));
  const r = both / Math.sqrt(mean(pts.map(([x]) => (x - mx) ** 2)) * mean(pts.map(([, y]) => (y - my) ** 2)));
  return Math.min(1, Math.max(-1, r));
}

/** The slope with the smallest error when the starting value stays fixed. */
export function bestSlope(pts: Point[], start: number): number {
  return mean(pts.map(([x, y]) => x * (y - start))) / mean(pts.map(([x]) => x * x));
}

/** How the error changes when the slope grows by a little. */
export function slopeDerivative(pts: Point[], slope: number, start: number): number {
  return mean(pts.map(([x, y]) => 2 * (slope * x + start - y) * x));
}

/** One step of gradient descent on the slope. */
export function stepSlope(pts: Point[], slope: number, start: number, size: number): number {
  return slope - size * slopeDerivative(pts, slope, start);
}

/** The average of each side of a cut, and the average squared miss when each dot is predicted by its side. */
export function splitAt(pts: Point[], cut: number): { left: number; right: number; error: number } {
  const l = pts.filter((p) => p[0] < cut).map((p) => p[1]);
  const r = pts.filter((p) => p[0] >= cut).map((p) => p[1]);
  const left = mean(l);
  const right = mean(r);
  const error = (l.reduce((a, v) => a + (v - left) ** 2, 0) + r.reduce((a, v) => a + (v - right) ** 2, 0)) / pts.length;
  return { left, right, error };
}

/** The smallest error any cut can reach: one cut between each pair of neighbours. */
export function bestSplitError(pts: Point[]): number {
  const xs = [...new Set(pts.map((p) => p[0]))].sort((a, b) => a - b);
  return Math.min(...xs.slice(1).map((x) => splitAt(pts, x).error));
}

// ---------- state ----------

/** What the learner has moved. Only the values of the plot's own kind change. */
export type PlotState = {
  /** Line: y at the left end. Drag: the dot's y. Valley: the slope. Cut: the border. */
  a: number;
  /** Line: y at the right end. Drag: the dot's x. */
  b: number;
  /** Valley: where the ball stood before each step. */
  trail: number[];
  /** Valley: big steps are on, and x is wider. */
  big: boolean;
};

export function startPlot(data: PlotData, big = false): PlotState {
  const a = data.line?.left ?? data.drag?.from[1] ?? data.valley?.at ?? data.cut?.at ?? 0;
  return { a, b: data.line?.right ?? data.drag?.from[0] ?? 0, trail: [], big };
}

/** The x and y ranges on screen. */
export function plotRange(data: PlotData, big = false): { x: [number, number]; y: [number, number] } {
  const wide = big ? data.valley?.step?.big : undefined;
  const x: [number, number] = wide ? [wide.min, wide.max] : [data.x.min, data.x.max];
  if (!data.valley) return { x, y: [data.y.min, data.y.max ?? data.y.min + 1] };
  const { points: pts, start } = data.valley;
  return { x, y: [0, Math.max(lineError(pts, x[0], start), lineError(pts, x[1], start)) * 1.04] };
}

/** The range one handle can move in. */
export function handleRange(data: PlotData, big = false, handle: "a" | "b" = "a"): [number, number] {
  const r = plotRange(data, big);
  if (data.valley || (data.drag && handle === "b")) return r.x;
  if (!data.cut) return r.y;
  const xs = (data.points ?? []).map((p) => p[0]);
  const gap = (r.x[1] - r.x[0]) / 200;
  return [Math.min(...xs) + gap, Math.max(...xs) - gap];
}

/** A round step near `rough`: 1, 2 or 5 times a power of ten. */
export function roundStep(rough: number): number {
  if (!(rough > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(rough));
  const f = rough / p;
  return (f <= 1.5 ? 1 : f <= 3.5 ? 2 : f <= 7.5 ? 5 : 10) * p;
}

/** Move a handle. The value is rounded to a clean number and kept inside its range. */
export function movePlot(data: PlotData, state: PlotState, handle: "a" | "b", value: number): PlotState {
  const [lo, hi] = handleRange(data, state.big, handle);
  const step = roundStep((hi - lo) / 500);
  const clean = Number((Math.round(value / step) * step).toPrecision(12));
  return { ...state, [handle]: Math.min(hi, Math.max(lo, clean)), trail: [] };
}

/** How far one arrow key moves a handle. Page Up and Page Down move ten of these. */
export function keyStep(data: PlotData, big = false, handle: "a" | "b" = "a"): number {
  const [lo, hi] = handleRange(data, big, handle);
  return roundStep((hi - lo) / 100);
}

/** One step down the valley, from where the ball is now. */
export function stepPlot(data: PlotData, state: PlotState): PlotState {
  const v = data.valley;
  if (!v?.step) return state;
  const size = (state.big && v.step.big?.size) || v.step.size;
  return { ...state, a: stepSlope(v.points, state.a, v.start, size), trail: [...state.trail, state.a] };
}

/** The ball left the picture. */
export function isOut(data: PlotData, state: PlotState): boolean {
  if (!data.valley) return false;
  const [lo, hi] = plotRange(data, state.big).x;
  return state.a < lo || state.a > hi;
}

/** The slope and starting value of the line through both ends. */
export function lineOf(data: PlotData, state: PlotState): { slope: number; start: number } {
  const slope = (state.b - state.a) / (data.x.max - data.x.min);
  return { slope, start: state.a - slope * data.x.min };
}

/** Every y value, with the dragged dot last. */
export function dragValues(data: PlotData, state: PlotState): number[] {
  return [...(data.points ?? []).map((p) => p[1]), state.a];
}

/** Every dot, with the dragged one last. */
export function dragPoints(data: PlotData, state: PlotState): Point[] {
  return [...(data.points ?? []), [state.b, state.a]];
}

/** The learner reached the best place. */
export function isDone(data: PlotData, state: PlotState): boolean {
  const pts = data.points ?? [];
  if (data.line) {
    const now = lineOf(data, state);
    const best = bestLine(pts);
    const [lo, hi] = plotRange(data).y;
    // A hand on a phone cannot hit the exact best line, so close to it counts.
    return lineError(pts, now.slope, now.start) <= 1.6 * lineError(pts, best.slope, best.start) + ((hi - lo) * 0.01) ** 2;
  }
  if (data.valley) {
    // Steps can land closer than a finger can, so they have to.
    const near = (data.x.max - data.x.min) / (state.trail.length ? 700 : 200);
    return Math.abs(state.a - bestSlope(data.valley.points, data.valley.start)) <= near;
  }
  if (data.cut) return splitAt(pts, state.a).error <= bestSplitError(pts) * (1 + 1e-9);
  return false;
}

// ---------- words ----------

/** A number as people read it in a sentence: "157", "64.1", "minus 171", "26.1 million". */
export function sayNumber(value: number): string {
  const size = Math.abs(value);
  const text = (v: number, digits: number) => Number(v.toFixed(digits)).toLocaleString("en-US", { maximumFractionDigits: digits });
  const words = size >= 1e9 ? `${text(size / 1e9, 1)} billion` : size >= 1e6 ? `${text(size / 1e6, 1)} million` : text(size, size >= 100 ? 0 : 1);
  return value < 0 && words !== "0" ? `minus ${words}` : words;
}

/** A correlation in a sentence: "0.05", "minus 0.32". It says 1 only for a perfect line, so 0.997 stays 0.997. */
export function sayCorrelation(r: number): string {
  let digits = 2;
  while (digits < 6 && Math.abs(r) < 1 - 1e-9 && Math.abs(Number(r.toFixed(digits))) === 1) digits += 1;
  const text = String(Math.abs(Number(r.toFixed(digits))));
  return r < 0 && text !== "0" ? `minus ${text}` : text;
}

/** A short number for an axis: "0", "1,500", "50k", "2M". */
export function tickText(value: number): string {
  const size = Math.abs(value);
  const cut = (v: number) => String(Number(v.toFixed(2)));
  if (size >= 1e6) return `${cut(value / 1e6)}M`;
  if (size >= 1e4) return `${cut(value / 1e3)}k`;
  return Number(value.toFixed(4)).toLocaleString("en-US");
}

/** Round tick values inside a range, about `want` of them. */
export function axisTicks(lo: number, hi: number, want: number): number[] {
  const step = roundStep((hi - lo) / want);
  const out: number[] = [];
  for (let k = Math.ceil(lo / step - 1e-9); k * step <= hi + step * 1e-9; k += 1) out.push(Number((k * step).toPrecision(12)));
  return out;
}

/** The values the sentence can use. */
export function plotWords(data: PlotData, state: PlotState): Record<string, string> {
  if (data.line) {
    const { slope, start } = lineOf(data, state);
    return { slope: sayNumber(slope), start: sayNumber(start), error: sayNumber(lineError(data.points ?? [], slope, start)) };
  }
  if (data.drag) {
    const all = dragPoints(data, state);
    const others = data.points ?? [];
    const value = sayNumber(state.a);
    if (data.drag.follow.includes("line")) return { value, slope: sayNumber(bestLine(all).slope), without: sayNumber(bestLine(others).slope) };
    if (data.drag.follow.includes("correlation"))
      return { value, correlation: sayCorrelation(correlation(all)), without: sayCorrelation(correlation(others)) };
    const ys = dragValues(data, state);
    return { value, mean: sayNumber(mean(ys)), median: sayNumber(median(ys)) };
  }
  if (data.valley) {
    const { points: pts, start } = data.valley;
    const way = slopeDerivative(pts, state.a, start) < 0 ? "right" : "left";
    return { x: sayNumber(state.a), way, error: sayNumber(lineError(pts, state.a, start)) };
  }
  const s = splitAt(data.points ?? [], state.a);
  return { x: sayNumber(state.a), left: sayNumber(s.left), right: sayNumber(s.right), error: sayNumber(s.error) };
}

/** The one sentence under the picture. */
export function plotSentence(data: PlotData, state: PlotState): string {
  const n = state.trail.length;
  const before = n ? `Step ${n}. ` : "";
  if (isOut(data, state)) return `${before}The ball jumped to ${sayNumber(state.a)}, outside the picture. The steps are too big.`;
  const words = plotWords(data, state);
  const template = data.done && isDone(data, state) ? data.done : data.say;
  return before + template.replace(/\{([^}]*)\}/g, (_, name: string) => words[name] ?? "");
}

function followText(drag: NonNullable<PlotData["drag"]>): string {
  if (drag.follow.includes("line")) return "with the best straight line for every dot, and a dashed one for the dots without it";
  if (drag.follow.includes("correlation")) return "and a scale from -1 to 1 for the correlation";
  return `with a line for the ${drag.follow.join(" and the ")}`;
}

/** What the picture shows, for a learner who cannot see it. */
export function describePlot(data: PlotData): string {
  const axes = `Across: ${data.x.label}. Up: ${data.y.label}.`;
  if (data.valley) return `${data.title}. A curve shaped like a valley, with a ball on it. ${axes}`;
  const dots = (data.points ?? []).map(([x, y]) => `${sayNumber(x)} and ${sayNumber(y)}`).join("; ");
  const extra = data.line
    ? `A straight line${data.line.squares ? " with a square on each miss" : ""}.`
    : data.drag
      ? `One more dot, ${data.drag.label}, ${followText(data.drag)}.`
      : "A border that splits the dots into two sides, with a line for the average of each side.";
  return `${data.title}. ${axes} Dots at ${dots}. ${extra}`;
}

// ---------- geometry ----------

export type PlotFrame = {
  L: number;
  R: number;
  T: number;
  B: number;
  px: (x: number) => number;
  py: (y: number) => number;
  toX: (px: number) => number;
  toY: (py: number) => number;
};

/** Where the plot area sits in a picture of `w` by `h` pixels. */
export function plotFrame(data: PlotData, big: boolean, w: number, h: number): PlotFrame {
  const { x, y } = plotRange(data, big);
  const L = data.valley ? 20 : 50;
  // Room for a name beside each line, or for half the name of a dot at the edge.
  const R = w - (!data.drag ? 18 : data.drag.follow.includes("correlation") ? 40 : 58);
  const T = 34;
  const B = h - 48;
  return {
    L,
    R,
    T,
    B,
    px: (v) => L + ((v - x[0]) / (x[1] - x[0])) * (R - L),
    py: (v) => B - ((v - y[0]) / (y[1] - y[0])) * (B - T),
    toX: (p) => x[0] + ((p - L) / (R - L)) * (x[1] - x[0]),
    toY: (p) => y[0] + ((B - p) / (B - T)) * (y[1] - y[0]),
  };
}

/** The square drawn on one miss, as wide as the miss is tall. It opens to the side with room. */
export function missSquare(f: PlotFrame, p: Point, predicted: number): { x: number; y: number; size: number } {
  const y1 = f.py(p[1]);
  const y2 = f.py(predicted);
  const size = Math.abs(y1 - y2);
  const x = f.px(p[0]);
  return { x: x + size > f.R ? x - size : x, y: Math.min(y1, y2), size };
}

/** Moves label heights apart until each has `gap` pixels, keeping their order. */
export function spreadLabels(ys: number[], gap: number): number[] {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y || a.i - b.i);
  const out = [...ys];
  for (let k = 1; k < order.length; k += 1) {
    const above = order[k - 1].i;
    const below = order[k].i;
    const short = gap - (out[below] - out[above]);
    if (short > 0) {
      out[above] -= short / 2;
      out[below] += short / 2;
    }
  }
  return out;
}
