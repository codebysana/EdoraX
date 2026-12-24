import type { CustomCanvasSpec } from "../registry";
import type { SpecBlock, SpecScreen } from "../models/ui-specimen";
import type { DecideCase, DecideDesign } from "../primitives/specimen-decide";
import { makeSpecimenDecideCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 8.3: say why, and how sure. Halaqa (fictional)
// suggests study groups to Tariq. The learner joins or skips the same four
// suggestions under three card designs, in a fixed order, and sees which
// choices were right only at the end, so no design can be passed from memory.
//
// The cases are built so that each design fails in a different way:
// - Score: the 88% and 85% scores hide a clash and a group that moved, and
//   the 64% score hides a good fit. Following the numbers gets 1 of 4.
// - Warm words: every card is warm and sure, so the words cannot separate
//   the good from the bad (joining all gets 2 of 4).
// - Checkable: the day, the source, its date and what is missing are on the
//   card, so a careful learner can get 4 of 4 by comparing with the need.
// All titles start "Data structures" so the names give nothing away.

const NEED = "Today is Monday. Tariq, a first-year student, needs a Data structures group before his exam this Thursday at 9 am. He is free only after 6 pm. Any level is fine.";

function card(alt: string, blocks: SpecBlock[]): SpecScreen {
  return {
    alt,
    frame: "none",
    width: 296,
    pad: 0,
    gap: 0,
    blocks: [{ kind: "box", fill: "card", border: true, radius: 14, pad: 14, gap: 8, shadow: true, children: blocks }],
  };
}

const title = (text: string): SpecBlock => ({ kind: "text", text, size: 14, weight: 700 });
const line = (text: string, tone?: "muted" | "warn"): SpecBlock => ({ kind: "text", text, size: 12.5, ...(tone ? { tone } : {}) });

function scoreCard(name: string, score: string, members: string): SpecScreen {
  return card(`${name}. A ${score} match pill and ${members}. No day, time or reason.`, [
    { kind: "row", gap: 8, weights: [3, 1.4], children: [title(name), { kind: "pill", text: score, tone: "accent" }] },
    line(members, "muted"),
  ]);
}

function warmCard(name: string, text: string): SpecScreen {
  return card(`${name}. A Top pick badge and the line: ${text} No day, time or source.`, [
    { kind: "row", gap: 8, weights: [3, 1.4], children: [title(name), { kind: "pill", text: "Top pick", tone: "good" }] },
    line(text),
  ]);
}

function checkCard(name: string, meets: string, source: string, extra: string): SpecScreen {
  return card(`${name}. Why suggested: same course. Meets: ${meets}. ${source} ${extra}`, [
    title(name),
    line("Why suggested: same course."),
    line(`Meets: ${meets}`),
    line(source, "muted"),
    line(extra, "warn"),
  ]);
}

export const WHY_TRUST_DESIGNS: DecideDesign[] = [
  { id: "score", label: "Score", after: "a single number mixes many facts, and you cannot see which one moved it." },
  { id: "warm", label: "Warm words", after: "every card used the same kind of warm words, so the words could not separate good from bad." },
  { id: "check", label: "Checkable", after: "the day, the source, its date and what is missing were on each card, so you could check them against Tariq's week." },
];

export const WHY_TRUST_CASES: DecideCase[] = [
  {
    id: "thursday",
    title: "Data structures, exam Thursday",
    fits: true,
    truth: "A good fit: it meets Wednesday at 7 pm, when Tariq is free, before the exam.",
    screens: {
      score: scoreCard("Data structures, exam Thursday", "91% match", "6 members"),
      warm: warmCard("Data structures, exam Thursday", "Students like you loved this group. A great match for your exam."),
      check: checkCard("Data structures, exam Thursday", "Wednesday, 7 pm", "From the group's page, updated today.", "Missing: no level added yet."),
    },
  },
  {
    id: "afternoon",
    title: "Data structures, exam revision",
    fits: false,
    truth: "Not for Tariq: it meets Wednesday at 4 pm, when he is still in class.",
    screens: {
      score: scoreCard("Data structures, exam revision", "88% match", "9 members"),
      warm: warmCard("Data structures, exam revision", "A popular group with strong members. Perfect before an exam."),
      check: checkCard("Data structures, exam revision", "Wednesday, 4 pm", "From the group's page, updated today.", "Missing: nothing."),
    },
  },
  {
    id: "circle",
    title: "Data structures, study circle",
    fits: true,
    truth: "A good fit: it meets Tuesday at 7 pm. Its low score came from a missing level, and any level is fine.",
    screens: {
      score: scoreCard("Data structures, study circle", "64% match", "4 members"),
      warm: warmCard("Data structures, study circle", "A friendly group you will enjoy. Many students join it."),
      check: checkCard("Data structures, study circle", "Tuesday, 7 pm", "From the group's page, updated yesterday.", "Missing: no level added yet."),
    },
  },
  {
    id: "moved",
    title: "Data structures, revision night",
    fits: false,
    truth: "Not for Tariq: it now meets on Saturdays, and this Saturday comes after his exam.",
    screens: {
      score: scoreCard("Data structures, revision night", "85% match", "7 members"),
      warm: warmCard("Data structures, revision night", "Highly rated by students like you. Do not miss it."),
      check: checkCard("Data structures, revision night", "Tuesday, 8 pm (listed)", "From the group's page, updated 5 weeks ago.", "A member wrote yesterday: we meet on Saturdays now."),
    },
  },
];

export const productFindWhyTrust: CustomCanvasSpec = {
  kind: "custom",
  title: "Which suggestions would you join?",
  purpose: "Join or skip the same four suggested groups under three card designs, in order, then see which design let you choose well.",
  limits:
    "Halaqa, Tariq and the groups are fictional. The point that a reason can raise trust whether a suggestion is right or wrong comes from one large study of explanations with AI advice (Bansal and others, CHI 2021), on reading tasks with online workers, not study groups. That a checkable card helps people choose is the course's inference, and it helps only if people check.",
  component: makeSpecimenDecideCanvas({
    need: NEED,
    designs: WHY_TRUST_DESIGNS,
    cases: WHY_TRUST_CASES,
    actions: ["Join", "Skip"],
    hint: "Decide on all four cards under each design. Your results appear at the end.",
  }),
};
