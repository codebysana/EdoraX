import type { CustomCanvasSpec } from "../registry";
import type { SpecBlock, SpecScreen } from "../models/ui-specimen";
import { makeSpecimenCompareCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 9.2: two notes that ask for opposite fixes. The app
// fact and the note words are the same in both versions; "Split" sorts each
// note into Seen and Suggested and writes down a cause to check. This is course
// practice. Halaqa and the students are fictional.

const FACT: SpecBlock = {
  kind: "box",
  fill: "muted",
  radius: 10,
  pad: 10,
  gap: 3,
  children: [
    { kind: "text", text: "In the app now", size: 12, weight: 700, tone: "muted" },
    { kind: "text", text: "The button says Refresh. It makes a new list and drops saved groups.", size: 13 },
  ],
};

const card = (by: string, children: SpecBlock[]): SpecBlock => ({
  kind: "box",
  fill: "card",
  border: true,
  radius: 12,
  pad: 10,
  gap: 6,
  children: [{ kind: "text", text: by, size: 13, weight: 700 }, ...children],
});
const words = (text: string): SpecBlock => ({ kind: "text", text, size: 13 });
const part = (label: string, text: string): SpecBlock[] => [
  { kind: "text", text: label, size: 12, weight: 700, tone: "accent" },
  words(text),
];

const AS_WRITTEN: SpecScreen = {
  alt: "A fact about the app, then two notes. Samir pressed Refresh, lost their list and asks to remove the button. Amal did not know Refresh brings new groups and asks to make it bigger.",
  frame: "none",
  width: 296,
  pad: 0,
  gap: 10,
  blocks: [
    FACT,
    card("Samir", [words("I pressed Refresh and lost my list. Remove the button.")]),
    card("Amal", [words("I did not know Refresh brings new groups. Make it bigger.")]),
  ],
};

const SPLIT: SpecScreen = {
  alt: "The same notes split. Samir: seen, I pressed Refresh and lost my list; suggested, remove the button. Amal: seen, I did not know Refresh brings new groups; suggested, make it bigger. A cause to check: the button does not say what it does.",
  frame: "none",
  width: 296,
  pad: 0,
  gap: 10,
  blocks: [
    FACT,
    card("Samir", [...part("Seen", "I pressed Refresh and lost my list."), ...part("Suggested", "Remove the button.")]),
    card("Amal", [...part("Seen", "I did not know Refresh brings new groups."), ...part("Suggested", "Make it bigger.")]),
    {
      kind: "box",
      border: "accent",
      pad: 10,
      gap: 4,
      children: [
        { kind: "text", text: "A cause to check", size: 12, weight: 700, tone: "muted" },
        words("The button does not say what it does."),
      ],
    },
  ],
};

export const productFeedbackSplit: CustomCanvasSpec = {
  kind: "custom",
  title: "Opposite fixes, one button",
  purpose: "Switch between two opposite notes as written and the same notes split into seen and suggested.",
  limits:
    "Splitting notes and looking for a shared cause are course practice, not a tested method. Opposite notes can share a cause, but not always, so the cause here is a guess to check by watching people. Halaqa is fictional.",
  component: makeSpecimenCompareCanvas({
    choiceLabel: "Notes",
    versions: [
      { id: "written", label: "As written", screen: AS_WRITTEN, verdict: { text: "Opposite fixes. Which one wins?", tone: "warn" } },
      { id: "split", label: "Split", screen: SPLIT, verdict: { text: "One possible cause, still to check", tone: "warn" } },
    ],
    hint: "Read the two notes, then split them.",
    start: "written",
  }),
};
