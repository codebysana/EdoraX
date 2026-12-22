import type { SliderResult, SliderSpec, SliderValues } from "../renderers/slider/types";

// Course: data-engineering (course 15), chapter 7.3 "Tests, contracts and docs".
// The fact table holds 20 bad rows. The learner chooses which tests exist and
// sees which bad rows each one points at, and which rows no test points at.
// See spec.md.

export type TestsOn = {
  /** unique on report_id, 0 or 1. */
  unique: number;
  /** relationships from market_key to dim_market, 0 or 1. */
  relationships: number;
  /** price above 0, 0 or 1. */
  positive: number;
  /** flour price between 4 and 20, 0 or 1. */
  range: number;
};

/** The bad rows never change. Only the tests that exist do. */
export const FAULTS = {
  duplicates: 10,
  orphans: 4,
  /** Flour typed as 80.0, outside the range test. */
  farPrices: 4,
  /** Flour typed as 9.0, inside the range test. */
  nearPrices: 2,
};

export const BAD_ROWS = FAULTS.duplicates + FAULTS.orphans + FAULTS.farPrices + FAULTS.nearPrices;

export type TestOutcome = {
  /** Tests that exist. */
  tests: number;
  /** Tests that fail. */
  failing: number;
  /** Bad rows that a failing test points at. */
  flagged: number;
  /** Bad rows that no test points at. */
  missed: number;
};

/**
 * Toy rule: a test fails when at least one row breaks its rule, and then it
 * points at every such row. No row has a price of 0 or less, so the price above
 * 0 test never fails here. Only the range test sees the prices of 80.0.
 */
export function testOutcome({ unique, relationships, positive, range }: TestsOn): TestOutcome {
  const tests = unique + relationships + positive + range;
  const failing = unique + relationships + range;
  const flagged = unique * FAULTS.duplicates + relationships * FAULTS.orphans + range * FAULTS.farPrices;
  return { tests, failing, flagged, missed: BAD_ROWS - flagged };
}

function testsFrom(values: SliderValues): TestsOn {
  return {
    unique: values.unique ?? 1,
    relationships: values.relationships ?? 1,
    positive: values.positive ?? 1,
    range: values.range ?? 0,
  };
}

function count(n: number, word: string): string {
  return n === 1 ? `1 ${word}` : `${n} ${word}s`;
}

function summaryOf(out: TestOutcome): string {
  if (out.tests === 0) return `No test exists, so the build passes with all ${BAD_ROWS} bad rows in the table.`;
  if (out.failing === 0) return `Every test passes, and all ${BAD_ROWS} bad rows are still in the table.`;
  return `${out.failing} of ${count(out.tests, "test")} fail and point at ${count(out.flagged, "row")}. No test points at the other ${count(out.missed, "bad row")}.`;
}

export function computeTests(values: SliderValues): SliderResult {
  const on = testsFrom(values);
  const out = testOutcome(on);
  const bar = (label: string, rows: number, caught: number) => ({
    label,
    value: rows,
    display: caught ? `${rows} flagged` : `${rows} missed`,
    tone: caught ? undefined : ("bad" as const),
  });

  return {
    stats: [
      { label: "Tests failing", value: `${out.failing} of ${out.tests}` },
      { label: "Bad rows flagged", value: String(out.flagged), detail: `of ${BAD_ROWS} bad rows` },
      { label: "Bad rows missed", value: String(out.missed), detail: "no test points at them" },
    ],
    bars: [
      bar("Duplicates", FAULTS.duplicates, on.unique),
      bar("No market", FAULTS.orphans, on.relationships),
      bar("Flour 80.0", FAULTS.farPrices, on.range),
      bar("Flour 9.0", FAULTS.nearPrices, 0),
    ],
    barMax: FAULTS.duplicates,
    summary: summaryOf(out),
  };
}

const NAMES: Record<keyof TestsOn, string> = {
  unique: "unique",
  relationships: "relationships",
  positive: "price above 0",
  range: "price range",
};

export function describeTestsChange(before: SliderValues, after: SliderValues): string {
  const a = testsFrom(before);
  const b = testsFrom(after);
  const changed = (Object.keys(NAMES) as (keyof TestsOn)[])
    .filter((key) => a[key] !== b[key])
    .map((key) => `${b[key] ? "adding" : "removing"} the ${NAMES[key]} test`);
  if (changed.length === 0) return "Nothing changed.";
  const x = testOutcome(a);
  const y = testOutcome(b);
  const moved = changed.length === 1 ? changed[0] : "changing several tests";
  const lead = moved.charAt(0).toUpperCase() + moved.slice(1);
  if (x.flagged === y.flagged) {
    return `${lead} changes no row: the tests still point at ${count(y.flagged, "bad row")} and miss ${y.missed}.`;
  }
  return `${lead}: the tests now point at ${count(y.flagged, "bad row")} (before: ${x.flagged}) and miss ${y.missed}.`;
}

export const whatTestsCatch: SliderSpec = {
  kind: "slider",
  title: "Which test catches which bad row",
  purpose: "Turn tests on and off and see which of the 20 bad rows each one points at.",
  intro:
    "In this example the fact table holds 20 bad rows: 10 duplicated report_id rows, 4 rows with an unknown market code, 4 flour prices typed as 80.0 and 2 typed as 9.0. The shop price was 8.0. Three tests exist at the start. Predict how many bad rows they point at, then turn tests on and off.",
  inputs: [
    { id: "unique", label: "unique on report_id, 1 = on", min: 0, max: 1, step: 1, default: 1, unit: "" },
    { id: "relationships", label: "relationships test, 1 = on", min: 0, max: 1, step: 1, default: 1, unit: "" },
    { id: "positive", label: "price above 0, 1 = on", min: 0, max: 1, step: 1, default: 1, unit: "" },
    { id: "range", label: "price range 4 to 20, 1 = on", min: 0, max: 1, step: 1, default: 0, unit: "" },
  ],
  compute: computeTests,
  describeChange: describeTestsChange,
  barsTitle: "Bad rows by kind",
  tryThis: [
    "Leave the three tests on. Two of them fail and point at 14 of the 20 bad rows. The 6 wrong prices pass every test.",
    "Turn the price range test on. It catches the 4 prices of 80.0 and misses the 2 of 9.0.",
    "Turn off the price above 0 test. No number of rows changes, because no price here is 0 or less.",
  ],
  limits:
    "This is a simple illustration, not a measurement. The faults and the range of 4 to 20 are made up, and a failing test is counted as pointing at every row that breaks its rule. A real table has other faults too, and a wrong price inside a range still passes.",
};
