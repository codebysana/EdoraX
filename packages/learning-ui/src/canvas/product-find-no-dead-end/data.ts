import type { CustomCanvasSpec } from "../registry";
import type { SpecBlock, SpecScreen } from "../models/ui-specimen";
import { makeSpecimenCompareCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 8.2: the same search with no exact result, three ways.
// No group meets on Thursday. The two Wednesday groups are the same in the fake
// and the honest versions; only how they are presented changes. Halaqa is
// fictional.

const NAV: SpecBlock = { kind: "nav", title: "Find a group" };
const SEARCH: SpecBlock = { kind: "field", value: "Data structures, Thursday" };
const FREE: SpecBlock = { kind: "text", text: "Tariq is free after 6 pm.", size: 12.5, weight: 600, tone: "muted" };

const card = (children: SpecBlock[]): SpecBlock => ({ kind: "box", fill: "card", border: true, radius: 12, pad: 9, gap: 5, children });
const name = (text: string): SpecBlock => ({ kind: "text", text, size: 13, weight: 700 });
const meets = (text: string): SpecBlock => ({ kind: "text", text, size: 13 });

const DEAD: SpecScreen = {
  alt: "Tariq is free after 6 pm. A search for Data structures, Thursday shows only the words No groups found.",
  gap: 10,
  blocks: [NAV, SEARCH, FREE, { kind: "text", text: "No groups found.", size: 13 }, { kind: "space", height: 220 }],
};

const FAKE: SpecScreen = {
  alt: "Tariq is free after 6 pm. The same search shows three groups as results with no label. They meet on Wednesday, Wednesday and Monday, and one is a Statistics group.",
  gap: 10,
  blocks: [
    NAV,
    SEARCH,
    FREE,
    { kind: "text", text: "3 groups", size: 13, weight: 600 },
    card([name("Data structures, exam Thursday"), meets("Meets: Wednesday, 7 pm")]),
    card([name("Data structures, problem night"), meets("Meets: Wednesday, 8 pm")]),
    card([name("Statistics 101 revision"), meets("Meets: Monday, 7 pm")]),
  ],
};

const near = (title: string, time: string): SpecBlock =>
  card([name(title), { kind: "pill", text: "Wednesday, not Thursday", tone: "warn" }, meets(time)]);

const HONEST: SpecScreen = {
  alt: "Tariq is free after 6 pm. The same search says No group meets on Thursday. Two near matches are each labelled Wednesday, not Thursday. Then three buttons: Any day this week, Start a group, and Tell me when one opens.",
  gap: 10,
  blocks: [
    NAV,
    SEARCH,
    FREE,
    { kind: "text", text: "No group meets on Thursday.", size: 13, weight: 700 },
    near("Data structures, exam Thursday", "Meets: Wednesday, 7 pm"),
    near("Data structures, problem night", "Meets: Wednesday, 8 pm"),
    { kind: "button", label: "Any day this week", full: true },
    { kind: "button", label: "Start a group", variant: "secondary", full: true },
    { kind: "button", label: "Tell me when one opens", variant: "secondary", full: true },
  ],
};

export const productFindNoDeadEnd: CustomCanvasSpec = {
  kind: "custom",
  title: "No group on Thursday",
  purpose: "Switch between a dead end, unlabelled other groups and an honest screen for the same search.",
  limits:
    "The rule follows NN/g on empty states and error messages, and Baymard on no-results pages. These are expert advice; Baymard studied shop search only. Halaqa is fictional.",
  component: makeSpecimenCompareCanvas({
    choiceLabel: "Result",
    versions: [
      { id: "dead", label: "Dead end", screen: DEAD, verdict: { text: "A dead end: nothing to do next", tone: "bad" } },
      { id: "fake", label: "Fake match", screen: FAKE, verdict: { text: "Shown as matches, none is Thursday", tone: "bad" } },
      { id: "honest", label: "Honest", screen: HONEST, verdict: { text: "Says no, then offers moves", tone: "good" } },
    ],
    hint: "Read the days, then ask what he can do.",
    start: "dead",
  }),
};
