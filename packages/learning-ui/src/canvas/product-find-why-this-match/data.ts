import type { CustomCanvasSpec } from "../registry";
import type { SpecBlock, SpecScreen } from "../models/ui-specimen";
import { makeSpecimenSpotCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 8.3: tap the four parts of a suggestion card that
// Tariq cannot check against his need, then see the card rebuilt with a
// reason, a source, a date and what is missing. A second card shows that the
// Top pick badge is on every card. Halaqa is fictional.

const NEED: SpecBlock = { kind: "text", text: "Tariq needs a Statistics group on a weekday evening. Any level is fine.", size: 12.5, weight: 600, tone: "muted" };
const SECOND: SpecBlock = {
  kind: "box", fill: "card", border: true, radius: 14, pad: 12, gap: 6,
  children: [
    { kind: "row", gap: 8, weights: [2.6, 1.4], children: [
      { kind: "text", id: "name2", text: "Physics lab prep", size: 13, weight: 700 },
      { kind: "pill", id: "badge2", text: "Top pick", tone: "good" },
    ] },
  ],
};

const BEFORE: SpecScreen = {
  alt: "Tariq's need, then a suggestion card for Statistics 101 revision with a Top pick badge, a large 87% match, the line Students like you loved it, an empty Level line and a Join button. A second card, Physics lab prep, also says Top pick.",
  frame: "none",
  width: 296,
  pad: 0,
  gap: 10,
  blocks: [
    NEED,
    {
      kind: "box", fill: "card", border: true, radius: 14, pad: 14, gap: 12, shadow: true,
      children: [
        { kind: "row", gap: 8, weights: [2.6, 1.4], children: [
          { kind: "text", id: "name", text: "Statistics 101 revision", size: 14, weight: 700 },
          { kind: "pill", id: "badge", text: "Top pick", tone: "good" },
        ] },
        { kind: "stat", id: "score", value: "87%", label: "match" },
        { kind: "text", id: "vague", text: "Students like you loved it.", size: 13 },
        { kind: "text", id: "level", text: "Level:", size: 13, tone: "muted" },
        { kind: "button", id: "join", label: "Join", variant: "primary", size: 13 },
      ],
    },
    SECOND,
  ],
};

const AFTER: SpecScreen = {
  alt: "Tariq's need, then the same card rebuilt: Why suggested: same course. Meets: Monday, 7 pm. From the group's page, updated today. Missing: no level added yet. A Join button.",
  frame: "none",
  width: 296,
  pad: 0,
  gap: 10,
  blocks: [
    NEED,
    {
      kind: "box", fill: "card", border: true, radius: 14, pad: 14, gap: 8, shadow: true,
      children: [
        { kind: "text", text: "Statistics 101 revision", size: 14, weight: 700 },
        { kind: "text", text: "Why suggested: same course.", size: 13 },
        { kind: "text", text: "Meets: Monday, 7 pm", size: 13 },
        { kind: "text", text: "From the group's page, updated today.", size: 12.5, tone: "muted" },
        { kind: "text", text: "Missing: no level added yet.", size: 12.5, tone: "warn" },
        { kind: "button", label: "Join", variant: "primary", size: 13 },
      ],
    },
  ],
};

export const productFindWhyThisMatch: CustomCanvasSpec = {
  kind: "custom",
  title: "What on this card can Tariq check?",
  purpose: "Tap the four parts of a suggestion card that Tariq cannot check against his need, then see the card with a reason, a source, a date and what is missing.",
  limits:
    "The four parts follow Microsoft's guidelines for human-AI interaction (make clear why the system did what it did, and how well it can do it) and Google PAIR's guidance on explanations. These are guidelines checked with designers, not tests of learning. Halaqa is fictional.",
  component: makeSpecimenSpotCanvas({
    screen: BEFORE,
    targets: [
      { id: "score", label: "Bare score", why: "A bare 87% gives Tariq nothing to check. Say what matched, where it came from and when." },
      { id: "badge", label: "Badge on every card", why: "Look at the second card: it says Top pick too. A label that is on every card answers no question." },
      { id: "vague", label: "Sure but empty", why: "Students like you loved it sounds sure, but which students, and loved what? Tariq cannot check it." },
      { id: "level", label: "Hidden gap", why: "An empty line hides what is missing. Say it plainly: no level added yet." },
    ],
    fine: {
      name: "The group name is doing its job: Tariq needs to know which group this is.",
      join: "The Join button is doing its job: it names what happens. The problem is what comes before it.",
      name2: "This is the second card. Look at its label.",
      badge2: "This card also says Top pick. Now tap the badge on the first card.",
    },
    hint: "Tap the parts of the first card that Tariq cannot check.",
    startVerdict: "Find the 4 parts nobody can check",
    doneVerdict: "All 4 found",
    after: { label: "Checkable", screen: AFTER, verdict: "Now every part can be checked" },
  }),
};
