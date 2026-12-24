import type { CustomCanvasSpec } from "../registry";
import type { SortBucket, SortCard } from "../models/sorter";
import { makeSorterCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 7.4: a panel or sheet, or a page of its own? Halaqa
// is fictional. The rule, stated in the reasons:
// - Panel or sheet: a short look while the list still matters.
// - Own page: long reading, long tasks, or anything that needs its own address.
// Three cards point the wrong way on the surface: a phone sounds like it
// forbids a sheet, "quick link" sounds like a quick panel, and "long list"
// sounds like a page.

export const PANEL_BUCKETS: SortBucket[] = [
  { id: "panel", label: "Panel or sheet", sub: "a short look" },
  { id: "page", label: "Own page", sub: "its own address" },
];

export const PANEL_CARDS: SortCard[] = [
  {
    id: "next-meeting",
    text: "Check a group's next meeting while scanning.",
    answer: "panel",
    why: {
      page: "A page takes him away from the list he is scanning. A short fact fits beside it or in a sheet.",
    },
  },
  {
    id: "rules",
    text: "Read a group's long rules.",
    answer: "page",
    why: {
      panel: "A panel or sheet suits a short look. Long reading in a small box is hard and easy to close by mistake.",
    },
  },
  {
    id: "name",
    text: "Check one member's name.",
    answer: "panel",
    why: {
      page: "A whole page for one name makes him leave and come back. Keep the list and show it on top.",
    },
  },
  {
    id: "send",
    text: "Lina sends a group to a friend.",
    answer: "page",
    why: {
      panel: "The friend needs an address that opens this group. A panel with no address cannot be sent.",
    },
  },
  {
    id: "edit",
    text: "Edit a group's details in a form of 12 fields.",
    answer: "page",
    why: {
      panel: "A long form in a sheet scrolls inside a small box, and one wrong swipe can close it.",
    },
  },
  {
    id: "phone-look",
    text: "On a phone, take a short look at free seats.",
    answer: "panel",
    why: {
      page: "A phone does not force a page. A sheet that covers part of the screen is fine for a short look.",
    },
  },
  {
    id: "quick-link",
    text: "A quick link to one group, to post in a chat.",
    answer: "page",
    why: {
      panel: "Quick describes the link, not the look. The link must open this group, so it needs an address.",
    },
  },
  {
    id: "three-files",
    text: "See the 3 newest files, then go on scrolling.",
    answer: "panel",
    why: {
      page: "Three file names are a short look. A page would lose his place in a long list.",
    },
  },
];

export const productPatternPanelOrPage: CustomCanvasSpec = {
  kind: "custom",
  title: "Panel or own page?",
  purpose: "Sort eight cases into a panel or sheet, or a page of its own, with a short reason after each wrong try.",
  limits:
    "Some cases could go either way, and a panel with its own address can also be shared. The rule combines Material 3 and NN/g guidance on sheets and dialogs with an older W3C standard (2010) on addresses. Halaqa is fictional.",
  component: makeSorterCanvas({
    buckets: PANEL_BUCKETS,
    cards: PANEL_CARDS,
    deckLabel: "What Tariq is doing",
    prompt: "A panel, or a page of its own?",
    hint: "Tap the tray this card belongs in, or drag the card onto it.",
    endNote: "Short look, list matters: panel. Long task: page. To share: its own address.",
  }),
};
