import type { CustomCanvasSpec } from "../registry";
import type { SortBucket, SortCard } from "../models/sorter";
import { makeSorterCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 7.3: which layout fits the content and the task?
// Halaqa is fictional. The rule, stated in the reasons:
// - List: many items of one kind, scanned one after another.
// - Cards: a mixed set of different kinds, to browse.
// - Table: several facts compared across items. Plan it for phones.
// Three cards point the wrong way on the surface: "pick a group to join"
// sounds like cards, "group photos" sounds like cards, and "phone" sounds as
// if a table cannot work.

export const LAYOUT_BUCKETS: SortBucket[] = [
  { id: "list", label: "List", sub: "scan one kind" },
  { id: "cards", label: "Cards", sub: "a mix of things" },
  { id: "table", label: "Table", sub: "compare facts" },
];

export const LAYOUT_CARDS: SortCard[] = [
  {
    id: "thirty",
    text: "Scan 30 similar groups to find one by name.",
    answer: "list",
    why: {
      cards: "Cards suit a mix of different things. Thirty groups are one kind, and cards make them harder to scan.",
      table: "A table helps compare several facts. Here the task uses one fact, the name, so a list is enough.",
    },
  },
  {
    id: "five",
    text: "Compare day, time and seats across 5 groups.",
    answer: "table",
    why: {
      list: "A list suits scanning one fact. Three facts across five groups need columns that line up.",
      cards: "Cards put the same fact in separate boxes. Comparing day, time and seats means hunting in each.",
    },
  },
  {
    id: "home",
    text: "A home screen with a group, a file and a poll.",
    answer: "cards",
    why: {
      list: "A list suits items of one kind. A group, a file and a poll are different and need different shapes.",
      table: "A table needs the same facts for every row. These three things share almost no facts.",
    },
  },
  {
    id: "pick",
    text: "Pick one group to join from 8 similar ones.",
    answer: "list",
    why: {
      cards: "Choosing sounds like cards, but the groups are one kind. A list keeps each fact in the same place.",
      table: "A table helps when several facts decide. This case only asks him to pick among similar items.",
    },
  },
  {
    id: "phone",
    text: "On a phone, compare 12 facts about 3 groups.",
    answer: "table",
    why: {
      list: "A list cannot line up 12 facts. Keep the table: keep names in view and let him pick 2 or 3 columns.",
      cards: "Three tall cards force him to remember facts while scrolling. Use a table with chosen columns.",
    },
  },
  {
    id: "news",
    text: "Browse what is new: a file, a poll, a meeting.",
    answer: "cards",
    why: {
      list: "A list treats them as one kind. Each of these needs its own shape, and he is only browsing.",
      table: "A file, a poll and a meeting have different facts, so most table cells would be empty.",
    },
  },
  {
    id: "files",
    text: "Find one of 20 shared files by its name.",
    answer: "list",
    why: {
      cards: "Files are all one kind. Cards take more space and show fewer of them on each screen.",
      table: "Only the name matters for this task. Extra columns add reading without helping.",
    },
  },
  {
    id: "photos",
    text: "Groups have photos. Which has the most seats?",
    answer: "table",
    why: {
      list: "A list can show seats, but comparing them is easier when they stand in one column.",
      cards: "Photos suggest cards, but the task is comparing numbers. Put the seats in one column.",
    },
  },
  {
    id: "members",
    text: "See the 25 members of a group, name by name.",
    answer: "list",
    why: {
      cards: "Members are one kind of item. A card for each would fit only a few names on a screen.",
      table: "A table helps compare several facts. The task only reads names, so a list is enough.",
    },
  },
];

export const productPatternWhichLayout: CustomCanvasSpec = {
  kind: "custom",
  title: "List, cards or table?",
  purpose: "Sort nine contents and tasks into list, cards or table, with a short reason after each wrong try.",
  limits:
    "Real screens can mix layouts. The rule comes from NN/g articles on cards, tables and tables on phones, which are expert advice. The table advice on tasks is about large work tables. Halaqa is fictional.",
  component: makeSorterCanvas({
    buckets: LAYOUT_BUCKETS,
    cards: LAYOUT_CARDS,
    deckLabel: "Content or task",
    prompt: "Which layout fits this best?",
    hint: "Tap the tray this card belongs in, or drag the card onto it.",
    endNote: "One kind to scan: list. A mix to browse: cards. Facts to compare: table.",
  }),
};
