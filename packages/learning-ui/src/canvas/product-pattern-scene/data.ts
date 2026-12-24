import type { CustomCanvasSpec } from "../registry";
import type { SpecBlock, SpecScreen } from "../models/ui-specimen";
import { makeSpecimenCompareCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 7.1 (set the scene): Halaqa (fictional) has grown, and
// Maryam's AI tool drew every screen as cards. The same eight groups, with the
// same facts, are shown as cards, a list and a table under one task.

type Group = { name: string; when: string; seats: number };

const GROUPS: Group[] = [
  { name: "Data structures, exam Thursday", when: "Wed 7 pm", seats: 2 },
  { name: "Statistics 101 revision", when: "Mon 7 pm", seats: 6 },
  { name: "Arabic literature reading", when: "Wed 4 pm", seats: 5 },
  { name: "Algorithms and data structures", when: "Tue 8 pm", seats: 3 },
  { name: "Physics lab prep", when: "Wed 2 pm", seats: 1 },
  { name: "Data structures revision", when: "Sun 4 pm", seats: 6 },
  { name: "Data structures, evening sprint", when: "Tue 7 pm", seats: 0 },
  { name: "Statistics 101 problem sets", when: "Sat 6 pm", seats: 0 },
];

const TASK: SpecBlock = { kind: "text", text: "Which evening groups still have seats?", size: 12.5, weight: 700, tone: "accent" };
const seatText = (n: number) => (n === 0 ? "Full" : n === 1 ? "1 seat" : `${n} seats`);
const SEARCH: SpecBlock = { kind: "field", placeholder: "Search groups" };

// The facts sit in a different order on different cards, as in the AI draft.
function groupCard(g: Group, i: number): SpecBlock {
  const name: SpecBlock = { kind: "text", text: g.name, size: 11, weight: 700 };
  const when: SpecBlock = { kind: "text", text: g.when, size: 10.5, tone: "muted" };
  const seats: SpecBlock = { kind: "text", text: seatText(g.seats), size: 10.5, tone: "muted" };
  const orders = [[name, when, seats], [name, seats, when], [when, name, seats]];
  return { kind: "box", border: true, radius: 10, pad: 7, gap: 3, children: orders[i % 3] };
}

const CARD_ROWS: SpecBlock[] = [0, 2, 4, 6].map((i) => ({
  kind: "row",
  gap: 6,
  children: [groupCard(GROUPS[i], i), groupCard(GROUPS[i + 1], i + 1)],
}));

const CARDS: SpecScreen = {
  alt: "Eight groups as cards under the task: which evening groups still have seats? Each card puts the name, day, time and seats in a different order, under a search box.",
  gap: 7,
  blocks: [TASK, SEARCH, ...CARD_ROWS],
};

const LIST: SpecScreen = {
  alt: "The same eight groups as a list under a search box. Each row has the name, then the day, time and seats on a second line in the same order.",
  gap: 7,
  blocks: [
    TASK,
    SEARCH,
    ...GROUPS.flatMap((g): SpecBlock[] => [
      { kind: "text", text: g.name, size: 12, weight: 600 },
      { kind: "text", text: `${g.when}, ${seatText(g.seats)}`, size: 10.5, tone: "muted" },
      { kind: "divider" },
    ]),
  ],
};

function tableRow(a: string, b: string, c: string, head = false): SpecBlock {
  const cell = (text: string): SpecBlock => ({ kind: "text", text, size: 11, weight: head ? 700 : 400, tone: head ? "muted" : "fg" });
  return { kind: "row", gap: 6, weights: [3.2, 1.6, 1.2], children: [cell(a), cell(b), cell(c)] };
}

const TABLE: SpecScreen = {
  alt: "The same eight groups as a table under a search box, with columns Group, When and Seats. The times and seats can be read down the two right columns.",
  gap: 7,
  blocks: [
    TASK,
    SEARCH,
    tableRow("Group", "When", "Seats", true),
    ...GROUPS.flatMap((g): SpecBlock[] => [{ kind: "divider" }, tableRow(g.name, g.when, seatText(g.seats))]),
  ],
};

export const productPatternScene: CustomCanvasSpec = {
  kind: "custom",
  title: "Eight groups, three layouts",
  purpose: "Switch between cards, a list and a table of the same eight groups and try the same task on each.",
  limits:
    "No reader was timed here, so this does not prove that one layout is faster. The rule comes from NN/g articles on cards and data tables, which are expert advice. Halaqa and its groups are fictional.",
  component: makeSpecimenCompareCanvas({
    choiceLabel: "Layout",
    versions: [
      { id: "cards", label: "Cards", screen: CARDS, verdict: { text: "Facts move from card to card", tone: "accent" } },
      { id: "list", label: "List", screen: LIST, verdict: { text: "Time and seats on the second line", tone: "accent" } },
      { id: "table", label: "Table", screen: TABLE, verdict: { text: "Time and seats in two columns", tone: "accent" } },
    ],
    hint: "Find evening groups with seats in each.",
    start: "cards",
  }),
};
