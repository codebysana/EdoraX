import type { CustomCanvasSpec } from "../registry";
import type { SortBucket, SortCard } from "../models/sorter";
import { makeSorterCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 7.4: a panel or sheet, or a page of its own? Halaqa
// is fictional. One question decides, and each reason states it: does the
// person go straight back to the list? Yes: panel or sheet. No, or there is
// no list behind them: own page.
// Three cards point the wrong way on the surface: a phone sounds like it
// forbids a sheet, a link in a chat sounds like a quick peek, and file names
// from a long list sound like they need a page.

export const PANEL_BUCKETS: SortBucket[] = [
  { id: "panel", label: "Panel or sheet", sub: "back to the list" },
  { id: "page", label: "Own page", sub: "leaves the list" },
];

export const PANEL_CARDS: SortCard[] = [
  {
    id: "next-meeting",
    text: "Tariq checks one meeting time, then reads on.",
    answer: "panel",
    why: {
      page: "He goes straight back to the list. A page would take him away for one short fact.",
    },
  },
  {
    id: "rules",
    text: "Tariq reads a group's long rules for 5 minutes.",
    answer: "page",
    why: {
      panel: "He does not go straight back to the list. Long reading needs the room of a page.",
    },
  },
  {
    id: "name",
    text: "Tariq checks who runs one group in his list.",
    answer: "panel",
    why: {
      page: "He goes straight back to the list. A whole page for one name is too much.",
    },
  },
  {
    id: "send",
    text: "A friend taps a link to a group in a chat.",
    answer: "page",
    why: {
      panel: "The friend has no list to go straight back to. Open the group as its own page.",
    },
  },
  {
    id: "edit",
    text: "Edit a group's details in a form of 12 fields.",
    answer: "page",
    why: {
      panel: "He stays to fill 12 fields instead of going straight back. A sheet can close by mistake.",
    },
  },
  {
    id: "phone-look",
    text: "On a phone, see how many seats are free.",
    answer: "panel",
    why: {
      page: "He goes straight back to the list. A phone does not force a page for one number.",
    },
  },
  {
    id: "quick-link",
    text: "Yousef writes a 20-line plan for a meeting.",
    answer: "page",
    why: {
      panel: "He stays to write instead of going straight back to the list. Long typing needs a page.",
    },
  },
  {
    id: "three-files",
    text: "See the 3 newest file names of a listed group.",
    answer: "panel",
    why: {
      page: "He goes straight back to the list. Three file names do not need a page.",
    },
  },
];

export const productPatternPanelOrPage: CustomCanvasSpec = {
  kind: "custom",
  title: "Panel or own page?",
  purpose: "Sort eight cases into a panel or sheet, or a page of its own, with a short reason after each wrong try.",
  limits:
    "Real cases can go either way, and a panel with its own address can also be shared. The one question is the course's summary of Material 3 and NN/g advice on sheets and dialogs. Halaqa is fictional.",
  component: makeSorterCanvas({
    buckets: PANEL_BUCKETS,
    cards: PANEL_CARDS,
    deckLabel: "What someone is doing",
    prompt: "A panel, or a page of its own?",
    hint: "Tap the tray this card belongs in, or drag the card onto it.",
    endNote: "Straight back to the list: panel. Stays or has no list: page.",
  }),
};
