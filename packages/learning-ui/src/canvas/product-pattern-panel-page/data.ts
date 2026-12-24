import type { CustomCanvasSpec } from "../registry";
import type { SpecBlock, SpecScreen } from "../models/ui-specimen";
import { makeSpecimenCompareCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 7.4: the same group three ways. Halaqa is fictional.
// A side panel is right for a quick look, a long form in a phone sheet is
// wrong, and a page with its own address is right for sharing.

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
            row("Physics lab prep", "Thu 2 pm"),
            row("Arabic literature reading", "Sun 4 pm"),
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

const SHEET: SpecScreen = {
  alt: "A phone with a bottom sheet over the list. The sheet holds a long group form that scrolls inside the sheet, with more fields hidden below.",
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
        { kind: "field", label: "Name", value: "Statistics 101 revision" },
        { kind: "field", label: "Day", value: "Monday" },
        { kind: "field", label: "Time", value: "7 pm" },
        { kind: "field", label: "Place", value: "Main library" },
        { kind: "text", text: "Scroll inside for 8 more fields", size: 11, weight: 600, tone: "bad", align: "center" },
      ],
    },
  ],
};

const PAGE: SpecScreen = {
  alt: "The group on its own page. An address line reads halaqa.app/groups/stats-101, with the group's facts, a Share button and a Join button.",
  gap: 9,
  blocks: [
    { kind: "box", fill: "muted", pad: 8, children: [{ kind: "text", text: "halaqa.app/groups/stats-101", size: 11.5, font: "mono", align: "center" }] },
    { kind: "nav", title: "Statistics 101", back: true },
    { kind: "text", text: "Statistics 101 revision", size: 15, weight: 700 },
    { kind: "text", text: "Monday 7 pm, main library", size: 12.5 },
    { kind: "text", text: "Bring your problem sheet. We work in pairs and finish by 9 pm.", size: 12, tone: "muted" },
    { kind: "button", label: "Share", variant: "secondary", full: true },
    { kind: "button", label: "Join", full: true },
  ],
};

export const productPatternPanelPage: CustomCanvasSpec = {
  kind: "custom",
  title: "One group, three containers",
  purpose: "Switch between a side panel, a long form in a phone sheet and a page with its own address.",
  limits:
    "The pictures do not scroll or close, so accidental dismissal is only described. The rules come from Material 3 and NN/g on sheets and an older W3C standard (2010) on addresses, not from tests of this app. Halaqa is fictional.",
  component: makeSpecimenCompareCanvas({
    choiceLabel: "Screen",
    versions: [
      { id: "side", label: "Side panel", screen: SIDE, verdict: { text: "Quick look, and the list stays", tone: "good" } },
      { id: "sheet", label: "Long sheet", screen: SHEET, verdict: { text: "Long form, small box, hidden fields", tone: "bad" } },
      { id: "page", label: "Own page", screen: PAGE, verdict: { text: "Its own address: easy to send", tone: "good" } },
    ],
    hint: "Ask what each one is good for.",
    start: "side",
  }),
};
