import type { CustomCanvasSpec } from "../registry";
import type { SpecBlock, SpecScreen } from "../models/ui-specimen";
import { makeSpecimenCompareCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 8.5: two saved groups and one "Not for me", then a
// refresh that loses them or keeps them. Both refreshed versions receive the
// same three new groups. Halaqa is fictional.

type Group = { name: string; meets: string };

const EXAM: Group = { name: "Data structures, exam Thursday", meets: "Wed 7 pm, library" };
const STATS: Group = { name: "Statistics 101 revision", meets: "Mon 7 pm, library" };
const LATE: Group = { name: "Data structures, late lab", meets: "Mon 9 pm, engineering building" };
const NEW_GROUPS: Group[] = [
  { name: "Data structures, proof drills", meets: "Tue 9 pm, library" },
  { name: "Data structures, evening sprint", meets: "Tue 7 pm, engineering building" },
  { name: "Statistics 101 problem sets", meets: "Mon 6 pm, library" },
];

const NAV: SpecBlock = { kind: "nav", title: "Suggested groups" };

type Mark = { text: string; tone: "good" | "accent" | "neutral" };

function card(g: Group, mark?: Mark): SpecBlock {
  return {
    kind: "box",
    fill: "card",
    border: true,
    radius: 12,
    pad: 9,
    gap: 5,
    children: [
      { kind: "text", text: g.name, size: 13, weight: 700 },
      { kind: "text", text: g.meets, size: 12.5, tone: "muted" },
      ...(mark ? [{ kind: "pill", text: mark.text, tone: mark.tone } as SpecBlock] : []),
    ],
  };
}

const SAVED: Mark = { text: "Saved", tone: "good" };
const NEW: Mark = { text: "New", tone: "accent" };
const REFRESH: SpecBlock = { kind: "button", label: "Refresh", variant: "secondary", full: true };

const BEFORE: SpecScreen = {
  alt: "Before a refresh: two groups marked Saved, and one group marked Not for me, wrong time, that meets Monday at 9 pm in the engineering building. The button says Refresh.",
  gap: 9,
  blocks: [NAV, REFRESH, card(EXAM, SAVED), card(STATS, SAVED), card(LATE, { text: "Not for me: wrong time", tone: "neutral" })],
};

const LOST: SpecScreen = {
  alt: "After tapping Refresh: a new list of three other groups and the dismissed late group. Both saved groups are gone.",
  gap: 9,
  blocks: [NAV, REFRESH, card(LATE), ...NEW_GROUPS.map((g) => card(g))],
};

const KEPT: SpecScreen = {
  alt: "The button says Find more groups, saved ones stay. After tapping it, the two saved groups are at the top, three new ones are marked New, the dismissed group stays hidden, and a line says You said this time is wrong. We now hide groups on Mondays at 9 pm, with an Undo button.",
  gap: 9,
  blocks: [
    NAV,
    { kind: "button", label: "Find more groups, saved ones stay", full: true },
    card(EXAM, SAVED),
    card(STATS, SAVED),
    ...NEW_GROUPS.map((g) => card(g, NEW)),
    { kind: "row", gap: 8, weights: [3, 1], children: [{ kind: "text", text: "You said this time is wrong. We now hide groups on Mondays at 9 pm.", size: 12.5, tone: "muted" }, { kind: "button", label: "Undo", variant: "ghost", size: 12 }] },
  ],
};

export const productFindRefreshKeeps: CustomCanvasSpec = {
  kind: "custom",
  title: "What does a refresh keep?",
  purpose: "Switch between the list before a refresh, a refresh that loses saved groups and one that keeps them.",
  limits:
    "Keeping saved work on refresh is course practice, supported in spirit by Microsoft's guidelines on dismissal, memory and consequences, and Google PAIR on feedback. Some people want a fresh list. Halaqa is fictional.",
  component: makeSpecimenCompareCanvas({
    choiceLabel: "Moment",
    versions: [
      { id: "before", label: "Before", screen: BEFORE, verdict: { text: "Two saved, one set aside", tone: "accent" } },
      { id: "lost", label: "Lost", screen: LOST, verdict: { text: "Saved gone, set aside one is back", tone: "bad" } },
      { id: "kept", label: "Kept", screen: KEPT, verdict: { text: "Saved stay, new ones are marked", tone: "good" } },
    ],
    hint: "Compare what is left after each refresh.",
    start: "before",
  }),
};
