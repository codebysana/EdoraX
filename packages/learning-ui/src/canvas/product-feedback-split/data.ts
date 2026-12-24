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
  alt: "A fact about the app, then two notes. Lina asks to remove the Refresh button because it ruins their list. Yousef asks for a bigger Refresh button because they can never find new groups.",
  frame: "none",
  width: 296,
  pad: 0,
  gap: 10,
  blocks: [
    FACT,
    card("Lina", [words("Remove the Refresh button, it ruins my list.")]),
    card("Yousef", [words("Add a bigger Refresh button, I can never find new groups.")]),
  ],
};

const SPLIT: SpecScreen = {
  alt: "The same notes split. Lina: seen, it ruins my list; suggested, remove the Refresh button. Yousef: seen, I can never find new groups; suggested, add a bigger Refresh button. A cause to check: the button does not say what it does, and the refresh drops saved groups.",
  frame: "none",
  width: 296,
  pad: 0,
  gap: 10,
  blocks: [
    FACT,
    card("Lina", [...part("Seen", "It ruins my list."), ...part("Suggested", "Remove the Refresh button.")]),
    card("Yousef", [...part("Seen", "I can never find new groups."), ...part("Suggested", "Add a bigger Refresh button.")]),
    {
      kind: "box",
      border: "accent",
      pad: 10,
      gap: 4,
      children: [
        { kind: "text", text: "A cause to check", size: 12, weight: 700, tone: "muted" },
        words("The button does not say what it does, and the refresh drops saved groups."),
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
      { id: "split", label: "Split", screen: SPLIT, verdict: { text: "Opposite fixes, one problem", tone: "good" } },
    ],
    hint: "Read the two notes, then split them.",
    start: "written",
  }),
};
