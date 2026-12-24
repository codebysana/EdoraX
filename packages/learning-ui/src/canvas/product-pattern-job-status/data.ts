import type { CustomCanvasSpec } from "../registry";
import type { SpecBlock, SpecScreen } from "../models/ui-specimen";
import { makeSpecimenCompareCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 7.7: Tariq comes back to "Find me a study partner",
// which can run for up to a day. Each state says what is going on and what he
// can do next. Halaqa and the students are fictional.

const NAV: SpecBlock = { kind: "nav", title: "Study partner" };

const WAITING: SpecScreen = {
  alt: "A waiting state: Halaqa is looking for a study partner in Data structures on weekday evenings, started 2 hours ago, will tell him when someone fits, with a Stop button.",
  gap: 10,
  blocks: [
    NAV,
    { kind: "spinner", label: "Looking for a study partner" },
    { kind: "text", text: "Checking Data structures students who are free on weekday evenings.", size: 12.5 },
    { kind: "text", text: "Started 2 hours ago. It can take up to a day.", size: 12, tone: "muted" },
    { kind: "text", text: "We will tell you when someone fits.", size: 12.5, weight: 600 },
    { kind: "button", label: "Stop", variant: "secondary", full: true },
    { kind: "space", height: 40 },
  ],
};

function person(name: string, fact: string, action: string): SpecBlock {
  return {
    kind: "box",
    border: true,
    pad: 10,
    gap: 6,
    children: [
      { kind: "text", text: name, size: 13, weight: 700 },
      { kind: "text", text: fact, size: 12, tone: "muted" },
      { kind: "button", label: action, full: true, size: 12 },
    ],
  };
}

const FOUND: SpecScreen = {
  alt: "A found state: two students, Samir and Amal, each with when they are free and one button to say hello.",
  gap: 9,
  blocks: [
    NAV,
    { kind: "text", text: "2 people fit you", size: 14, weight: 700 },
    person("Samir", "Same course. Free Monday at 7 pm.", "Say hello to Samir"),
    person("Amal", "Same course. Free Wednesday at 7 pm.", "Say hello to Amal"),
  ],
};

const FAILED: SpecScreen = {
  alt: "A failed state: no one fits yet because few students in his course search at night. Two buttons: include weekends, or start a group.",
  gap: 10,
  blocks: [
    NAV,
    { kind: "text", text: "No one fits yet", size: 14, weight: 700 },
    { kind: "text", text: "Few students in your course search for a partner at night.", size: 12.5 },
    { kind: "button", label: "Include weekends", full: true },
    { kind: "button", label: "Start a group", variant: "secondary", full: true },
    { kind: "space", height: 80 },
  ],
};

export const productPatternJobStatus: CustomCanvasSpec = {
  kind: "custom",
  title: "Coming back to a long job",
  purpose: "Switch between the waiting, found and failed states of a partner search and see what each tells Tariq.",
  limits:
    "Showing three states is the course's own practice, backed only in spirit by NN/g's rule to show system status and its advice to let people stop long waits. The times are invented. Halaqa is fictional.",
  component: makeSpecimenCompareCanvas({
    choiceLabel: "State",
    versions: [
      { id: "waiting", label: "Waiting", screen: WAITING, verdict: { text: "He knows it runs and can stop it", tone: "accent" } },
      { id: "found", label: "Found", screen: FOUND, verdict: { text: "Two people, one next step each", tone: "good" } },
      { id: "failed", label: "Failed", screen: FAILED, verdict: { text: "Why it failed, and two next moves", tone: "warn" } },
    ],
    hint: "What does each state tell him?",
    start: "waiting",
  }),
};
