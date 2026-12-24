import type { CustomCanvasSpec } from "../registry";
import type { SpecBlock, SpecScreen } from "../models/ui-specimen";
import { makeSpecimenCompareCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 8.3: three ways to show how sure Halaqa is about one
// suggestion. The facts are the same in all three (including "Room: not set
// yet"); only the confidence display changes. A percentage Tariq cannot act
// on; a plain label with one action; and no label, because the result is his
// own search. What is missing stays on the card in every version.

function screen(alt: string, top: SpecBlock[], middle: SpecBlock[]): SpecScreen {
  return {
    alt,
    frame: "none",
    width: 296,
    pad: 0,
    gap: 8,
    blocks: [
      ...top,
      {
        kind: "box", fill: "card", border: true, radius: 14, pad: 14, gap: 8, shadow: true,
        children: [
          { kind: "text", text: "Arabic literature reading", size: 14, weight: 700 },
          { kind: "text", text: "Monday 7 pm, Faculty of Arts", size: 12, tone: "muted" },
          { kind: "text", text: "Room: not set yet", size: 12.5, tone: "warn" },
          ...middle,
          { kind: "button", label: "Join", variant: "primary", size: 13 },
        ],
      },
    ],
  };
}

const heading = (text: string): SpecBlock => ({ kind: "text", text, size: 12, weight: 600, tone: "muted" });

const PERCENT = screen(
  "Under Suggested for you, the Arabic literature reading card shows Monday 7 pm, Room: not set yet, and a 72% sure pill.",
  [heading("Suggested for you")],
  [{ kind: "pill", text: "72% sure", tone: "accent" }],
);

const LABEL = screen(
  "Under Suggested for you, the same card shows Monday 7 pm, Room: not set yet, and a label: Likely fit: ask about the room.",
  [heading("Suggested for you")],
  [
    { kind: "pill", text: "Likely fit: ask about the room", tone: "good" },
  ],
);

const NONE = screen(
  "Under the heading Your search: Arabic literature, Monday, the same card shows Monday 7 pm and Room: not set yet, with no confidence label, because it is his own search.",
  [heading("Your search: Arabic literature, Monday")],
  [],
);

export const productFindHowSure: CustomCanvasSpec = {
  kind: "custom",
  title: "How sure, and does it change the choice?",
  purpose: "Switch between a percentage, a plain label with one action, and no label, on the same facts, and see when showing how sure helps.",
  limits:
    "Google PAIR's guidebook advises showing confidence only when it changes what people do, and warns that percentages assume people read probabilities well. That is practitioner guidance, not a controlled test. The three versions are the course's examples; Halaqa is fictional.",
  component: makeSpecimenCompareCanvas({
    choiceLabel: "Show",
    versions: [
      { id: "percent", label: "Percent", screen: PERCENT, verdict: { text: "A number Tariq cannot act on", tone: "bad" } },
      { id: "label", label: "Label", screen: LABEL, verdict: { text: "How sure, and what to do about it", tone: "good" } },
      { id: "none", label: "No label", screen: NONE, verdict: { text: "His own search: no label needed", tone: "good" } },
    ],
    hint: "Switch between the three and ask: does this help Tariq decide?",
    start: "percent",
  }),
};
