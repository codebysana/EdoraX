import type { CustomCanvasSpec } from "../registry";
import type { SpecBlock, SpecScreen } from "../models/ui-specimen";
import { makeSpecimenCompareCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 8.1 (set the scene): Tariq opens "Suggested groups"
// in Halaqa (fictional) once. The same four groups are shown twice: as a name
// with a match number, and with why it fits, when it meets and one Join button.

type Group = { name: string; score: string; why: string; meets: string };

const GROUPS: Group[] = [
  { name: "Data structures, exam Thursday", score: "91% match", why: "Why: same course.", meets: "Meets: Wednesday, 7 pm" },
  { name: "Data structures, exam revision", score: "86% match", why: "Why: same course.", meets: "Meets: Wednesday, 4 pm" },
  { name: "Algorithms and data structures", score: "84% match", why: "Why: covers data structures.", meets: "Meets: Tuesday, 8 pm" },
  { name: "Statistics 101 revision", score: "72% match", why: "Why: you take Statistics 101.", meets: "Meets: Monday, 7 pm" },
];

const NAV: SpecBlock = { kind: "nav", title: "Suggested groups" };
const NEED: SpecBlock = { kind: "text", text: "Tariq: exam Thursday 9 am. Free after 6 pm.", size: 12.5, weight: 600, tone: "muted" };

const card = (children: SpecBlock[]): SpecBlock => ({ kind: "box", fill: "card", border: true, radius: 12, pad: 10, gap: 6, children });
const name = (text: string): SpecBlock => ({ kind: "text", text, size: 13, weight: 700 });

const SAW: SpecScreen = {
  alt: "Suggested groups, with a note that Tariq has an exam Thursday at 9 am and is free after 6 pm. Four cards, each with a group name and a match percentage. No card shows a day, a reason or a button.",
  gap: 10,
  blocks: [NAV, NEED, ...GROUPS.map((g) => card([name(g.name), { kind: "pill", text: g.score, tone: "accent" }]))],
};

const NEEDED: SpecScreen = {
  alt: "Suggested groups, with the same note about Tariq and the same four groups. Each card says why it is suggested, the day and time it meets, and has one Join button.",
  gap: 10,
  blocks: [
    NAV,
    NEED,
    ...GROUPS.map((g) =>
      card([
        name(g.name),
        { kind: "text", text: g.why, size: 13 },
        { kind: "text", text: g.meets, size: 13 },
        { kind: "button", label: "Join", variant: "primary", size: 13 },
      ]),
    ),
  ],
};

export const productFindScene: CustomCanvasSpec = {
  kind: "custom",
  title: "Four suggestions, opened once",
  purpose: "Switch between the suggestion list Tariq saw and one that says why, when and what to do next.",
  limits:
    "One invented story cannot show why real people stop opening a screen. The reason and next step follow Microsoft's human-AI guidelines and NN/g heuristics, which are expert rules, not tests. Halaqa is fictional.",
  component: makeSpecimenCompareCanvas({
    choiceLabel: "Screen",
    versions: [
      { id: "saw", label: "As he saw it", screen: SAW, verdict: { text: "A number, and nothing to do next", tone: "bad" } },
      { id: "needed", label: "He needed", screen: NEEDED, verdict: { text: "Why, when and one step", tone: "good" } },
    ],
    hint: "Pick a group for Tariq on each screen.",
    start: "saw",
  }),
};
