import type { CustomCanvasSpec } from "../registry";
import type { SpecBlock, SpecScreen } from "../models/ui-specimen";
import { makeSpecimenCompareCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 7.2: filtering into nothing. Halaqa (fictional) lists
// study groups and Tariq filters by faculty, day and time. No counts leaves a
// blank screen, counts warn before the tap, and a way back explains an empty
// result and offers one step out of it.

type Pill = { text: string; tone?: "neutral" | "accent" };

const label = (text: string): SpecBlock => ({ kind: "text", text, size: 11.5, weight: 700, tone: "muted" });
const pills = (items: Pill[]): SpecBlock => ({ kind: "pills", items });
const chosen = (text: string): Pill => ({ text, tone: "accent" });

const group = (name: string, when: string): SpecBlock => ({
  kind: "box",
  border: true,
  pad: 8,
  gap: 2,
  children: [
    { kind: "text", text: name, size: 12, weight: 700 },
    { kind: "text", text: when, size: 11, tone: "muted" },
  ],
});

const NONE: SpecScreen = {
  alt: "The filters Faculty of Arts, Saturday and Evening are chosen. Under them the screen only says No groups.",
  gap: 8,
  blocks: [
    { kind: "nav", title: "Groups" },
    pills([chosen("Faculty of Arts"), chosen("Saturday"), chosen("Evening")]),
    { kind: "space", height: 60 },
    { kind: "text", text: "No groups", size: 14, weight: 600, align: "center", tone: "muted" },
    { kind: "space", height: 90 },
  ],
};

const COUNTS: SpecScreen = {
  alt: "Faculty of Arts and Evening are chosen. Each day shows how many groups it would give: Sunday 2, Monday 1, Wednesday 1 and Saturday 0, drawn grey. Four groups are listed.",
  gap: 7,
  blocks: [
    { kind: "nav", title: "Groups" },
    label("Faculty and time"),
    pills([chosen("Faculty of Arts (4)"), chosen("Evening (4)")]),
    label("Day"),
    pills([{ text: "Sunday (2)" }, { text: "Monday (1)" }, { text: "Wednesday (1)" }]),
    { kind: "text", text: "Saturday (0)", size: 11.5, weight: 600, tone: "faint" },
    group("Arabic literature reading", "Sunday 6 pm"),
    group("Poetry discussion", "Sunday 7 pm"),
    group("History essay circle", "Monday 6 pm"),
    group("Translation practice", "Wednesday 7 pm"),
  ],
};

const BACK: SpecScreen = {
  alt: "Faculty of Arts, Saturday and Evening are chosen. A message says there are no evening groups at Arts on Saturday and that removing Saturday shows 4 groups, with a button Remove Saturday.",
  gap: 8,
  blocks: [
    { kind: "nav", title: "Groups" },
    pills([chosen("Faculty of Arts"), chosen("Saturday"), chosen("Evening")]),
    { kind: "space", height: 24 },
    {
      kind: "box",
      border: "accent",
      pad: 12,
      gap: 10,
      children: [
        { kind: "text", text: "No evening groups at Arts on Saturday. Remove Saturday to see 4 groups.", size: 13, weight: 600 },
        { kind: "button", label: "Remove Saturday", full: true },
      ],
    },
    { kind: "space", height: 50 },
  ],
};

export const productPatternFilterCounts: CustomCanvasSpec = {
  kind: "custom",
  title: "Filtering into nothing",
  purpose: "Switch between a blank empty result, filters that show counts and an empty result that offers a way back.",
  limits:
    "Counts and a way back are advice from NN/g and Baymard, mostly from online shops with no study size given. Greying a zero choice is one option, not the only one. Halaqa is fictional.",
  component: makeSpecimenCompareCanvas({
    choiceLabel: "Screen",
    versions: [
      { id: "none", label: "No counts", screen: NONE, verdict: { text: "Blank. Which filter caused it?", tone: "bad" } },
      { id: "counts", label: "Counts", screen: COUNTS, verdict: { text: "Saturday (0) warns before the tap", tone: "good" } },
      { id: "back", label: "Way back", screen: BACK, verdict: { text: "It says why and gives one tap back", tone: "good" } },
    ],
    hint: "Compare what each screen tells Tariq.",
    start: "none",
  }),
};
