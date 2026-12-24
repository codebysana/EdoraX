import type { CustomCanvasSpec } from "../registry";
import type { SpecBlock, SpecScreen } from "../models/ui-specimen";
import { makeSpecimenCompareCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 7.4: a short look and a long task. Halaqa is
// fictional. A side panel is right for a quick look. The same 12-field form
// then appears in a phone sheet (wrong) and on its own page (right).

const row = (name: string, meta: string): SpecBlock => ({
  kind: "box",
  border: true,
  pad: 7,
  gap: 2,
  children: [
    { kind: "text", text: name, size: 10.5, weight: 700 },
    { kind: "text", text: meta, size: 10, tone: "muted" },
  ],
});

const SIDE: SpecScreen = {
  alt: "A wide screen with the list of groups on the left and a side panel on the right showing the next meeting of Statistics 101 revision.",
  frame: "browser",
  width: 320,
  pad: 8,
  blocks: [
    {
      kind: "row",
      gap: 8,
      weights: [1.2, 1],
      children: [
        {
          kind: "box",
          fill: "none",
          pad: 0,
          gap: 6,
          children: [
            row("Data structures, exam Thursday", "Wed 7 pm"),
            row("Statistics 101 revision", "Mon 7 pm"),
            row("Physics lab prep", "Wed 2 pm"),
            row("Arabic literature reading", "Wed 4 pm"),
          ],
        },
        {
          kind: "box",
          border: "accent",
          pad: 8,
          gap: 6,
          children: [
            { kind: "text", text: "Statistics 101 revision", size: 11.5, weight: 700 },
            { kind: "text", text: "Next meeting", size: 10, tone: "muted" },
            { kind: "text", text: "Monday 7 pm, main library", size: 11.5 },
            { kind: "button", label: "Close", variant: "secondary", size: 11, full: true },
          ],
        },
      ],
    },
  ],
};

const field = (label: string, value: string): SpecBlock => ({ kind: "field", label, value });

// The same 12 fields, in the same order, in the sheet and on the page.
const NAME = field("Name", "Statistics 101 revision");
const DAY = field("Day", "Monday");
const TIME = field("Time", "7 pm");
const PLACE = field("Place", "Main library");

const SHEET: SpecScreen = {
  alt: "A phone with a bottom sheet over the list. The sheet holds an edit form and shows 4 of its 12 fields. A line says to scroll inside for 8 more.",
  gap: 6,
  blocks: [
    { kind: "nav", title: "Groups" },
    { kind: "text", text: "Statistics 101 revision", size: 11, tone: "faint" },
    {
      kind: "box",
      border: "accent",
      radius: 16,
      shadow: true,
      pad: 10,
      gap: 6,
      children: [
        { kind: "text", text: "Edit group", size: 13, weight: 700 },
        NAME,
        DAY,
        TIME,
        PLACE,
        { kind: "text", text: "Scroll inside for 8 more fields", size: 11, weight: 600, tone: "bad", align: "center" },
      ],
    },
  ],
};

const PAGE: SpecScreen = {
  alt: "The same edit form on its own page, in one column, drawn at full length because the whole page scrolls. An address line reads halaqa.app/groups/stats-101/edit. A Back arrow, all 12 fields and a Save button are shown.",
  gap: 7,
  blocks: [
    { kind: "box", fill: "muted", pad: 8, children: [{ kind: "text", text: "halaqa.app/groups/stats-101/edit", size: 11, font: "mono", align: "center" }] },
    { kind: "nav", title: "Edit group", back: true },
    NAME,
    DAY,
    TIME,
    PLACE,
    field("Level", "First year"),
    field("Language", "Arabic"),
    field("Free seats", "6"),
    field("Course", "Statistics"),
    field("Host", "Yousef"),
    field("Bring", "Problem sheet"),
    field("Ends", "9 pm"),
    field("Rules", "Work in pairs"),
    { kind: "button", label: "Save", full: true },
  ],
};

export const productPatternPanelPage: CustomCanvasSpec = {
  kind: "custom",
  title: "A short look and a long form",
  purpose: "Compare a side panel for a short look with one long form in a phone sheet and on its own page.",
  limits:
    "The pictures do not scroll or close, so accidental dismissal is only described. The rules come from Material 3 and NN/g on sheets and an older W3C standard (2010) on addresses, not from tests of this app. Halaqa is fictional.",
  component: makeSpecimenCompareCanvas({
    choiceLabel: "Screen",
    versions: [
      { id: "side", label: "Side panel", screen: SIDE, verdict: { text: "Next meeting, list still in view", tone: "accent" } },
      { id: "sheet", label: "Form: sheet", screen: SHEET, verdict: { text: "4 of 12 fields in view", tone: "accent" } },
      { id: "page", label: "Form: page", screen: PAGE, verdict: { text: "All 12 fields, page scrolls as one", tone: "accent" } },
    ],
    hint: "Compare what you can see and keep.",
    start: "side",
  }),
};
