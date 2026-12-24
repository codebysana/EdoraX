import type { CustomCanvasSpec } from "../registry";
import type { SpecBlock, SpecScreen } from "../models/ui-specimen";
import { makeSpecimenCompareCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 7.7: Tariq comes back to "Find me a study partner",
// which can run for up to a day. Each state says what is going on and what he
// can do next. Halaqa and the students are fictional.

const NAV: SpecBlock = { kind: "nav", title: "Study partner" };

const BLANK: SpecScreen = {
  alt: "Tariq comes back and sees the same form as before: course, free time and a Find a partner button. Nothing says whether a search is running.",
  gap: 10,
  blocks: [
    NAV,
    { kind: "field", label: "Course", value: "Data structures" },
    { kind: "field", label: "Free time", value: "Weekday evenings" },
    { kind: "button", label: "Find a partner", full: true },
    { kind: "space", height: 70 },
  ],
};

const WAITING: SpecScreen = {
  alt: "A waiting state: Halaqa is looking for a study partner in Data structures on weekday evenings, started 2 hours ago, with a button to allow a message and a Stop button.",
  gap: 10,
  blocks: [
    NAV,
    { kind: "spinner", label: "Looking for a study partner" },
    { kind: "text", text: "Checking Data structures students who are free on weekday evenings.", size: 12.5 },
    { kind: "text", text: "Started 2 hours ago. It can take up to a day.", size: 12, tone: "muted" },
    { kind: "text", text: "We can tell you when someone fits.", size: 12.5, weight: 600 },
    { kind: "button", label: "Allow a message when we find someone", full: true, size: 11.5 },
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
  alt: "A no match state: the search stopped after one day because few students in his course search in the evenings. Two buttons: include weekends, or start a group.",
  gap: 10,
  blocks: [
    NAV,
    { kind: "text", text: "No match", size: 14, weight: 700 },
    { kind: "text", text: "The search stopped after one day.", size: 12.5, weight: 600 },
    { kind: "text", text: "Few students in your course search for a partner in the evenings.", size: 12.5 },
    { kind: "button", label: "Include weekends", full: true },
    { kind: "button", label: "Start a group", variant: "secondary", full: true },
    { kind: "space", height: 80 },
  ],
};

export const productPatternJobStatus: CustomCanvasSpec = {
  kind: "custom",
  title: "Coming back to a long job",
  purpose: "Compare a silent return with the waiting, found and no match states of a partner search.",
  limits:
    "Showing these states is the course's own practice, backed only in spirit by NN/g's rule to show system status and its advice to let people stop long waits. The times are invented. Halaqa is fictional.",
  component: makeSpecimenCompareCanvas({
    choiceLabel: "State",
    versions: [
      { id: "blank", label: "Blank return", screen: BLANK, verdict: { text: "The same form, with no status", tone: "accent" } },
      { id: "waiting", label: "Waiting", screen: WAITING, verdict: { text: "Started 2 hours ago, with Stop", tone: "accent" } },
      { id: "found", label: "Found", screen: FOUND, verdict: { text: "Two people, one button each", tone: "accent" } },
      { id: "failed", label: "No match", screen: FAILED, verdict: { text: "Stopped after a day, two next moves", tone: "accent" } },
    ],
    hint: "What does each state tell him?",
    start: "blank",
  }),
};
