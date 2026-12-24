// Plot as a pure model: dots on two axes and one thing the learner drags. A
// plot holds exactly one of these: `line` (both ends move, with an optional
// square on each miss), `drag` (one more dot, with an average, the best line or
// the correlation that answers to it),
// `valley` (a ball on the curve of errors, with optional steps), `cut` (a border
// that splits the dots in two), `spread` (a group pulled apart), `bend` (a curve
// from stiff to bendy), `draw` (the same score drawn again and again), `percent`
// (an axis that counts in percent), `chance` (an S-curve over yes and no),
// `profit` (a cut-off that earns or loses money), `threshold` (the same cut-off
// with precision and recall), `trees` (many trees and their average), `path` (a
// value that changes over time), `neurons` (borders from small networks), `read`
// (an estimate read off the line) or `arrow` (two directions and their cosine).
// No React here, and no import but zod:
// the publisher in Edorax-core copies this file whole.
import { z } from "zod";

const num = z.number().finite();
const point = z.tuple([num, num]);
const points = z.array(point).min(2).max(12);
const group = z.object({ label: z.string().min(1).max(12), values: z.array(num).min(3).max(6) }).passthrough();

const plotBaseSchema = z
  .object({
    title: z.string().min(1),
    purpose: z.string().default(""),
    limits: z.string().min(1),
    /** Two groups stand side by side, so a spread needs no min and max here. */
    x: z.object({ label: z.string().min(1).max(44), min: num.default(0), max: num.optional() }).passthrough(),
    /** A valley and a draw take their height from their data, so they need no max. */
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
        /** The curve stays hidden, and each try leaves a dot. */
        tries: z.boolean().default(false),
        step: z
          .object({ size: num.positive(), big: z.object({ size: num.positive(), min: num, max: num }).passthrough().optional() })
          .passthrough()
          .optional(),
      })
      .passthrough()
      .optional(),
    /** A border at one x value. Each side is predicted by its own average. */
    cut: z.object({ at: num }).passthrough().optional(),
    /** Two groups with the same average. The learner drags the top dot of the second one, and the whole group stretches. */
    spread: z.object({ groups: z.tuple([group, group]) }).passthrough().optional(),
    /** The best curve through `points` made from 1 to `max` columns: x, then x squared, and so on. `fresh` are dots it never saw. */
    bend: z.object({ fresh: z.array(point).min(2).max(8), max: z.number().int().min(2).max(11) }).passthrough().optional(),
    /** One miss for each test case. Every draw picks `size` of them and averages them into one score. With `back`, a case goes back in the bag after each pick, so it can come twice. */
    draw: z
      .object({ misses: z.array(num.min(0)).min(5).max(60), size: z.number().int().min(2).max(30), back: z.boolean().default(false) })
      .passthrough()
      .optional(),
    /** A bar of `size` percent on each dot, and a switch to an axis that counts in percent. */
    percent: z.object({ size: num.min(5).max(100) }).passthrough().optional(),
    /** An S-curve over dots that are 1 for yes and 0 for no. `middle` and `sure` are where the chance is 50 and 90 percent. */
    chance: z.object({ middle: num, sure: num }).passthrough().optional(),
    /** A cut-off on a score. Every dot at or right of it costs `cost`, and earns `gain` when it is a yes (1). */
    profit: z.object({ at: num, cost: num.positive(), gain: num.positive() }).passthrough().optional(),
    /** Each tree learns from its own random pick of the dots and asks `depth` questions in a row. */
    trees: z.object({ depth: z.number().int().min(1).max(3).default(2) }).passthrough().optional(),
    /** The dots joined by a line, with a ring that moves from one to the next. */
    path: z.object({ at: num }).passthrough().optional(),
    /** `points` are the no dots. Each step is the yes area of a real network with one more neuron, as a closed shape. */
    neurons: z.object({ yes: z.array(point).min(2).max(8), steps: z.array(z.array(point).min(3).max(24)).min(2).max(5) }).passthrough().optional(),
    /** The same picture as a profit, with what was caught, missed and flagged by mistake. */
    threshold: z.object({ at: num }).passthrough().optional(),
    /** Go up from the x axis to the line and left to the answer. The line is the best one for `points`, or give its two ends. */
    read: z.object({ at: num, left: num.optional(), right: num.optional() }).passthrough().optional(),
    /** Two arrows from (0, 0). The learner drags the tip of `moving`. */
    arrow: z
      .object({
        fixed: z.object({ label: z.string().min(1).max(12), to: point }).passthrough(),
        moving: z.object({ label: z.string().min(1).max(12), to: point }).passthrough(),
      })
      .passthrough()
      .optional(),
    /** The sentence under the picture. Names in braces are filled in: see PLOT_WORDS. */
    say: z.string().min(1).max(200),
    /** Said instead of `say` when the learner reaches the best place. */
    done: z.string().min(1).max(200).optional(),
    hint: z.string().max(140).optional(),
  })
  .passthrough();

type PlotBase = z.infer<typeof plotBaseSchema>;
const KINDS = ["line", "drag", "valley", "cut", "spread", "bend", "draw", "percent", "chance", "profit", "trees", "path", "neurons", "threshold", "read", "arrow"] as const;
export type PlotKind = (typeof KINDS)[number];
export type Point = [number, number];

/** The names each kind can fill in, in `say` and `done`. */
export const PLOT_WORDS: Record<PlotKind, readonly string[]> = {
  line: ["slope", "start", "error"],
  drag: ["value", "mean", "median", "slope", "correlation", "without"],
  valley: ["x", "way", "error", "derivative"],
  cut: ["x", "left", "right", "error"],
  spread: ["mean", "first", "second"],
  bend: ["columns", "known", "fresh"],
  draw: ["score", "low", "high", "count"],
  percent: ["small", "large"],
  chance: ["middle", "sure", "right", "count"],
  profit: ["x", "calls", "yes", "profit"],
  trees: ["count", "move"],
  path: ["x", "y", "first", "times"],
  neurons: ["neurons", "right", "count"],
  threshold: ["x", "caught", "missed", "alarms", "precision", "recall"],
  read: ["x", "y", "slope", "start"],
  arrow: ["cosine", "length", "x", "y"],
};

/** How many draws or tries stay on the picture. */
export const MAX_DRAWS = 40;
export const MAX_TRIES = 12;
export const MAX_TREES = 30;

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
    return [`a plot needs exactly one of ${KINDS.join(", ")}, found ${found.length ? found.join(" and ") : "none"}`];
  }
  const kind = found[0];
  const { y } = data;
  const x = { min: data.x.min, max: data.x.max ?? Infinity };
  if (data.x.max === undefined && !data.spread) problems.push("x.max is missing");
  if (x.min >= x.max) problems.push("x: min must be below max");
  const inX = (v: number) => v >= x.min && v <= x.max;

  if (data.draw) {
    if (data.points) problems.push("a draw keeps its numbers in draw.misses, not in points");
    const { misses, size, back } = data.draw;
    if (!back && size >= misses.length) problems.push("draw.size must be smaller than the number of misses, or use back: true");
    else {
      // The dice are fixed, so every score a learner can see is known here.
      const scores = Array.from({ length: MAX_DRAWS }, (_, n) => drawScore(misses, size, n, back));
      const [lo, hi] = [Math.min(...scores), Math.max(...scores)];
      if (!inX(lo) || !inX(hi)) problems.push(`x must hold every draw, from ${sayNumber(lo)} to ${sayNumber(hi)}`);
    }
  } else if (data.valley) {
    if (data.points) problems.push("a valley keeps its dots in valley.points, not in points");
    if (y.max !== undefined) problems.push("a valley takes its height from its data, so leave out y.max");
    if (!data.done) problems.push("a valley needs done: what to say at the lowest place");
    if (!inX(data.valley.at)) problems.push(`valley.at ${data.valley.at} is outside x`);
    if (data.valley.points.every((p) => p[0] === 0)) problems.push("valley.points: every x is 0, so the slope changes nothing");
    else {
      const low = bestSlope(data.valley.points, data.valley.start);
      if (!inX(low)) problems.push(`the lowest place of the valley, ${sayNumber(low)}, is outside x`);
    }
    if (data.valley.tries && (data.valley.tangent || data.valley.step)) problems.push("valley.tries hides the curve, so leave out tangent and step");
    const big = data.valley.step?.big;
    if (big) {
      if (big.min > x.min || big.max < x.max) problems.push("valley.step.big: min and max must be at least as wide as x");
      if (big.size <= (data.valley.step?.size ?? 0)) problems.push("valley.step.big.size must be larger than valley.step.size");
    }
  } else {
    const yesNo = data.chance ?? data.profit ?? data.threshold;
    const top = yesNo ? 1 : y.max;
    if (yesNo && (data.points ?? []).some((p) => p[1] !== 0 && p[1] !== 1)) problems.push(`points: with ${kind}, y is 1 for yes and 0 for no`);
    if (top === undefined) problems.push("y.max is missing");
    else if (y.min >= top) problems.push("y: min must be below max");
    else {
      const inY = (v: number) => v >= y.min && v <= top;
      if (data.spread) problems.push(...checkSpread(data.spread.groups, inY));
      if (data.spread && data.points) problems.push("a spread keeps its dots in spread.groups, not in points");
      if (data.arrow) {
        if (data.points) problems.push("an arrow has no points");
        for (const key of ["fixed", "moving"] as const) {
          const [ax, ay] = data.arrow[key].to;
          if (!inX(ax) || !inY(ay)) problems.push(`arrow.${key} is outside the axes`);
          if (ax === 0 && ay === 0) problems.push(`arrow.${key} has no length, so it has no direction`);
        }
        if (!inX(0) || !inY(0)) problems.push("arrow: x and y must include 0, where both arrows start");
      }
      if (data.threshold && !inX(data.threshold.at)) problems.push(`threshold.at ${data.threshold.at} is outside x`);
      if (data.threshold && !(data.points ?? []).some((p) => p[1] === 1)) problems.push("threshold needs a yes among the points, or recall means nothing");
      if (data.read) {
        const { at, left, right } = data.read;
        if (!inX(at)) problems.push(`read.at ${at} is outside x`);
        if ((left === undefined) !== (right === undefined)) problems.push("read: give both left and right, or neither");
        else if ([left, right].some((v) => v !== undefined && !inY(v))) problems.push("read: left and right must be inside y");
      }
      if (!data.points && !data.spread && !data.arrow) problems.push(`a plot with ${kind} needs points`);
      (data.points ?? []).forEach((p, i) => {
        if (!inX(p[0]) || !inY(p[1])) problems.push(`point ${i + 1} (${p[0]}, ${p[1]}) is outside the axes`);
      });
      if (data.line && (!inY(data.line.left) || !inY(data.line.right))) problems.push("line: left and right must be inside y");
      if (data.drag && (!inX(data.drag.from[0]) || !inY(data.drag.from[1]))) problems.push("drag.from is outside the axes");
      if (data.bend) {
        if (data.bend.fresh.some((p) => !inX(p[0]) || !inY(p[1]))) problems.push("bend.fresh: a dot is outside the axes");
        const places = new Set((data.points ?? []).map((p) => p[0])).size;
        if (data.bend.max >= places) problems.push(`bend.max ${data.bend.max} needs more than ${data.bend.max} dots with a different x, found ${places}`);
      }
      if (data.chance) problems.push(...checkChance(data.points ?? [], data.chance, x));
      if (data.profit && !inX(data.profit.at)) problems.push(`profit.at ${data.profit.at} is outside x`);
      if (data.path) {
        const at = (data.points ?? []).map((p) => p[0]);
        const gaps = at.slice(1).map((v, i) => v - at[i]);
        if (gaps.some((g) => g <= 0 || Math.abs(g - gaps[0]) > Math.abs(gaps[0]) * 1e-6)) problems.push("path: the dots must go left to right with even gaps");
        if (!at.includes(data.path.at)) problems.push(`path.at ${data.path.at} is not the x of a dot`);
        if (data.points?.[0]?.[1] === 0) problems.push("path: the first dot is 0, so nothing can be compared with it");
      }
      if (data.neurons && [...data.neurons.yes, ...data.neurons.steps.flat()].some((p) => !inX(p[0]) || !inY(p[1]))) problems.push("neurons: a dot or a shape is outside the axes");
      if (data.percent) {
        if (y.min <= 0) problems.push("percent needs y.min above 0, because no percentage starts from 0");
        if ((data.points ?? []).some((p) => p[1] * (1 + data.percent!.size / 100) > top)) problems.push("y.max is too low for a bar on the highest dot");
        if (!data.done) problems.push("percent needs done: what to say when the axis counts in percent");
      }
    }
    const xs = (data.points ?? []).map((p) => p[0]);
    const ys = (data.points ?? []).map((p) => p[1]);
    const follow: readonly string[] = data.drag?.follow ?? [];
    const alone = follow.find((f) => f === "line" || f === "correlation");
    if (alone && follow.length > 1) problems.push(`drag.follow: ${alone} stands alone`);
    if (alone === "correlation" && ys.length && Math.min(...ys) === Math.max(...ys)) problems.push("points: every y is the same");
    if ((data.line || data.cut || alone || (data.read && data.read.left === undefined)) && xs.length && Math.min(...xs) === Math.max(...xs)) problems.push("points: every x is the same");
    else if (data.cut && xs.length && (data.cut.at <= Math.min(...xs) || data.cut.at > Math.max(...xs)))
      problems.push(`cut.at ${data.cut.at} leaves one side with no dots`);
  }
  if (data.drag && data.done) problems.push("drag has no best place, so leave out done");
  if ((data.threshold || data.read || data.arrow) && data.done) problems.push(`${kind} has no best place, so leave out done`);
  const words = wordsFor(data, kind);
  for (const key of ["say", "done"] as const) {
    for (const [, name] of (data[key] ?? "").matchAll(/\{([^}]*)\}/g)) {
      if (!words.includes(name)) problems.push(`${key}: unknown name {${name}}, use ${words.map((w) => `{${w}}`).join(", ")}`);
    }
  }
  return problems;
}

function checkChance(pts: Point[], chance: { middle: number; sure: number }, x: { min: number; max: number }): string[] {
  const problems: string[] = [];
  if (chance.sure <= chance.middle) problems.push("chance.sure must be right of chance.middle");
  if (chance.middle < x.min || chance.sure > x.max) problems.push("chance: middle and sure must be inside x");
  const yes = pts.filter((p) => p[1] === 1).map((p) => p[0]);
  const no = pts.filter((p) => p[1] === 0).map((p) => p[0]);
  if (!yes.length || !no.length) problems.push("chance needs a yes and a no");
  else if (Math.min(...yes) >= Math.max(...no)) problems.push("chance: every yes is right of every no, so the best curve is a straight step. Let them overlap");
  else if (mean(yes) <= mean(no)) problems.push("chance: a yes must become more likely to the right");
  return problems;
}

function checkSpread(groups: { label: string; values: number[] }[], inY: (v: number) => boolean): string[] {
  const problems: string[] = [];
  const [a, b] = groups.map((g) => mean(g.values));
  if (groups.some((g) => g.values.some((v) => !inY(v)))) problems.push("spread.groups: a value is outside y");
  if (Math.abs(a - b) > Math.abs(a) * 1e-6) problems.push(`spread.groups must have the same average, found ${sayNumber(a)} and ${sayNumber(b)}`);
  if (Math.max(...groups[1].values) === Math.min(...groups[1].values)) problems.push("spread.groups: the second group needs values that differ");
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

/** The standard deviation, dividing by the number of values as `np.std` does. */
export function deviation(values: number[]): number {
  const m = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - m) ** 2)));
}

/**
 * The curve with the smallest average squared miss, made from `columns` columns: x, x squared and so on. It builds one
 * new shape at a time, each at right angles to the ones before, because a direct solve loses its digits here.
 */
export function bendyCurve(pts: Point[], columns: number): (x: number) => number {
  const xs = pts.map((p) => p[0]);
  const lo = Math.min(...xs);
  const width = Math.max(...xs) - lo || 1;
  const scale = (x: number) => (2 * (x - lo)) / width - 1;
  const at = xs.map(scale);
  const terms: { shift: number; back: number; weight: number }[] = [];
  let before = at.map(() => 0);
  let now = at.map(() => 1);
  let sizeBefore = 1;
  for (let k = 0; k <= columns; k += 1) {
    const size = now.reduce((a, v) => a + v * v, 0);
    const shift = now.reduce((a, v, i) => a + at[i] * v * v, 0) / size;
    const back = k ? size / sizeBefore : 0;
    terms.push({ shift, back, weight: now.reduce((a, v, i) => a + v * pts[i][1], 0) / size });
    const next = now.map((v, i) => (at[i] - shift) * v - back * before[i]);
    [before, now, sizeBefore] = [now, next, size];
  }
  return (x) => {
    const s = scale(x);
    let [a, b, sum] = [0, 1, 0];
    for (const t of terms) {
      sum += t.weight * b;
      [a, b] = [b, (s - t.shift) * b - t.back * a];
    }
    return sum;
  };
}

/** The usual miss: how far a curve is from the dots on average, up or down. */
export function usualMiss(pts: Point[], curve: (x: number) => number): number {
  return mean(pts.map(([x, y]) => Math.abs(curve(x) - y)));
}

/** Fixed dice: throw number `n` gives the same run of numbers from 0 to 1 to every learner. */
function dice(n: number): () => number {
  let seed = (n + 1) * 0x9e3779b9;
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Draw number `n`: the average of `size` misses. Without `back`, none of them is picked twice. */
export function drawScore(misses: number[], size: number, n: number, back = false): number {
  const roll = dice(n);
  if (back) return mean(Array.from({ length: size }, () => misses[Math.floor(roll() * misses.length)]));
  const bag = [...misses];
  for (let i = 0; i < size; i += 1) {
    const j = i + Math.floor(roll() * (bag.length - i));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return mean(bag.slice(0, size));
}

/** The chance of a yes on an S-curve that is 50 percent at `middle` and 90 percent at `sure`. */
export function chanceAt(x: number, middle: number, sure: number): number {
  return 1 / (1 + Math.exp((-Math.log(9) * (x - middle)) / (sure - middle)));
}

/** The average log loss of an S-curve: small when it gives high chances to what happened. */
export function chanceLoss(pts: Point[], middle: number, sure: number): number {
  const steep = Math.log(9) / (sure - middle);
  // log(1 + e^z) without overflow, so a sure and wrong curve gets a large number and not infinity.
  return mean(pts.map(([x, y]) => ((z) => Math.max(z, 0) + Math.log1p(Math.exp(-Math.abs(z))))((y ? -1 : 1) * steep * (x - middle))));
}

/** The S-curve that logistic regression finds, with no penalty on its weights. */
export function bestChance(pts: Point[]): { middle: number; sure: number } {
  const m = mean(pts.map((p) => p[0]));
  const s = deviation(pts.map((p) => p[0])) || 1;
  let [w, b] = [0, 0];
  for (let i = 0; i < 40; i += 1) {
    let [gw, gb, ww, wb, bb] = [0, 0, 0, 0, 0];
    for (const [x, y] of pts) {
      const u = (x - m) / s;
      const p = 1 / (1 + Math.exp(-(w * u + b)));
      const r = p * (1 - p);
      gw += (p - y) * u;
      gb += p - y;
      ww += r * u * u;
      wb += r * u;
      bb += r;
    }
    const det = ww * bb - wb * wb;
    if (!(det > 1e-12)) break;
    w -= (bb * gw - wb * gb) / det;
    b -= (ww * gb - wb * gw) / det;
  }
  const middle = m - (b / w) * s;
  return { middle, sure: middle + (Math.log(9) / w) * s };
}

/** What a cut-off earns: each dot at or right of it costs a call, and each yes among them brings money. */
export function profitAt(pts: Point[], cut: number, cost: number, gain: number): { calls: number; yes: number; profit: number } {
  const called = pts.filter((p) => p[0] >= cut);
  const yes = called.filter((p) => p[1] === 1).length;
  return { calls: called.length, yes, profit: yes * gain - called.length * cost };
}

/** What a threshold catches: yes dots at or right of it, yes dots it misses, and no dots it flags by mistake. */
export function flagged(pts: Point[], at: number): { caught: number; missed: number; alarms: number } {
  const yes = pts.filter((p) => p[1] === 1);
  const caught = yes.filter((p) => p[0] >= at).length;
  return { caught, missed: yes.length - caught, alarms: pts.filter((p) => p[1] === 0 && p[0] >= at).length };
}

/** The cosine of the angle between two arrows: 1 for the same direction, 0 for a right angle, -1 for opposite ways. */
export function cosine(a: Point, b: Point): number {
  const lengths = Math.hypot(...a) * Math.hypot(...b);
  return lengths ? Math.min(1, Math.max(-1, (a[0] * b[0] + a[1] * b[1]) / lengths)) : 0;
}

/** The most any cut-off can earn: one just at each dot, or no call at all. */
export function bestProfit(pts: Point[], cost: number, gain: number): number {
  return Math.max(0, ...pts.map((p) => profitAt(pts, p[0], cost, gain).profit));
}

/** A tree that asks `depth` questions in a row, each the split with the smallest error, and answers with an average. */
export function growTree(pts: Point[], depth: number): (x: number) => number {
  const answer = mean(pts.map((p) => p[1]));
  const xs = [...new Set(pts.map((p) => p[0]))].sort((a, b) => a - b);
  if (!depth || xs.length < 2) return () => answer;
  const cuts = xs.slice(1).map((x, i) => (x + xs[i]) / 2);
  const errors = cuts.map((c) => splitAt(pts, c).error);
  const cut = cuts[errors.indexOf(Math.min(...errors))];
  const left = growTree(pts.filter((p) => p[0] < cut), depth - 1);
  const right = growTree(pts.filter((p) => p[0] >= cut), depth - 1);
  return (x) => (x < cut ? left(x) : right(x));
}

/** The first `count` trees. Each learns from as many dots as there are, picked with repeats. */
export function growTrees(pts: Point[], depth: number, count: number): ((x: number) => number)[] {
  return Array.from({ length: count }, (_, n) => {
    const roll = dice(n);
    return growTree(pts.map(() => pts[Math.floor(roll() * pts.length)]), depth);
  });
}

/** True when a dot is inside a closed shape: a line to the right crosses its edge an odd number of times. */
export function isInside([x, y]: Point, shape: Point[]): boolean {
  let inside = false;
  shape.forEach(([ax, ay], i) => {
    const [bx, by] = shape[(i + 1) % shape.length];
    if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside;
  });
  return inside;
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
  /** Line: y at the left end. Drag: the dot's y. Valley: the slope. Cut: the border. Spread: the top dot. Bend: how many columns the curve is made from. Chance: the middle. Profit: the cut-off. Path: the x of a dot. Neurons: how many. Read: the x. Arrow: the y of the tip. */
  a: number;
  /** Line: y at the right end. Drag: the dot's x. Chance: where it is 90 percent. Arrow: the x of the tip. */
  b: number;
  /** Valley: where the ball stood before each step, or every slope tried. Draw: every score so far. Trees: one number for each tree. */
  trail: number[];
  /** Valley: big steps are on, and x is wider. Percent: the axis counts in percent. */
  big: boolean;
};

export function startPlot(data: PlotData, big = false): PlotState {
  const top = data.spread ? Math.max(...data.spread.groups[1].values) : undefined;
  const a = data.line?.left ?? data.drag?.from[1] ?? data.valley?.at ?? data.cut?.at ?? top ?? data.chance?.middle ?? data.profit?.at ?? data.path?.at ?? data.threshold?.at ?? data.read?.at ?? data.arrow?.moving.to[1] ?? (data.bend || data.neurons ? 1 : 0);
  return { a, b: data.line?.right ?? data.drag?.from[0] ?? data.chance?.sure ?? data.arrow?.moving.to[0] ?? 0, trail: [], big };
}

/** The x and y ranges on screen. */
export function plotRange(data: PlotData, big = false): { x: [number, number]; y: [number, number] } {
  const wide = big ? data.valley?.step?.big : undefined;
  // Two groups side by side stand at 1 and 2.
  const x: [number, number] = data.spread ? [0, 3] : wide ? [wide.min, wide.max] : [data.x.min, data.x.max ?? data.x.min + 1];
  if (data.chance) return { x, y: [0, 1] };
  // Two rows, no and yes, with room above and below.
  if (data.profit || data.threshold) return { x, y: [-0.6, 1.6] };
  if (!data.valley) return { x, y: [data.y.min, data.y.max ?? data.y.min + 1] };
  const { points: pts, start } = data.valley;
  return { x, y: [0, Math.max(lineError(pts, x[0], start), lineError(pts, x[1], start)) * 1.04] };
}

/** The range one handle can move in. */
export function handleRange(data: PlotData, big = false, handle: "a" | "b" = "a"): [number, number] {
  const r = plotRange(data, big);
  if (data.valley || ((data.drag || data.arrow) && handle === "b")) return r.x;
  if (data.bend) return [1, data.bend.max];
  if (data.profit || data.path || data.threshold || data.read) return r.x;
  if (data.chance) return handle === "a" ? [r.x[0], r.x[1] - chanceGap(data)] : [r.x[0] + chanceGap(data), r.x[1]];
  if (data.spread) {
    const { values } = data.spread.groups[1];
    const m = mean(values);
    const room = values.filter((v) => v !== m).map((v) => ((v > m ? r.y[1] : r.y[0]) - m) / (v - m));
    return [m, m + Math.min(...room) * (Math.max(...values) - m)];
  }
  if (!data.cut) return r.y;
  const xs = (data.points ?? []).map((p) => p[0]);
  const gap = (r.x[1] - r.x[0]) / 200;
  return [Math.min(...xs) + gap, Math.max(...xs) - gap];
}

/** The steepest S-curve a learner can make: 50 and 90 percent this far apart. */
function chanceGap(data: PlotData): number {
  const [lo, hi] = plotRange(data).x;
  return (hi - lo) / 50;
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
  const step = data.bend ? 1 : roundStep((hi - lo) / 500);
  if (data.path) {
    const xs = (data.points ?? []).map((p) => p[0]);
    return { ...state, a: xs.reduce((best, x) => (Math.abs(x - value) < Math.abs(best - value) ? x : best)) };
  }
  const clean = Number((Math.round(value / step) * step).toPrecision(12));
  if (data.chance) {
    const gap = chanceGap(data);
    // The whole curve moves with its middle. The other ring only makes it steeper or flatter.
    if (handle === "b") return { ...state, b: Math.min(hi, Math.max(state.a + gap, clean)) };
    const a = Math.min(hi, Math.max(lo, clean));
    return { ...state, a, b: Math.min(plotRange(data).x[1], Math.max(a + gap, state.b + a - state.a)) };
  }
  return { ...state, [handle]: Math.min(hi, Math.max(lo, clean)), trail: data.valley?.tries ? state.trail : [] };
}

/** How far one arrow key moves a handle. Page Up and Page Down move ten of these. */
export function keyStep(data: PlotData, big = false, handle: "a" | "b" = "a"): number {
  const [lo, hi] = handleRange(data, big, handle);
  if (data.path) return (data.points![1][0] - data.points![0][0]);
  return data.bend ? 1 : roundStep((hi - lo) / 100);
}

/** One press of the button: a step down the valley, a try that leaves a dot, or one more draw. */
export function stepPlot(data: PlotData, state: PlotState): PlotState {
  if (data.draw) return { ...state, trail: [...state.trail, drawScore(data.draw.misses, data.draw.size, state.trail.length, data.draw.back)] };
  if (data.trees) return { ...state, trail: [...state.trail, state.trail.length] };
  if (data.neurons) return { ...state, a: Math.min(data.neurons.steps.length, state.a + 1) };
  const v = data.valley;
  if (v?.tries) return { ...state, trail: [...state.trail, state.a].slice(-MAX_TRIES) };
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
  const [lo, hi] = plotRange(data).x;
  const slope = (state.b - state.a) / (hi - lo);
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

/** Both groups as they stand now. The second one stretches around its average, so the average never moves. */
export function groupsNow(data: PlotData, state: PlotState): [number[], number[]] {
  const [a, b] = data.spread!.groups.map((g) => g.values);
  const m = mean(b);
  const stretch = (state.a - m) / (Math.max(...b) - m);
  return [a, b.map((v) => m + (v - m) * stretch)];
}

/** The learner reached the best place. */
export function isDone(data: PlotData, state: PlotState): boolean {
  const pts = data.points ?? [];
  if (data.percent) return state.big;
  if (data.line) {
    const now = lineOf(data, state);
    const best = bestLine(pts);
    const [lo, hi] = plotRange(data).y;
    // A hand on a phone cannot hit the exact best line, so close to it counts.
    return lineError(pts, now.slope, now.start) <= 1.6 * lineError(pts, best.slope, best.start) + ((hi - lo) * 0.01) ** 2;
  }
  if (data.valley) {
    const [lo, hi] = plotRange(data).x;
    const best = bestSlope(data.valley.points, data.valley.start);
    // A try is a guess with no curve to help, so near the bottom counts.
    if (data.valley.tries) return state.trail.length > 0 && Math.abs(state.trail[state.trail.length - 1] - best) <= (hi - lo) / 70;
    // Steps can land closer than a finger can, so they have to.
    const near = (hi - lo) / (state.trail.length ? 700 : 200);
    return Math.abs(state.a - best) <= near;
  }
  if (data.chance) {
    const best = bestChance(pts);
    return chanceLoss(pts, state.a, state.b) <= chanceLoss(pts, best.middle, best.sure) * 1.02;
  }
  if (data.profit) return profitAt(pts, state.a, data.profit.cost, data.profit.gain).profit >= bestProfit(pts, data.profit.cost, data.profit.gain);
  if (data.neurons) return neuronsRight(data, state.a) === pts.length + data.neurons.yes.length;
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

/** How many dots stand on their own side of the border: yes inside, no outside. */
export function neuronsRight(data: PlotData, neurons: number): number {
  const shape = data.neurons!.steps[neurons - 1];
  return data.neurons!.yes.filter((p) => isInside(p, shape)).length + (data.points ?? []).filter((p) => !isInside(p, shape)).length;
}

/** The average answer of some trees. */
export function forestAt(trees: ((x: number) => number)[], x: number): number {
  return mean(trees.map((t) => t(x)));
}

/** The line a learner reads: the author's, or the best one for the dots. */
export function readLine(data: PlotData): { slope: number; start: number } {
  const { left, right } = data.read!;
  if (left === undefined || right === undefined) return bestLine(data.points ?? []);
  const [lo, hi] = plotRange(data).x;
  const slope = (right - left) / (hi - lo);
  return { slope, start: left - slope * lo };
}

/** Values for an axis that counts in percent: 100k, 200k, 500k, 1M. Each is about twice the one before. */
export function percentTicks(lo: number, hi: number): number[] {
  const out: number[] = [];
  for (let p = 10 ** Math.floor(Math.log10(lo)); p <= hi; p *= 10) for (const k of [1, 2, 5]) if (k * p >= lo && k * p <= hi) out.push(k * p);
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
    const { points: pts, start, tries } = data.valley;
    const x = tries ? (state.trail[state.trail.length - 1] ?? state.a) : state.a;
    const speed = slopeDerivative(pts, x, start);
    const way = speed < 0 ? "right" : "left";
    return { x: sayNumber(x), way, derivative: sayNumber(speed), error: sayNumber(lineError(pts, x, start)) };
  }
  if (data.spread) {
    const [a, b] = groupsNow(data, state);
    return { mean: sayNumber(mean(a)), first: sayNumber(deviation(a)), second: sayNumber(deviation(b)) };
  }
  if (data.bend) {
    const curve = bendyCurve(data.points ?? [], state.a);
    return { columns: String(state.a), known: sayNumber(usualMiss(data.points ?? [], curve)), fresh: sayNumber(usualMiss(data.bend.fresh, curve)) };
  }
  if (data.draw) {
    const t = state.trail;
    return { score: sayNumber(t[t.length - 1] ?? 0), low: sayNumber(Math.min(...t)), high: sayNumber(Math.max(...t)), count: String(t.length) };
  }
  if (data.percent) {
    const bars = (data.points ?? []).map((p) => (p[1] * data.percent!.size) / 100);
    return { small: sayNumber(Math.min(...bars)), large: sayNumber(Math.max(...bars)) };
  }
  if (data.chance) {
    const pts = data.points ?? [];
    const right = pts.filter(([x, y]) => (x >= state.a ? 1 : 0) === y).length;
    return { middle: sayNumber(state.a), sure: sayNumber(state.b), right: String(right), count: String(pts.length) };
  }
  if (data.profit) {
    const { calls, yes, profit } = profitAt(data.points ?? [], state.a, data.profit.cost, data.profit.gain);
    // A cut-off is a chance between 0 and 1, so it keeps two digits.
    return { x: String(Number(state.a.toFixed(2))), calls: String(calls), yes: String(yes), profit: sayNumber(profit) };
  }
  if (data.threshold) {
    const { caught, missed, alarms } = flagged(data.points ?? [], state.a);
    return {
      x: String(Number(state.a.toFixed(2))),
      caught: String(caught),
      missed: String(missed),
      alarms: String(alarms),
      precision: sayNumber(caught + alarms ? Math.round((100 * caught) / (caught + alarms)) : 0),
      recall: sayNumber(Math.round((100 * caught) / (caught + missed))),
    };
  }
  if (data.read) {
    const { slope, start } = readLine(data);
    return { x: sayNumber(state.a), y: sayNumber(slope * state.a + start), slope: sayNumber(slope), start: sayNumber(start) };
  }
  if (data.arrow) {
    const tip: Point = [state.b, state.a];
    return { cosine: sayCorrelation(cosine(data.arrow.fixed.to, tip)), length: sayNumber(Math.hypot(...tip)), x: sayNumber(tip[0]), y: sayNumber(tip[1]) };
  }
  if (data.trees) {
    const n = state.trail.length;
    const trees = growTrees(data.points ?? [], data.trees.depth, n);
    const xs = (data.points ?? []).map((p) => p[0]);
    const move = n > 1 ? mean(xs.map((x) => Math.abs(forestAt(trees, x) - forestAt(trees.slice(0, -1), x)))) : 0;
    return { count: String(n), move: sayNumber(move) };
  }
  if (data.path) {
    const pts = data.points ?? [];
    const y = (pts.find((p) => p[0] === state.a) ?? pts[0])[1];
    // Often a year, so no comma.
    return { x: String(state.a), y: sayNumber(y), first: sayNumber(pts[0][1]), times: sayNumber(y / pts[0][1]) };
  }
  if (data.neurons) {
    return { neurons: String(state.a), right: String(neuronsRight(data, state.a)), count: String((data.points ?? []).length + data.neurons.yes.length) };
  }
  const s = splitAt(data.points ?? [], state.a);
  return { x: sayNumber(state.a), left: sayNumber(s.left), right: sayNumber(s.right), error: sayNumber(s.error) };
}

/** The one sentence under the picture. */
export function plotSentence(data: PlotData, state: PlotState): string {
  const n = state.trail.length;
  if (data.draw?.back && !n) return `Each draw takes ${data.draw.size} cards, one at a time, and puts each one back.`;
  if (data.draw && !n) return `Each draw picks ${data.draw.size} of ${data.draw.misses.length} at random and gives one score.`;
  if (data.trees && n < 2) return n ? "One tree, and it is the average so far. Add more." : "Each tree learns from its own random pick of the dots.";
  if (data.arrow && !state.a && !state.b) return "An arrow with no length has no direction. Drag its tip away from the start.";
  if (data.threshold) {
    const { caught, missed, alarms } = flagged(data.points ?? [], state.a);
    if (!caught && !alarms) return `Nothing is flagged, so all ${missed} are missed.`;
  }
  if (data.valley?.tries && !n) return "Drag the ball to a slope, then press Try it.";
  const before = n && data.valley?.step ? `Step ${n}. ` : "";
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
  if (data.draw) return `${data.title}. A row of scores that grows with each draw. Across: ${data.x.label}.`;
  if (data.spread) {
    const groups = data.spread.groups.map((g) => `${g.label}: ${g.values.map(sayNumber).join(", ")}`).join(". ");
    return `${data.title}. Two groups of dots with a line at their average and a band for their spread. Up: ${data.y.label}. ${groups}.`;
  }
  if (data.arrow) {
    const { fixed, moving } = data.arrow;
    const where = (a: { label: string; to: Point }) => `${a.label} to ${sayNumber(a.to[0])} and ${sayNumber(a.to[1])}`;
    return `${data.title}. Two arrows from the same start: ${where(fixed)}, and ${where(moving)}. A scale from -1 to 1 shows their cosine. ${axes}`;
  }
  if (data.valley?.tries) return `${data.title}. A ball at the bottom, and a dot for the error of each try. ${axes}`;
  if (data.valley) return `${data.title}. A curve shaped like a valley, with a ball on it. ${axes}`;
  const dots = (data.points ?? []).map(([x, y]) => `${sayNumber(x)} and ${sayNumber(y)}`).join("; ");
  const extra = data.line
    ? `A straight line${data.line.squares ? " with a square on each miss" : ""}.`
    : data.drag
      ? `One more dot, ${data.drag.label}, ${followText(data.drag)}.`
      : data.bend
        ? "A curve through the dots, and hollow dots it never saw."
        : data.percent
          ? `A bar of ${data.percent.size} percent on each dot.`
          : data.read
            ? "A line, and a dashed path that goes up from the bottom to the line and then left to the answer."
          : data.chance
            ? "An S-curve for the chance of a yes. A yes is at the top and a no at the bottom."
            : data.profit || data.threshold
              ? "A yes is in the top row and a no in the bottom row. Every dot right of the border is picked."
              : data.trees
                ? "A thin line for the newest tree and a thick line for the average of all trees."
                : data.path
                  ? "A line joins the dots, with a ring on one of them."
                  : data.neurons
                    ? `These are the no dots. The yes dots are at ${data.neurons.yes.map(([x, y]) => `${sayNumber(x)} and ${sayNumber(y)}`).join("; ")}. A coloured area holds what the network calls yes.`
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
  const L = data.valley || data.draw ? 20 : 50;
  // Room for a name beside each line, or for half the name of a dot at the edge.
  const R = w - (data.spread || data.bend ? 58 : !data.drag ? 18 : data.drag.follow.includes("correlation") ? 40 : 58);
  const T = 34;
  const B = h - 48;
  const percent = data.percent && big;
  if (data.arrow) {
    // One unit is as long across as it is up, or the angle on screen would be wrong.
    const unit = Math.min((R - L) / (x[1] - x[0]), (B - T) / (y[1] - y[0]));
    const left = (L + R - unit * (x[1] - x[0])) / 2;
    return {
      L: left,
      R: left + unit * (x[1] - x[0]),
      T: B - unit * (y[1] - y[0]),
      B,
      px: (v) => left + (v - x[0]) * unit,
      py: (v) => B - (v - y[0]) * unit,
      toX: (p) => x[0] + (p - left) / unit,
      toY: (p) => y[0] + (B - p) / unit,
    };
  }
  return {
    L,
    R,
    T,
    B,
    px: (v) => L + ((v - x[0]) / (x[1] - x[0])) * (R - L),
    py: (v) => B - (percent ? Math.log(v / y[0]) / Math.log(y[1] / y[0]) : (v - y[0]) / (y[1] - y[0])) * (B - T),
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

/** The ring for a bend moves on its own short track beside the picture: stiff at the bottom, bendy at the top. */
export function bendTrack(f: PlotFrame, max: number): { x: number; y: (columns: number) => number; at: (py: number) => number } {
  const step = (f.B - f.T) / (max - 1);
  return { x: f.R + 36, y: (columns) => f.B - (columns - 1) * step, at: (py) => 1 + (f.B - py) / step };
}

/** How high each dot sits when dots that share a place are piled up, first come first. */
export function pileUp(xs: number[], width: number): number[] {
  const seen = new Map<number, number>();
  return xs.map((x) => {
    const slot = Math.round(x / width);
    const level = seen.get(slot) ?? 0;
    seen.set(slot, level + 1);
    return level;
  });
}
