import type { CustomCanvasSpec } from "../registry";
import type { SpecBlock, SpecScreen } from "../models/ui-specimen";
import { makeSpecimenCompareCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 7.3: one task, three ways on a phone. Halaqa and its
// groups are fictional. The answer is Arabic literature reading: it has 5 free
// seats on Wednesday. Statistics 101 revision has more, but meets on Monday.

type Group = { name: string; day: string; time: string; seats: string; place: string; level: string };

const GROUPS: Group[] = [
  { name: "Data structures, exam Thursday", day: "Wed", time: "7 pm", seats: "2", place: "Library", level: "First year" },
  { name: "Statistics 101 revision", day: "Mon", time: "7 pm", seats: "6", place: "Library", level: "First year" },
  { name: "Arabic literature reading", day: "Wed", time: "4 pm", seats: "5", place: "Arts", level: "All" },
  { name: "Algorithms and data structures", day: "Tue", time: "8 pm", seats: "3", place: "Library", level: "Second year" },
  { name: "Physics lab prep", day: "Wed", time: "2 pm", seats: "1", place: "Engineering", level: "First year" },
];

const TASK: SpecBlock = { kind: "text", text: "Find the group with the most free seats on Wednesday.", size: 12.5, weight: 700, tone: "accent" };

const line = (text: string): SpecBlock => ({ kind: "text", text, size: 11.5, tone: "muted" });
const name = (text: string): SpecBlock => ({ kind: "text", text, size: 12.5, weight: 700 });

// The seats and the day sit in a different place on each card.
function card(g: Group, i: number): SpecBlock {
  const orders: SpecBlock[][] = [
    [name(g.name), line(`${g.day} ${g.time}`), line(g.place), line(g.level), line(`${g.seats} free seats`)],
    [name(g.name), line(`${g.seats} free seats`), line(`${g.place}, ${g.day} ${g.time}`), line(g.level)],
    [line(`${g.day} ${g.time}`), name(g.name), line(g.level), line(`${g.seats} free seats, ${g.place}`)],
  ];
  return { kind: "box", border: true, pad: 8, gap: 2, children: orders[i % 3] };
}

const CARDS: SpecScreen = {
  alt: "Five groups as cards with all six facts. The day and the free seats sit in a different place on each card.",
  gap: 7,
  blocks: [TASK, ...GROUPS.map(card)],
};

function row(cells: string[], weights: number[], size: number, gap: number, head = false): SpecBlock {
  return {
    kind: "row",
    gap,
    weights,
    children: cells.map((text): SpecBlock => ({ kind: "text", text, size, weight: head ? 700 : 400, tone: head ? "muted" : "fg" })),
  };
}

const PHONE: SpecScreen = {
  alt: "A phone table with the group name, Day and Seats. The Wednesday seats can be read down. A line says time, place and level are one swipe away.",
  gap: 8,
  blocks: [
    TASK,
    row(["Group", "Day", "Seats"], [3.4, 1, 1], 11.5, 8, true),
    ...GROUPS.flatMap((g): SpecBlock[] => [{ kind: "divider" }, row([g.name, g.day, g.seats], [3.4, 1, 1], 12, 8)]),
    { kind: "divider" },
    line("Time, place and level: swipe for more"),
  ],
};

const SIX = [2.1, 0.8, 0.9, 0.9, 1.7, 1.4];

const SQUEEZED: SpecScreen = {
  alt: "Six columns squeezed onto a phone: group, day, time, seats, place and level. The text is very small and names break over several lines.",
  pad: 8,
  gap: 6,
  blocks: [
    TASK,
    row(["Group", "Day", "Time", "Seats", "Place", "Level"], SIX, 7.5, 3, true),
    ...GROUPS.flatMap((g): SpecBlock[] => [{ kind: "divider" }, row([g.name, g.day, g.time, g.seats, g.place, g.level], SIX, 7.5, 3)]),
  ],
};

export const productPatternLayoutCompare: CustomCanvasSpec = {
  kind: "custom",
  title: "Most free seats on Wednesday",
  purpose: "Try one task on cards, on a phone table and on a six-column table squeezed onto a phone.",
  limits:
    "The drawing shows the layout, not a real phone, and nobody was timed. The changing order of facts on the cards is a choice made for this drawing. The phone table rules come from NN/g articles on tables and on tables on phones, which are expert advice. Halaqa is fictional.",
  component: makeSpecimenCompareCanvas({
    choiceLabel: "Layout",
    versions: [
      { id: "cards", label: "Cards", screen: CARDS, verdict: { text: "Each card orders facts its own way", tone: "accent" } },
      { id: "phone", label: "Phone table", screen: PHONE, verdict: { text: "Name, day and seats in columns", tone: "accent" } },
      { id: "squeezed", label: "6 columns", screen: SQUEEZED, verdict: { text: "All six facts, in very small text", tone: "accent" } },
    ],
    hint: "Find the answer in each version.",
    start: "cards",
  }),
};
