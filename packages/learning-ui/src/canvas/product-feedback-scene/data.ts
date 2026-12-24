import type { CustomCanvasSpec } from "../registry";
import type { SpecBlock, SpecScreen } from "../models/ui-specimen";
import { makeSpecimenCompareCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 9.1 (set the scene): nine of Maryam's sixty notes,
// shown loudest first and then grouped. The note texts are the same in both.
// Four notes are about saved groups lost on refresh (three loud, one quiet),
// three calm notes say Join gives no sign, and two name a fix and no problem.
// The loudest-first plan misses Join. Halaqa and the students are fictional.

type Note = { text: string; by: string };

const GONE: Note = { text: "WORST thing: I hit Refresh and my saved groups were GONE.", by: "Samir" };
const DARK: Note = { text: "TERRIBLE!! Add DARK MODE now.", by: "Yousef" };
const MAP: Note = { text: "You MUST add a map. Worst app without one.", by: "Amal" };
const THREW: Note = { text: "Refresh is terrible. It threw away the groups I saved.", by: "Lina" };
const VANISHED: Note = { text: "Awful. My saved ones all vanished when I refreshed.", by: "Tariq" };
const QUIET: Note = { text: "After I refreshed, I could not find the group I saved.", by: "Amal" };
const JOIN_ONE: Note = { text: "I tapped Join and saw no change.", by: "Yousef" };
const JOIN_TWO: Note = { text: "Pressed Join. Nothing showed. Am I in?", by: "Samir" };
const JOIN_THREE: Note = { text: "I tapped Join twice. I was not sure it worked.", by: "Tariq" };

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

const words = (text: string): SpecBlock => ({ kind: "text", text, size: 13 });
const heading = (text: string): SpecBlock => ({ kind: "text", text, size: 13, weight: 700 });

const LOUD: SpecScreen = {
  alt: "Nine notes, the most strongly worded first: saved groups gone, add dark mode, add a map, two more loud notes about saved groups, then four calm notes. Three of the calm notes say Join gives no sign. The plan fixes the top three: saved groups, dark mode and the map.",
  frame: "none",
  width: 296,
  pad: 0,
  gap: 8,
  blocks: [
    heading("Plan: saved groups, dark mode, map"),
    note(GONE),
    note(DARK),
    note(MAP),
    { kind: "divider" },
    note(THREW),
    note(VANISHED),
    note(QUIET),
    note(JOIN_ONE),
    note(JOIN_TWO),
    note(JOIN_THREE),
  ],
};

const GROUPED: SpecScreen = {
  alt: "The same nine notes in three groups: saved groups lost on refresh, Join gives no sign, and two wishes, dark mode and a map, with no problem stated. The plan fixes saved groups and Join, and asks why before building either wish.",
  frame: "none",
  width: 296,
  pad: 0,
  gap: 8,
  blocks: [
    heading("Plan: fix saved groups and Join"),
    words("Ask why before building the wishes."),
    { kind: "divider" },
    heading("Saved groups lost on refresh"),
    note(GONE),
    note(THREW),
    note(VANISHED),
    note(QUIET),
    { kind: "divider" },
    heading("Join gives no sign"),
    note(JOIN_ONE),
    note(JOIN_TWO),
    note(JOIN_THREE),
    { kind: "divider" },
    heading("A fix, no problem stated"),
    note(DARK),
    note(MAP),
  ],
};

export const productFeedbackScene: CustomCanvasSpec = {
  kind: "custom",
  title: "Nine notes and one evening",
  purpose: "Switch between notes ordered by how loud they are and the same notes grouped by theme.",
  limits:
    "Nine invented notes stand in for sixty. Judging problems by frequency and impact follows NN/g on severity ratings, which is expert advice. Grouping is a start, not proof of a cause. Halaqa is fictional.",
  component: makeSpecimenCompareCanvas({
    choiceLabel: "Order",
    versions: [
      { id: "loud", label: "Loudest", screen: LOUD, verdict: { text: "Three calm Join notes are missed", tone: "bad" } },
      { id: "grouped", label: "Grouped", screen: GROUPED, verdict: { text: "Two real problems get fixed", tone: "good" } },
    ],
    hint: "Compare the two plans.",
    start: "loud",
  }),
};
