import type { CustomCanvasSpec } from "../registry";
import type { SortBucket, SortCard } from "../models/sorter";
import { makeSorterCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 9.2: nine notes from Maryam's classmates about Halaqa
// (fictional). Does each note tell what happened, what to change, or both?
//
// The rule, stated in the reasons:
// - Seen: something that happened to the person.
// - Suggested: a change or wish, with nothing that happened.
// - Both: one of each, so split the note.
// Wrong-surface cards: "I thought I should wait" has "should" but is only what
// happened; "I think students would like reminders" sounds observed but is a
// wish; the home button note sounds like a story only.

export const SEEN_BUCKETS: SortBucket[] = [
  { id: "seen", label: "Seen", sub: "what happened" },
  { id: "suggested", label: "Suggested", sub: "what to change" },
  { id: "both", label: "Both", sub: "split it" },
];

export const SEEN_CARDS: SortCard[] = [
  {
    id: "join",
    text: "I tapped Join and nothing happened.",
    answer: "seen",
    why: {
      suggested: "Suggested is for a change they ask for. This asks for nothing: it says what happened.",
      both: "Both needs an event and a change. There is only the event here.",
    },
  },
  {
    id: "map",
    text: "Add a map of all groups.",
    answer: "suggested",
    why: {
      seen: "Seen is for what happened to them. Nothing happened here: it names a change.",
      both: "Both needs an event too. The note gives none, so ask what they were trying to do.",
    },
  },
  {
    id: "dark",
    text: "Make it dark.",
    answer: "suggested",
    why: {
      seen: "Seen is for what happened. This only tells Maryam what to change.",
      both: "Both needs an event too. There is none, such as a screen too bright to read.",
    },
  },
  {
    id: "empty",
    text: "The list was empty so I left, please add filters.",
    answer: "both",
    why: {
      seen: "Seen covers only the first half. They also asked for filters.",
      suggested: "Suggested covers only the filters. The empty list and leaving are what happened.",
    },
  },
  {
    id: "wait",
    text: "I thought I should wait, so I stared at a blank page.",
    answer: "seen",
    why: {
      suggested: "The word 'should' is about what they thought then. They ask Maryam for no change.",
      both: "Both needs a change too. All of this is what happened to them.",
    },
  },
  {
    id: "vanished",
    text: "Saved groups vanished after refresh, keep them.",
    answer: "both",
    why: {
      seen: "Seen covers the vanishing. 'Keep them' is a change they ask for.",
      suggested: "Suggested covers 'keep them'. The vanishing is something that happened.",
    },
  },
  {
    id: "course",
    text: "I could not find my course.",
    answer: "seen",
    why: {
      suggested: "Suggested is for a change they ask for. They only say what they could not do.",
      both: "Both needs a change too. They name none, though you may think of one.",
    },
  },
  {
    id: "back",
    text: "I kept getting lost. A home button would help.",
    answer: "both",
    why: {
      seen: "Seen covers getting lost. The home button is a change they suggest.",
      suggested: "Suggested covers the button. Getting lost is something that happened to them.",
    },
  },
  {
    id: "remind",
    text: "I think students would like reminders.",
    answer: "suggested",
    why: {
      seen: "It sounds like something they noticed, but nothing happened. It is a guess about a wish.",
      both: "Both needs an event too. The note reports none.",
    },
  },
];

export const productFeedbackSeenOrSuggested: CustomCanvasSpec = {
  kind: "custom",
  title: "Seen or suggested?",
  purpose: "Sort nine classmate notes into what happened, what to change, or both.",
  limits:
    "Splitting notes is course practice. NN/g advice says requests are useful but not always the best answer, so keep them as one possible fix. A second-hand note may hold no event at all. Halaqa is fictional.",
  component: makeSorterCanvas({
    buckets: SEEN_BUCKETS,
    cards: SEEN_CARDS,
    deckLabel: "Note from a classmate",
    prompt: "What does this note hold?",
    hint: "Tap the tray this note belongs in, or drag the card onto it.",
    endNote: "Keep what happened as evidence. Treat the fix as one idea to test.",
  }),
};
