import type { CustomCanvasSpec } from "../registry";
import type { SpecBlock, SpecScreen } from "../models/ui-specimen";
import { makeSpecimenCompareCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 7.6: the Find me a group form in Halaqa (fictional).
// Blank asks Tariq again for what Halaqa has. Filled shows the source and lets
// him change it. A ticked box to share his phone number makes a choice that
// only he should make.

const BUTTON: SpecBlock = { kind: "button", label: "Find groups", full: true };

const BLANK: SpecScreen = {
  alt: "The Find me a group form with five empty fields: course, free days, campus, level and language.",
  gap: 9,
  blocks: [
    { kind: "nav", title: "Find me a group" },
    { kind: "field", label: "Course", placeholder: "Type your course" },
    { kind: "field", label: "Free days", placeholder: "Type your days" },
    { kind: "field", label: "Campus", placeholder: "Type your campus" },
    { kind: "field", label: "Level", placeholder: "Starter or advanced" },
    { kind: "field", label: "Language", placeholder: "Choose a language" },
    BUTTON,
  ],
};

function filled(labelText: string, value: string, source = "From your timetable"): SpecBlock {
  return {
    kind: "box",
    fill: "none",
    pad: 0,
    gap: 3,
    children: [
      { kind: "field", label: labelText, value },
      { kind: "row", gap: 6, weights: [3, 1], children: [
        { kind: "text", text: source, size: 11, tone: "muted" },
        { kind: "text", text: "Change", size: 11.5, weight: 600, tone: "accent" },
      ] },
    ],
  };
}

const FIELDS: SpecBlock[] = [
  filled("Course", "Data structures"),
  filled("Free days", "Mon and Wed evenings"),
  filled("Campus", "North campus", "From your student email"),
  { kind: "field", label: "Level", placeholder: "Starter or advanced" },
  { kind: "field", label: "Language", placeholder: "Choose a language" },
];

const FILLED: SpecScreen = {
  alt: "The same form filled in for Tariq. Course and free days say From your timetable, campus says From your student email, and each has a Change link. Level and language are empty.",
  gap: 9,
  blocks: [{ kind: "nav", title: "Find me a group" }, ...FIELDS, BUTTON],
};

const PRETICKED: SpecScreen = {
  alt: "The filled form with a box already ticked: Share my phone number with group members. A note says he added the number at sign-up.",
  gap: 9,
  blocks: [
    { kind: "nav", title: "Find me a group" },
    ...FIELDS,
    {
      kind: "box",
      border: "accent",
      pad: 9,
      children: [
        { kind: "row", gap: 8, weights: [1, 10], children: [
          { kind: "icon", glyph: "check", tone: "accent", size: 16 },
          { kind: "text", text: "Share my phone number with group members", size: 12.5, weight: 600 },
        ] },
        { kind: "text", text: "You added it at sign-up", size: 11, tone: "muted" },
        { kind: "text", text: "Already ticked", size: 11, tone: "bad" },
      ],
    },
    BUTTON,
  ],
};

export const productPatternPrefill: CustomCanvasSpec = {
  kind: "custom",
  title: "Fill it in, but not every choice",
  purpose: "Switch between a blank form, a form filled from Tariq's timetable and one with a box ticked for him.",
  limits:
    "The point on pre-ticked consent is UK guidance (ICO) and UK law, not a rule for every country. The rest comes from GOV.UK, NN/g and WCAG 3.3.7, which covers one process only. Halaqa is fictional.",
  component: makeSpecimenCompareCanvas({
    choiceLabel: "Form",
    versions: [
      { id: "blank", label: "Blank", screen: BLANK, verdict: { text: "Five empty fields", tone: "accent" } },
      { id: "filled", label: "Filled", screen: FILLED, verdict: { text: "Three filled, two left to ask", tone: "accent" } },
      { id: "ticked", label: "Pre-ticked", screen: PRETICKED, verdict: { text: "A sharing box is already ticked", tone: "accent" } },
    ],
    hint: "Ask who chose each answer.",
    start: "blank",
  }),
};
