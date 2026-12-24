import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  axisTicks,
  bendTrack,
  bendyCurve,
  bestChance,
  bestLine,
  bestProfit,
  bestSplitError,
  chanceAt,
  chanceLoss,
  correlation,
  cosine,
  deviation,
  dragPoints,
  dragValues,
  drawScore,
  flagged,
  forestAt,
  groupsNow,
  growTree,
  growTrees,
  handleRange,
  isDone,
  isInside,
  isOut,
  keyStep,
  lineError,
  lineOf,
  mean,
  MAX_DRAWS,
  MAX_TRIES,
  median,
  missSquare,
  movePlot,
  percentTicks,
  pileUp,
  plotDataSchema,
  plotFrame,
  plotRange,
  plotSentence,
  profitAt,
  sayCorrelation,
  sayNumber,
  slopeDerivative,
  splitAt,
  spreadLabels,
  startPlot,
  stepPlot,
  tickText,
  usualMiss,
  type PlotData,
  type PlotState,
  type Point,
} from "@buildment/learning-ui/canvas/models/plot";
import { Plot } from "@buildment/learning-ui/canvas/primitives/plot";

const HOUSES: Point[] = [[1000, 150000], [1500, 215000], [800, 105000], [2000, 300000], [1200, 178000], [1700, 255000]];
const base = {
  title: "Houses",
  limits: "Six made-up houses.",
  x: { label: "Area", min: 600, max: 2200 },
  y: { label: "Price", max: 345000 },
  points: HOUSES,
};
const lineRaw = { ...base, line: { left: 210000, right: 170000, squares: true }, say: "Slope {slope}, error {error}.", done: "Best: {slope}." };
const dragRaw = {
  ...base,
  x: { label: "Area", min: 600, max: 2800 },
  y: { label: "Price", max: 2000000 },
  drag: { label: "House G", from: [2500, 200000], follow: ["mean", "median"] },
  say: "{value}, {mean}, {median}",
};
const valleyRaw = {
  title: "Valley",
  limits: "Six made-up houses.",
  x: { label: "Slope", min: -20, max: 335 },
  y: { label: "Error" },
  valley: {
    points: HOUSES.map(([a, p]) => [a / 1000, p / 1000]),
    start: -14.615,
    at: 0,
    tangent: true,
    step: { size: 0.1, big: { size: 0.6, min: -600, max: 700 } },
  },
  say: "Slope {x}, go {way}.",
  done: "Slope {x}, flat.",
};
const swingRaw = {
  ...base,
  x: { label: "Area", min: 600, max: 2400 },
  y: { label: "Price", max: 2000000 },
  drag: { label: "House G", from: [2100, 315000], follow: ["line"] },
  say: "{value}: {slope}, not {without}",
};
const togetherRaw = { ...base, drag: { label: "House G", from: [1400, 205000], follow: ["correlation"] }, say: "{correlation}, not {without}" };
const cutRaw = { ...base, cut: { at: 900 }, say: "{x}: {left} and {right}, {error}" };

const spreadRaw = {
  title: "Two streets",
  limits: "Ten made-up houses.",
  x: { label: "Two streets" },
  y: { label: "Price", max: 400 },
  spread: { groups: [{ label: "Street A", values: [190, 195, 200, 205, 210] }, { label: "Street B", values: [190, 195, 200, 205, 210] }] },
  say: "{mean}: {first} and {second}",
};
const triesRaw = {
  ...valleyRaw,
  x: { label: "Slope", min: 80, max: 220 },
  valley: { points: valleyRaw.valley.points, start: -14.615, at: 100, tries: true },
  say: "{x} gives {error}",
  done: "{x} is near the bottom",
};
const KNOWN: Point[] = [700, 800, 950, 1050, 1200, 1300, 1450, 1550, 1700, 1800, 1950, 2100].map((x, i) => [x, [112, 98, 152, 138, 196, 168, 231, 205, 262, 241, 318, 292][i] * 1000]);
const FRESH: Point[] = [[850, 118000], [1120, 164000], [1400, 190000], [1620, 246000], [1880, 281000]];
const bendRaw = { ...base, y: { label: "Price", max: 400000 }, points: KNOWN, bend: { fresh: FRESH, max: 11 }, say: "{columns}: {known} and {fresh}" };
const MISSES = Array.from({ length: 40 }, (_, i) => 10 + i * 6);
const drawRaw = { title: "Draws", limits: "Forty made-up houses.", x: { label: "Miss", min: 0, max: 260 }, y: { label: "Draws" }, draw: { misses: MISSES, size: 10 }, say: "{count}: {score}, {low} to {high}" };
const percentRaw = {
  ...base,
  y: { label: "Price", min: 80000, max: 2500000 },
  points: [[800, 105000], [1200, 178000], [2100, 1900000]],
  percent: { size: 25 },
  say: "{small} to {large}",
  done: "All the same.",
};

const CALLS: Point[] = [[1, 0], [2, 0], [2.6, 0], [3.4, 0], [4, 1], [4.8, 0], [5.6, 0], [6.4, 1], [7.2, 0], [8, 1], [9.4, 1], [10.6, 1]];
const yesNo = { title: "Yes or no", limits: "Twelve made-up houses.", x: { label: "Minutes", min: 0, max: 12 }, y: { label: "Yes" }, points: CALLS };
const chanceRaw = { ...yesNo, chance: { middle: 2, sure: 10 }, say: "{middle}, {sure}: {right} of {count}", done: "Fits." };
const SCORES: Point[] = [[0.03, 0], [0.06, 0], [0.09, 0], [0.12, 0], [0.18, 1], [0.24, 0], [0.31, 0], [0.38, 0], [0.47, 1], [0.58, 0], [0.7, 1], [0.86, 1]];
const profitRaw = { ...yesNo, x: { label: "Chance", min: 0, max: 1 }, points: SCORES, profit: { at: 0.5, cost: 5, gain: 40 }, say: "{x}: {calls}, {yes}, {profit}", done: "Most: {profit} at {x}" };
const TEN: Point[] = [[700, 98000], [850, 131000], [1000, 128000], [1150, 175000], [1300, 168000], [1450, 214000], [1600, 205000], [1750, 262000], [1900, 251000], [2050, 304000]];
const treesRaw = { ...base, points: TEN, trees: { depth: 2 }, say: "{count}: {move}" };
const YEARS: Point[] = [[2021, 30], [2022, 60], [2023, 95], [2024, 130], [2025, 170], [2026, 210]];
const pathRaw = { ...base, x: { label: "Year", min: 2021, max: 2026 }, y: { label: "Miss", max: 240 }, points: YEARS, path: { at: 2021 }, say: "{x}: {y}, {times} times {first}" };
const square: Point[] = [[2, 2], [8, 2], [8, 8], [2, 8]];
const neuronsRaw = {
  ...base,
  x: { label: "Visits", min: 0, max: 10 },
  y: { label: "Minutes", max: 10 },
  points: [[1, 5], [9, 5], [5, 9]],
  neurons: { yes: [[4, 4], [6, 6]], steps: [[[5, 0], [10, 0], [10, 10], [5, 10]], square] },
  say: "{neurons}: {right} of {count}",
  done: "All {count} with {neurons}",
};

const thresholdRaw = { ...yesNo, x: { label: "Score", min: 0, max: 1 }, points: SCORES, threshold: { at: 0.4 }, say: "{x}: {caught}, {missed}, {alarms}, {precision}, {recall}" };
const readRaw = { ...base, read: { at: 1400 }, say: "{x} gives {y}, {slope}, {start}" };
const arrowRaw = {
  title: "Two arrows",
  limits: "Two made-up houses.",
  x: { label: "First", min: -5, max: 7 },
  y: { label: "Second", min: -5, max: 7 },
  arrow: { fixed: { label: "Question", to: [3, 4] }, moving: { label: "Chunk", to: [4, 3] } },
  say: "{cosine}, {length}",
};

const line = plotDataSchema.parse(lineRaw);
const drag = plotDataSchema.parse(dragRaw);
const valley = plotDataSchema.parse(valleyRaw);
const swing = plotDataSchema.parse(swingRaw);
const together = plotDataSchema.parse(togetherRaw);
const spread = plotDataSchema.parse(spreadRaw);
const tries = plotDataSchema.parse(triesRaw);
const bend = plotDataSchema.parse(bendRaw);
const draw = plotDataSchema.parse(drawRaw);
const percent = plotDataSchema.parse(percentRaw);
const chance = plotDataSchema.parse(chanceRaw);
const profit = plotDataSchema.parse(profitRaw);
const trees = plotDataSchema.parse(treesRaw);
const path = plotDataSchema.parse(pathRaw);
const neurons = plotDataSchema.parse(neuronsRaw);
const threshold = plotDataSchema.parse(thresholdRaw);
const read = plotDataSchema.parse(readRaw);
const arrow = plotDataSchema.parse(arrowRaw);
const cut = plotDataSchema.parse(cutRaw);

const problems = (raw: unknown) => {
  const r = plotDataSchema.safeParse(raw);
  return r.success ? [] : r.error.issues.map((i) => i.message);
};
const steps = (data: PlotData, n: number, big = false): PlotState => {
  let s = startPlot(data, big);
  for (let i = 0; i < n; i += 1) s = stepPlot(data, s);
  return s;
};

describe("plot: the best line", () => {
  it("is about 157 dollars per square foot and starts at about -14,615", () => {
    const best = bestLine(HOUSES);
    expect(best.slope).toBeCloseTo(157.4, 1);
    expect(Math.round(best.start)).toBe(-14615);
  });

  it("starts as a poor line, and the ends of the best line count as done", () => {
    const start = startPlot(line);
    expect(isDone(line, start)).toBe(false);
    expect(lineOf(line, start).slope).toBe(-25);
    expect(plotSentence(line, start)).toMatch(/^Slope minus 25, error [\d.]+ billion\.$/);
    const best = bestLine(HOUSES);
    let s = movePlot(line, start, "a", best.slope * 600 + best.start);
    s = movePlot(line, s, "b", best.slope * 2200 + best.start);
    expect(isDone(line, s)).toBe(true);
    expect(plotSentence(line, s)).toBe("Best: 157.");
  });

  it("draws a square as wide as the miss is tall, on the side with room", () => {
    const f = plotFrame(line, false, 343, 290);
    for (const p of HOUSES) {
      const s = missSquare(f, p, 0);
      expect(s.size).toBeCloseTo(f.B - f.py(p[1]));
      expect(s.x + s.size).toBeLessThanOrEqual(f.R + 0.001);
    }
    expect(missSquare(f, [1000, 150000], 150000).size).toBe(0);
  });
});

describe("plot: walking down the valley", () => {
  it("reaches 64.1, 145.9 and 157.4 after 1, 5 and 20 steps of 0.1", () => {
    expect(steps(valley, 1).a).toBeCloseTo(64.1, 1);
    expect(steps(valley, 5).a).toBeCloseTo(145.9, 1);
    expect(steps(valley, 20).a).toBeCloseTo(157.4, 1);
    expect(isDone(valley, steps(valley, 20))).toBe(true);
    // The walk is not over while the sentence would still say 156.
    const first = Array.from({ length: 20 }, (_, i) => steps(valley, i + 1)).find((s) => isDone(valley, s))!;
    expect(plotSentence(valley, first)).toBe("Step 11. Slope 157, flat.");
    expect(plotSentence(valley, steps(valley, 1))).toBe("Step 1. Slope 64.1, go right.");
  });

  it("flies apart with steps of 0.6: 385, -171, 631, -527", () => {
    expect([1, 2, 3, 4].map((n) => Math.round(steps(valley, n, true).a))).toEqual([385, -171, 631, -527]);
    expect(isOut(valley, steps(valley, 4, true))).toBe(false);
    expect(isOut(valley, steps(valley, 5, true))).toBe(true);
    expect(plotSentence(valley, steps(valley, 5, true))).toMatch(/^Step 5\. The ball jumped to .* outside the picture/);
  });

  it("uses a wider x for big steps, and one drag clears the trail", () => {
    expect(plotRange(valley).x).toEqual([-20, 335]);
    expect(plotRange(valley, true).x).toEqual([-600, 700]);
    const s = movePlot(valley, steps(valley, 3), "a", 99999);
    expect(s).toMatchObject({ a: 335, trail: [] });
  });

  it("says the derivative with its sign", () => {
    const d = plotDataSchema.parse({ ...valleyRaw, say: "{derivative}", valley: { ...valleyRaw.valley, start: -14.6 } });
    expect([140, 200].map((x) => plotSentence(d, movePlot(d, startPlot(d), "a", x)))).toEqual(["minus 70.8", "174"]);
  });

  it("agrees with a small nudge of the slope", () => {
    const { points, start } = valley.valley!;
    const nudge = (lineError(points, 100.01, start) - lineError(points, 99.99, start)) / 0.02;
    expect(slopeDerivative(points, 100, start)).toBeCloseTo(nudge, 3);
  });
});

describe("plot: one dot, the mean and the median", () => {
  it("moves the mean to 443,286 and the median only to 215,000", () => {
    const ys = HOUSES.map((h) => h[1]);
    expect([mean(ys), median(ys)]).toEqual([200500, 196500]);
    const s = movePlot(drag, startPlot(drag), "a", 1900000);
    expect(s.a).toBe(1900000);
    expect(Math.round(mean(dragValues(drag, s)))).toBe(443286);
    expect(median(dragValues(drag, s))).toBe(215000);
    expect(plotSentence(drag, s)).toBe("1.9 million, 443,286, 215,000");
  });

  it("keeps two labels apart when the lines meet", () => {
    expect(spreadLabels([100, 100], 16)).toEqual([92, 108]);
    expect(spreadLabels([110, 100], 16)).toEqual([113, 97]);
    expect(spreadLabels([10, 100], 16)).toEqual([10, 100]);
  });
});

describe("plot: one dot and the best line", () => {
  it("swings the slope from about 157 to about 833 when house G becomes a mansion", () => {
    expect(plotSentence(swing, startPlot(swing))).toBe("315,000: 157, not 157");
    const s = movePlot(swing, startPlot(swing), "a", 1900000);
    expect(bestLine(dragPoints(swing, s)).slope).toBeCloseTo(833, 0);
    expect(plotSentence(swing, s)).toBe("1.9 million: 833, not 157");
  });
});

describe("plot: one dot and the correlation", () => {
  it("matches pandas for the six houses, and is 1 or -1 for a perfect line", () => {
    expect(correlation(HOUSES)).toBeCloseTo(0.99699, 5);
    expect(correlation([[1, 2], [2, 4], [3, 6]])).toBeCloseTo(1, 12);
    expect(correlation([[1, 6], [2, 4], [3, 2]])).toBeCloseTo(-1, 12);
  });

  it("almost disappears when one large house costs nothing", () => {
    let s = startPlot(together);
    expect(plotSentence(together, s)).toBe("0.997, not 0.997");
    s = movePlot(together, movePlot(together, s, "a", 0), "b", 2200);
    expect(dragPoints(together, s)[6]).toEqual([2200, 0]);
    expect(plotSentence(together, s)).toBe("0.05, not 0.997");
  });

  it("moves sideways inside x, and up and down inside y", () => {
    const s = movePlot(together, movePlot(together, startPlot(together), "b", 1e9), "a", 1e9);
    expect([s.b, s.a]).toEqual([2200, 345000]);
    expect(handleRange(together, false, "b")).toEqual([600, 2200]);
    expect(keyStep(together, false, "b")).toBe(20);
    // A dot that only moves up and down keeps its x.
    expect(movePlot(swing, startPlot(swing), "a", 1).b).toBe(2100);
  });

  it("says 1 only for a perfect line", () => {
    expect([1, -1, 0.99699, 0.9999999999, 0.0525, -0.3249, -0.001, 0].map(sayCorrelation)).toEqual(["1", "minus 1", "0.997", "1", "0.05", "minus 0.32", "0", "0"]);
  });
});

describe("plot: a cut", () => {
  it("averages each side and finds the best border", () => {
    expect(splitAt(HOUSES, 1350)).toMatchObject({ right: 770000 / 3, left: 433000 / 3 });
    expect(bestSplitError(HOUSES)).toBe(splitAt(HOUSES, 1350).error);
    expect(isDone(cut, movePlot(cut, startPlot(cut), "a", 1350))).toBe(true);
    expect(isDone(cut, startPlot(cut))).toBe(false);
  });

  it("never leaves one side with no dots", () => {
    for (const to of [-1e9, 1e9]) {
      const s = splitAt(HOUSES, movePlot(cut, startPlot(cut), "a", to).a);
      expect(Number.isFinite(s.left) && Number.isFinite(s.right)).toBe(true);
    }
  });
});

describe("plot: a group pulled apart", () => {
  it("goes from a spread of 7.1 to 70.7 while the average stays at 200", () => {
    expect(plotSentence(spread, startPlot(spread))).toBe("200: 7.1 and 7.1");
    const s = movePlot(spread, startPlot(spread), "a", 300);
    expect(groupsNow(spread, s)[1]).toEqual([100, 150, 200, 250, 300]);
    expect(plotSentence(spread, s)).toBe("200: 7.1 and 70.7");
    expect(deviation([1, 1, 1])).toBe(0);
  });

  it("keeps every dot inside the axes", () => {
    for (const to of [-1e9, 1e9]) {
      const all = groupsNow(spread, movePlot(spread, startPlot(spread), "a", to))[1];
      expect(Math.min(...all)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...all)).toBeLessThanOrEqual(400);
    }
  });
});

describe("plot: tries that make a valley", () => {
  it("gives the course's errors for slopes of 100, 140, 157, 180 and 200", () => {
    let s = startPlot(tries);
    expect(plotSentence(tries, s)).toMatch(/press Try it/);
    const errors = [100, 140, 157, 180, 200].map((slope) => {
      s = stepPlot(tries, movePlot(tries, s, "a", slope));
      return lineError(tries.valley!.points, s.trail[s.trail.length - 1], tries.valley!.start);
    });
    expect(errors.map((e) => Math.round(e * 10) / 10)).toEqual([6735.9, 642, 25.7, 1065.5, 3721.2]);
    expect(s.trail).toEqual([100, 140, 157, 180, 200]);
    expect(isDone(tries, s)).toBe(false);
  });

  it("is done near the bottom, says the last try and keeps a few of them", () => {
    let s = stepPlot(tries, movePlot(tries, startPlot(tries), "a", 158));
    expect(plotSentence(tries, s)).toBe("158 is near the bottom");
    // Moving the ball alone changes nothing until the next try.
    s = movePlot(tries, s, "a", 90);
    expect(plotSentence(tries, s)).toBe("158 is near the bottom");
    for (let i = 0; i < 30; i += 1) s = stepPlot(tries, s);
    expect(s.trail).toHaveLength(MAX_TRIES);
  });
});

describe("plot: a curve that bends", () => {
  it("matches numpy: 18,730 and 7,189 with one column, 0 and 116,146 with eleven", () => {
    expect(plotSentence(bend, startPlot(bend))).toBe("1: 18,730 and 7,189");
    expect(plotSentence(bend, movePlot(bend, startPlot(bend), "a", 7))).toBe("7: 13,024 and 7,204");
    expect(plotSentence(bend, movePlot(bend, startPlot(bend), "a", 99))).toBe("11: 0 and 116,146");
    expect(usualMiss(KNOWN, bendyCurve(KNOWN, 11))).toBeLessThan(0.01);
  });

  it("is the best line with one column", () => {
    const best = bestLine(HOUSES);
    expect(bendyCurve(HOUSES, 1)(1234)).toBeCloseTo(best.slope * 1234 + best.start, 4);
  });

  it("moves its ring in whole columns", () => {
    const track = bendTrack(plotFrame(bend, false, 343, 290), 11);
    expect(track.at(track.y(4))).toBeCloseTo(4);
    expect(movePlot(bend, startPlot(bend), "a", 4.4).a).toBe(4);
    expect(keyStep(bend)).toBe(1);
  });
});

describe("plot: the same score drawn again", () => {
  it("gives every learner the same draws, all different and all possible", () => {
    const scores = Array.from({ length: MAX_DRAWS }, (_, n) => drawScore(MISSES, 10, n));
    expect(scores).toEqual(Array.from({ length: MAX_DRAWS }, (_, n) => drawScore(MISSES, 10, n)));
    expect(new Set(scores).size).toBeGreaterThan(20);
    expect(Math.min(...scores)).toBeGreaterThanOrEqual(mean(MISSES.slice(0, 10)));
    expect(Math.max(...scores)).toBeLessThanOrEqual(mean(MISSES.slice(-10)));
    // No case is picked twice in one draw, so a draw of all but one is close to the full average.
    expect(drawScore([1, 1, 1, 1, 100], 4, 3)).toBeLessThanOrEqual(25.75);
    expect(mean(scores)).toBeGreaterThan(mean(MISSES) - 12);
    expect(mean(scores)).toBeLessThan(mean(MISSES) + 12);
  });

  it("says the last score and the range, and piles up scores that are alike", () => {
    expect(plotSentence(draw, startPlot(draw))).toBe("Each draw picks 10 of 40 at random and gives one score.");
    expect(plotSentence(draw, steps(draw, 3))).toMatch(/^3: [\d.]+, [\d.]+ to [\d.]+$/);
    expect(pileUp([10, 11, 40, 9], 11)).toEqual([0, 1, 0, 2]);
  });
});

describe("plot: drawing cards from a bag", () => {
  const CARDS = [7.2, 6.5, 6.3, 0.2, 3.7, 2];
  const bagRaw = { ...drawRaw, x: { label: "Average miss", min: 0, max: 8 }, draw: { misses: CARDS, size: 6, back: true } };

  it("puts each card back, so six cards give many averages", () => {
    const scores = Array.from({ length: MAX_DRAWS }, (_, n) => drawScore(CARDS, 6, n, true));
    expect(new Set(scores.map((s) => s.toFixed(3))).size).toBeGreaterThan(25);
    expect(Math.min(...scores)).toBeGreaterThanOrEqual(0.2);
    expect(Math.max(...scores)).toBeLessThanOrEqual(7.2);
    expect(mean(scores)).toBeGreaterThan(3.6);
    expect(mean(scores)).toBeLessThan(5);
    expect(plotSentence(plotDataSchema.parse(bagRaw), startPlot(plotDataSchema.parse(bagRaw)))).toMatch(/puts each one back/);
  });

  it("needs back when the draw is as large as the bag", () => {
    expect(problems(bagRaw)).toEqual([]);
    expect(problems({ ...bagRaw, draw: { misses: CARDS, size: 6 } })[0]).toMatch(/or use back/);
  });
});

describe("plot: an axis in percent", () => {
  it("gives every bar the same height only on the percent axis", () => {
    const heights = (big: boolean) => {
      const f = plotFrame(percent, big, 343, 290);
      return percent.points!.map((p) => f.py(p[1]) - f.py(p[1] * 1.25));
    };
    expect(heights(false)[2]).toBeGreaterThan(heights(false)[0] * 15);
    for (const h of heights(true)) expect(h).toBeCloseTo(heights(true)[0], 6);
    expect(plotSentence(percent, startPlot(percent))).toBe("26,250 to 475,000");
    expect(plotSentence(percent, startPlot(percent, true))).toBe("All the same.");
    expect(percentTicks(80000, 2500000)).toEqual([100000, 200000, 500000, 1000000, 2000000]);
  });
});

describe("plot: an S-curve", () => {
  it("is 50 and 90 percent at its two rings", () => {
    expect(chanceAt(5, 5, 8)).toBe(0.5);
    expect(chanceAt(8, 5, 8)).toBeCloseTo(0.9, 12);
    expect(chanceAt(2, 5, 8)).toBeCloseTo(0.1, 12);
  });

  it("finds the same curve as gradient descent in numpy", () => {
    const best = bestChance(CALLS);
    expect(best.middle).toBeCloseTo(6.1582, 3);
    expect(best.sure).toBeCloseTo(9.2278, 3);
    expect(chanceLoss(CALLS, best.middle, best.sure)).toBeCloseTo(0.41399, 4);
    let s = startPlot(chance);
    expect(plotSentence(chance, s)).toBe("2, 10: 6 of 12");
    s = movePlot(chance, movePlot(chance, s, "a", best.middle), "b", best.sure);
    expect(plotSentence(chance, s)).toBe("Fits.");
  });

  it("moves the whole curve with its middle, and never turns it round", () => {
    const s = movePlot(chance, startPlot(chance), "a", 3);
    expect([s.a, s.b]).toEqual([3, 11]);
    expect(movePlot(chance, s, "b", -100).b).toBeGreaterThan(3);
    const far = movePlot(chance, s, "a", 1e9);
    expect(far.b).toBeGreaterThan(far.a);
    expect(far.b).toBeLessThanOrEqual(12);
  });
});

describe("plot: a cut-off that earns money", () => {
  it("counts calls, yes and profit, and knows the best cut-off", () => {
    expect(plotSentence(profit, startPlot(profit))).toBe("0.5: 3, 2, 65");
    expect(profitAt(SCORES, 0, 5, 40)).toEqual({ calls: 12, yes: 4, profit: 100 });
    expect(bestProfit(SCORES, 5, 40)).toBe(120);
    const s = movePlot(profit, startPlot(profit), "a", 0.15);
    expect(plotSentence(profit, s)).toBe("Most: 120 at 0.15");
    // When no call pays, the best is to call nobody.
    expect(bestProfit(SCORES, 50, 1)).toBe(0);
  });
});

describe("plot: many trees", () => {
  it("asks for the best split first", () => {
    const one = growTree(TEN, 1);
    expect([one(700), one(2050)]).toEqual([mean([98000, 131000, 128000, 175000, 168000]), mean([214000, 205000, 262000, 251000, 304000])]);
    expect(growTree([[1, 5], [1, 7]], 3)(1)).toBe(6);
  });

  it("gives everyone the same trees, and the average moves less and less", () => {
    const all = growTrees(TEN, 2, 30);
    expect(growTrees(TEN, 2, 30).map((t) => t(1300))).toEqual(all.map((t) => t(1300)));
    expect(new Set(all.map((t) => t(1300))).size).toBeGreaterThan(5);
    const moves = all.map((_, n) => (n ? mean(TEN.map(([x]) => Math.abs(forestAt(all.slice(0, n + 1), x) - forestAt(all.slice(0, n), x)))) : 0));
    expect(mean(moves.slice(20))).toBeLessThan(mean(moves.slice(1, 6)) / 3);
    expect(plotSentence(trees, startPlot(trees))).toMatch(/own random pick/);
    expect(plotSentence(trees, steps(trees, 1))).toMatch(/One tree/);
    expect(plotSentence(trees, steps(trees, 2))).toMatch(/^2: [\d,.]+$/);
  });
});

describe("plot: a value over time", () => {
  it("stops on each dot, and one key reaches the next year", () => {
    let s = startPlot(path);
    expect(plotSentence(path, s)).toBe("2021: 30, 1 times 30");
    s = movePlot(path, s, "a", s.a + keyStep(path));
    expect(s.a).toBe(2022);
    s = movePlot(path, s, "a", 2025.6);
    expect(plotSentence(path, s)).toBe("2026: 210, 7 times 30");
    expect(movePlot(path, s, "a", -1e9).a).toBe(2021);
  });
});

describe("plot: borders from small networks", () => {
  it("knows inside from outside", () => {
    expect([isInside([5, 5], square), isInside([1, 5], square), isInside([5, 9], square)]).toEqual([true, false, false]);
  });

  it("counts the dots on the right side, up to the last network", () => {
    let s = startPlot(neurons);
    // Half of the picture is yes: one yes dot is outside it, and two no dots are inside or on its edge.
    expect(plotSentence(neurons, s)).toMatch(/^1: [12] of 5$/);
    s = stepPlot(neurons, s);
    expect(plotSentence(neurons, s)).toBe("All 5 with 2");
    expect(stepPlot(neurons, s).a).toBe(2);
  });
});

describe("plot: a threshold", () => {
  it("counts what is caught, missed and flagged by mistake", () => {
    expect(flagged(SCORES, 0.4)).toEqual({ caught: 3, missed: 1, alarms: 1 });
    expect(plotSentence(threshold, startPlot(threshold))).toBe("0.4: 3, 1, 1, 75, 75");
    expect(plotSentence(threshold, movePlot(threshold, startPlot(threshold), "a", 0))).toBe("0: 4, 0, 8, 33, 100");
    expect(plotSentence(threshold, movePlot(threshold, startPlot(threshold), "a", 1))).toBe("Nothing is flagged, so all 4 are missed.");
  });
});

describe("plot: reading the line", () => {
  it("gives the estimate of the best line, or of the author's own line", () => {
    expect(plotSentence(read, startPlot(read))).toBe("1,400 gives 205,747, 157, minus 14,615");
    const own = plotDataSchema.parse({ ...readRaw, read: { at: 1400, left: 80000, right: 336000 } });
    expect(plotSentence(own, startPlot(own))).toBe("1,400 gives 208,000, 160, minus 16,000");
    expect(plotSentence(read, movePlot(read, startPlot(read), "a", 1000))).toMatch(/^1,000 gives 142,786/);
  });
});

describe("plot: two arrows", () => {
  it("has a cosine that follows the direction and not the length", () => {
    expect(plotSentence(arrow, startPlot(arrow))).toBe("0.96, 5");
    expect([cosine([3, 4], [6, 8]), cosine([3, 4], [4, -3]), cosine([3, 4], [-3, -4])]).toEqual([1, 0, -1]);
    const s = movePlot(arrow, movePlot(arrow, startPlot(arrow), "a", 0), "b", 0);
    expect(plotSentence(arrow, s)).toMatch(/no direction/);
  });

  it("draws one unit as long across as it is up", () => {
    for (const [w, h] of [[343, 290], [700, 380]]) {
      const f = plotFrame(arrow, false, w, h);
      expect(f.px(1) - f.px(0)).toBeCloseTo(f.py(0) - f.py(1), 9);
      expect(f.L).toBeGreaterThanOrEqual(20);
      expect(f.T).toBeGreaterThanOrEqual(34);
      expect(f.toX(f.px(4))).toBeCloseTo(4);
      expect(f.toY(f.py(-3))).toBeCloseTo(-3);
    }
  });
});

describe("plot: every handle", () => {
  it("stays in range at both ends and gives finite words", () => {
    for (const data of [line, drag, swing, together, valley, cut, spread, tries, bend, chance, profit, threshold, read, arrow]) {
      const [lo, hi] = handleRange(data);
      // A curve is made from whole columns, so its steps cannot be smaller.
      if (!data.bend) expect(keyStep(data)).toBeLessThan((hi - lo) / 40);
      for (const to of [lo, hi, -1e12, 1e12]) {
        const s = movePlot(data, startPlot(data), "a", to);
        expect(s.a).toBeGreaterThanOrEqual(lo);
        expect(s.a).toBeLessThanOrEqual(hi);
        expect(plotSentence(data, s)).not.toMatch(/NaN|Infinity|undefined|[{}]/);
      }
    }
  });
});

describe("plot: words and ticks", () => {
  it("writes numbers for a sentence and for an axis", () => {
    expect([64.12, 157.4, -171, 26_100_000, 8.3e9, -0.01].map(sayNumber)).toEqual(["64.1", "157", "minus 171", "26.1 million", "8.3 billion", "0"]);
    expect([0, 1500, 50000, 2000000, -400].map(tickText)).toEqual(["0", "1,500", "50k", "2M", "-400"]);
    expect(axisTicks(0, 345000, 4)).toEqual([0, 100000, 200000, 300000]);
    expect(axisTicks(600, 2200, 4)).toEqual([1000, 1500, 2000]);
  });
});

describe("plot: checks", () => {
  it("needs title, limits and exactly one thing to drag", () => {
    expect(problems({ ...lineRaw, title: undefined })).not.toEqual([]);
    expect(problems({ ...lineRaw, limits: undefined })).not.toEqual([]);
    expect(problems({ ...lineRaw, line: undefined })[0]).toMatch(/exactly one/);
    expect(problems({ ...lineRaw, cut: { at: 900 } })[0]).toMatch(/line and cut/);
  });

  it("refuses data that would draw a broken picture", () => {
    expect(problems({ ...lineRaw, points: [...HOUSES, [9000, 1]] })[0]).toMatch(/point 7/);
    expect(problems({ ...lineRaw, y: { label: "Price" } })[0]).toMatch(/y.max is missing/);
    expect(problems({ ...lineRaw, say: "The {median}." })[0]).toMatch(/unknown name \{median\}/);
    expect(problems({ ...lineRaw, points: [[1000, 1], [1000, 2]] })[0]).toMatch(/every x is the same/);
    expect(problems({ ...dragRaw, done: "Done." })[0]).toMatch(/no best place/);
    expect(problems({ ...swingRaw, drag: { ...swingRaw.drag, follow: ["mean", "line"] }, say: "x" })[0]).toMatch(/line stands alone/);
    expect(problems({ ...swingRaw, say: "{mean}" })[0]).toMatch(/unknown name \{mean\}, use \{value\}, \{slope\}, \{without\}/);
    expect(problems({ ...dragRaw, say: "{slope}" })[0]).toMatch(/unknown name \{slope\}/);
    expect(problems({ ...swingRaw, points: [[1000, 1], [1000, 2]] })[0]).toMatch(/every x is the same/);
    expect(problems({ ...togetherRaw, points: [[1000, 5], [1200, 5]] })[0]).toMatch(/every y is the same/);
    const other = { label: "Street B", values: [100, 200, 330] };
    expect(problems({ ...spreadRaw, spread: { groups: [spreadRaw.spread.groups[0], other] } })[0]).toMatch(/same average/);
    expect(problems({ ...spreadRaw, spread: { groups: [other, { label: "B", values: [210, 210, 210] }] } }).join()).toMatch(/values that differ/);
    expect(problems({ ...triesRaw, valley: { ...triesRaw.valley, tangent: true } })[0]).toMatch(/leave out tangent and step/);
    expect(problems({ ...bendRaw, points: KNOWN.slice(0, 5) })[0]).toMatch(/bend.max 11 needs more than 11 dots/);
    expect(problems({ ...drawRaw, x: { label: "Miss", min: 0, max: 100 } })[0]).toMatch(/x must hold every draw/);
    expect(problems({ ...drawRaw, draw: { misses: MISSES.slice(0, 10), size: 10 } })[0]).toMatch(/smaller than/);
    expect(problems({ ...percentRaw, y: { label: "Price", min: 0, max: 2500000 } })[0]).toMatch(/above 0/);
    expect(problems({ ...percentRaw, y: { label: "Price", min: 80000, max: 2000000 } })[0]).toMatch(/too low for a bar/);
    expect(problems({ ...lineRaw, x: { label: "Area" } }).join()).toMatch(/x.max is missing/);
    expect(problems({ ...thresholdRaw, done: "x" })[0]).toMatch(/no best place/);
    expect(problems({ ...thresholdRaw, points: [[0.1, 0], [0.2, 0]] })[0]).toMatch(/needs a yes/);
    expect(problems({ ...readRaw, read: { at: 1400, left: 1 } })[0]).toMatch(/both left and right/);
    expect(problems({ ...arrowRaw, x: { label: "First", min: 1, max: 7 } })[0]).toMatch(/must include 0/);
    expect(problems({ ...arrowRaw, arrow: { ...arrowRaw.arrow, moving: { label: "C", to: [0, 0] } } })[0]).toMatch(/no direction/);
    expect(problems({ ...chanceRaw, points: [[1, 0], [2, 0], [3, 1], [4, 1]] })[0]).toMatch(/Let them overlap/);
    expect(problems({ ...chanceRaw, points: [[1, 0], [2, 0.5]] })[0]).toMatch(/1 for yes and 0 for no/);
    expect(problems({ ...chanceRaw, chance: { middle: 5, sure: 4 } })[0]).toMatch(/right of/);
    expect(problems({ ...profitRaw, profit: { ...profitRaw.profit, at: 2 } })[0]).toMatch(/outside x/);
    expect(problems({ ...pathRaw, points: [[2021, 30], [2022, 60], [2025, 95]] })[0]).toMatch(/even gaps/);
    expect(problems({ ...pathRaw, path: { at: 2020 } })[0]).toMatch(/not the x of a dot/);
    expect(problems({ ...neuronsRaw, neurons: { ...neuronsRaw.neurons, yes: [[4, 4], [60, 6]] } })[0]).toMatch(/outside the axes/);
    expect(problems({ ...cutRaw, cut: { at: 700 } })[0]).toMatch(/no dots/);
    expect(problems({ ...valleyRaw, done: undefined })[0]).toMatch(/needs done/);
    expect(problems({ ...valleyRaw, x: { label: "Slope", min: -20, max: 100 } }).join()).toMatch(/lowest place/);
    expect(problems({ ...lineRaw, points: Array.from({ length: 13 }, (_, i) => [700 + i, 1]) })).not.toEqual([]);
  });
});

describe("plot: the picture", () => {
  it("renders each kind with its handles, its sentence and its limits", () => {
    const html = [line, drag, valley, cut].map((d) => renderToString(createElement(Plot, d)));
    expect(html.map((h) => h.match(/role="slider"/g)?.length)).toEqual([2, 1, 1, 1]);
    expect(html[0].match(/<rect[^>]*fill-amber/g)?.length).toBe(6);
    expect(html[2]).toContain(">Step<");
    expect(html[2]).toContain("Big steps");
    for (const h of html) expect(h).toContain("made-up houses.");
  });

  it("renders the newer kinds with one ring each, or only a button", () => {
    const html = [spread, tries, bend, draw, percent, chance, profit, trees, path, neurons, threshold, read, arrow].map((d) => renderToString(createElement(Plot, d)));
    expect(html.map((h) => h.match(/role="slider"/g)?.length ?? 0)).toEqual([1, 1, 1, 0, 0, 2, 1, 0, 1, 0, 1, 1, 1]);
    for (const [i, name] of [[1, "Try it"], [3, "Draw"], [4, "Count in percent"], [7, "Add a tree"], [9, "Add a neuron"]] as const) expect(html[i]).toContain(`>${name}<`);
    for (const h of html) expect(h).not.toMatch(/NaN|Infinity|undefined/);
  });

  it("names both lines, and shows the scale only with a correlation", () => {
    const [a, b, c] = [swing, together, drag].map((d) => renderToString(createElement(Plot, d)));
    for (const name of ["With", "Without"]) expect(a).toContain(`>${name}</text>`);
    expect([a, b, c].map((h) => h.includes("0: neither"))).toEqual([false, true, false]);
    expect(b).toContain('aria-valuetext="205,000 up, 1,400 across"');
    expect([a, b, c].map((h) => h.match(/role="slider"/g)?.length)).toEqual([1, 1, 1]);
  });
});
