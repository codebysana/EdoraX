import type { CustomCanvasSpec } from "../registry";
import type { SpecBlock, SpecScreen } from "../models/ui-specimen";
import { makeSpecimenCompareCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 9.1 (set the scene): six of Maryam's sixty notes,
// shown loudest first and then grouped. The note texts are the same in both.
// Four notes are about saved groups lost on refresh (three loud, one quiet).
// Two name a fix and no problem. Halaqa and the students are fictional.

type Note = { text: string; by: string };

const GONE: Note = { text: "WORST thing: I hit Refresh and my saved groups were GONE.", by: "Samir" };
const DARK: Note = { text: "TERRIBLE!! Add DARK MODE now.", by: "Yousef" };
const MAP: Note = { text: "You MUST add a map. Worst app without one.", by: "Amal" };
const THREW: Note = { text: "Refresh is terrible. It threw away the groups I saved.", by: "Lina" };
const VANISHED: Note = { text: "Awful. My saved ones all vanished when I refreshed.", by: "Tariq" };
const QUIET: Note = { text: "After I refreshed, I could not find the group I saved.", by: "Amal" };

function note(n: Note): SpecBlock {
  return {
    kind: "box",
    fill: "card",
    border: true,
    radius: 10,
    pad: 8,
    gap: 3,
    children: [
      { kind: "text", text: n.text, size: 13 },
      { kind: "text", text: n.by, size: 11.5, tone: "muted" },
    ],
  };
}

const heading = (text: string): SpecBlock => ({ kind: "text", text, size: 13, weight: 700 });

const LOUD: SpecScreen = {
  alt: "Six notes, the most strongly worded first: saved groups gone, add dark mode, add a map, then three more notes about saved groups. Maryam plans to fix the top three: the saved groups, dark mode and the map.",
  frame: "none",
  width: 296,
  pad: 0,
  gap: 8,
  blocks: [
    heading("Plan: fix the top 3 notes"),
    note(GONE),
    note(DARK),
    note(MAP),
    { kind: "divider" },
    note(THREW),
    note(VANISHED),
    note(QUIET),
  ],
};

const GROUPED: SpecScreen = {
  alt: "The same six notes in two groups. Four are about saved groups lost on refresh. Two ask for a fix, dark mode and a map, and state no problem.",
  frame: "none",
  width: 296,
  pad: 0,
  gap: 8,
  blocks: [
    heading("Saved groups lost on refresh: 4"),
    note(GONE),
    note(THREW),
    note(VANISHED),
    note(QUIET),
    { kind: "divider" },
    heading("A fix, no problem stated: 2"),
    note(DARK),
    note(MAP),
  ],
};

export const productFeedbackScene: CustomCanvasSpec = {
  kind: "custom",
  title: "Six notes and one evening",
  purpose: "Switch between notes ordered by how loud they are and the same notes grouped by theme.",
  limits:
    "Six invented notes stand in for sixty. Judging problems by frequency and impact follows NN/g on severity ratings, which is expert advice. Grouping is a start, not proof of a cause. Halaqa is fictional.",
  component: makeSpecimenCompareCanvas({
    choiceLabel: "Order",
    versions: [
      { id: "loud", label: "Loudest", screen: LOUD, verdict: { text: "Loud is not the same as common", tone: "bad" } },
      { id: "grouped", label: "Grouped", screen: GROUPED, verdict: { text: "One problem sits behind 4 of 6", tone: "good" } },
    ],
    hint: "Which three would you fix in each?",
    start: "loud",
  }),
};
