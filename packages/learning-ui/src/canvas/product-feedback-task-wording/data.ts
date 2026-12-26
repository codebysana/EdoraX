import type { CustomCanvasSpec } from "../registry";
import type { SpecScreen } from "../models/ui-specimen";
import { makeSpecimenCompareCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 9.5: the card a classmate reads before trying Halaqa
// (fictional). Only the words on the card change.

function testCard(text: string): SpecScreen {
  return {
    alt: `A test card for a classmate that reads: ${text}`,
    frame: "none",
    width: 296,
    pad: 0,
    gap: 0,
    blocks: [
      {
        kind: "box",
        fill: "card",
        border: true,
        radius: 14,
        pad: 16,
        gap: 12,
        shadow: true,
        children: [
          { kind: "text", text: "Test card", size: 12, weight: 700, tone: "muted" },
          { kind: "text", text, size: 15, weight: 600 },
          { kind: "space", height: 30 },
        ],
      },
    ],
  };
}

const LEADING = testCard("Tap Suggested groups, then tap Join on the first card.");
const WOULD = testCard("Would you use suggestions to find a group?");
const NEUTRAL = testCard("Your Data structures exam is on Thursday. Find a group you could go to before it.");

export const productFeedbackTaskWording: CustomCanvasSpec = {
  kind: "custom",
  title: "Three ways to word a task",
  purpose: "Switch between three test cards and see what each one can measure.",
  limits:
    "Good wording does not make a small test prove how many users have a problem. The advice follows NN/g on writing usability tasks and thinking aloud, which is expert advice. Halaqa is fictional.",
  component: makeSpecimenCompareCanvas({
    choiceLabel: "Card",
    versions: [
      { id: "leading", label: "Leading", screen: LEADING, verdict: { text: "Measures if they follow your steps", tone: "bad" } },
      { id: "would", label: "Would you", screen: WOULD, verdict: { text: "Measures an opinion, not an action", tone: "bad" } },
      { id: "neutral", label: "Neutral", screen: NEUTRAL, verdict: { text: "Measures if they reach their goal", tone: "good" } },
    ],
    hint: "What could you learn from each card?",
    start: "leading",
  }),
};
