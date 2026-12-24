import type { CustomCanvasSpec } from "../registry";
import type { SortBucket, SortCard } from "../models/sorter";
import { makeSorterCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 9.3: eight of Maryam's notes about Halaqa
// (fictional), grouped by theme.
//
// The rule, stated in the reasons:
// - Saved work: something they kept is lost or changed.
// - Empty results: they looked and got nothing.
// - Unclear words: a word or label did not tell them what it means.
// - Other: none of these. Do not force it.
// Wrong-surface cards: "I see none of them" sounds like empty results, and "I
// thought Save would join me" sounds like saved work.

export const THEME_BUCKETS: SortBucket[] = [
  { id: "saved", label: "Saved work", sub: "things they kept" },
  { id: "empty", label: "Empty results", sub: "search or filter" },
  { id: "words", label: "Unclear words", sub: "what does it say" },
  { id: "other", label: "Other", sub: "fits none" },
];

export const THEME_CARDS: SortCard[] = [
  {
    id: "match",
    text: "What does the 'match' number mean?",
    answer: "words",
    why: {
      saved: "Saved work is for things they kept. This asks what a label means.",
      empty: "Empty results is for nothing shown. They see a number and cannot read it.",
      other: "Other is for notes that fit no theme. An unclear label has one.",
    },
  },
  {
    id: "gone",
    text: "After Refresh, my two groups were gone.",
    answer: "saved",
    why: {
      empty: "Empty results is for a search that shows nothing. Here something they kept was lost.",
      words: "Unclear words is for a label they misread. The trouble here is losing what they saved.",
      other: "Other is for notes that fit no theme. This one is clearly about saved work.",
    },
  },
  {
    id: "saturday",
    text: "I picked Saturday and got a white page.",
    answer: "empty",
    why: {
      saved: "Saved work is for things they kept. They only chose a filter.",
      words: "Unclear words is for a label they misread. Saturday is clear: nothing came back.",
      other: "Other is for notes that fit no theme. This is another empty result.",
    },
  },
  {
    id: "bus",
    text: "The app is slow on the bus.",
    answer: "other",
    why: {
      saved: "Saved work is for lost or changed saved things. Nothing was lost.",
      empty: "Empty results is for nothing shown. Slow is not the same as empty.",
      words: "Unclear words is for confusing labels. No word is the problem. Do not force it.",
    },
  },
  {
    id: "save-join",
    text: "I thought 'Save' would join me to the group.",
    answer: "words",
    why: {
      saved: "It mentions Save, but nothing saved was lost. The word led them to expect something else.",
      empty: "Empty results is for nothing shown. They saw the group and misread the button.",
      other: "Other is for notes that fit no theme. A misread button word has one.",
    },
  },
  {
    id: "search",
    text: "My course search came back with a blank page.",
    answer: "empty",
    why: {
      saved: "Saved work is for things they kept. They were still looking.",
      words: "Unclear words is for a label they misread. Here there was nothing to read or do.",
      other: "Other is for notes that fit no theme. A blank search result has one.",
    },
  },
  {
    id: "three",
    text: "I picked out three groups. Today I see none of them.",
    answer: "saved",
    why: {
      empty: "'See none' sounds empty, but these groups were theirs. Empty results is for a search with no match.",
      words: "Unclear words is for a label they misread. No word is the problem here.",
      other: "Other is for notes that fit no theme. This fits: their own groups went missing.",
    },
  },
  {
    id: "submit",
    text: "The button says 'Submit'. Submit what?",
    answer: "words",
    why: {
      saved: "Saved work is for things they kept. This is about a button word.",
      empty: "Empty results is for nothing shown. The button is there; its word is unclear.",
      other: "Other is for notes that fit no theme. This fits the words theme.",
    },
  },
];

export const productFeedbackGroup: CustomCanvasSpec = {
  kind: "custom",
  title: "Group the notes by theme",
  purpose: "Sort eight notes into saved work, empty results, unclear words or other.",
  limits:
    "Here the themes are given; in real work they come from the notes. NN/g's affinity method says not to force clusters or ignore small ones; keeping an Other tray is course practice. Halaqa is fictional.",
  component: makeSorterCanvas({
    buckets: THEME_BUCKETS,
    cards: THEME_CARDS,
    deckLabel: "Note from a classmate",
    prompt: "Which theme does this note fit?",
    hint: "Tap the tray this note belongs in, or drag the card onto it.",
    endNote: "Group what is alike. Do not force the odd one, and do not drop it.",
  }),
};
