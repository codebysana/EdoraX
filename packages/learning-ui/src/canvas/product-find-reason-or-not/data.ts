import type { CustomCanvasSpec } from "../registry";
import type { SortBucket, SortCard } from "../models/sorter";
import { makeSorterCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 8.3: when is a reason the wrong tool? Nine results
// Halaqa (fictional) could show Tariq. Each needs a reason he can check, no
// reason at all, or should not have been picked with that fact.
//
// The rule that separates the trays, stated in every reason:
// - Give a reason: Halaqa chose this for him, and the reason uses ordinary facts.
// - No reason: he chose it himself, with a search, a filter or a sort.
// - Do not use it: the fact behind the pick is private (a grade, a missed
//   class) and he did not give it for this, so do not pick with it. Ask first.
// Wrong-surface cards: "the only group this week" sounds like it needs no
// reason but the system chose it and "only one" is useful; "he asked for
// help" sounds private but he gave that fact for this purpose.

export const REASON_BUCKETS: SortBucket[] = [
  { id: "reason", label: "Give a reason", sub: "Halaqa chose it" },
  { id: "none", label: "No reason", sub: "he chose it" },
  { id: "unused", label: "Do not use it", sub: "private fact" },
];

export const REASON_CARDS: SortCard[] = [
  {
    id: "timetable",
    text: "He linked his timetable to find groups. Halaqa picked one.",
    answer: "reason",
    why: {
      none: "No reason is for results he chose himself. Here Halaqa chose, so say why: same course, free that evening.",
      unused: "His timetable is linked so Halaqa can find groups. Using it for that is fine: say why.",
    },
  },
  {
    id: "filter",
    text: "He filtered: Data structures, evenings.",
    answer: "none",
    why: {
      reason: "Give a reason is for results Halaqa chose. Every result here matches his own filter, so a reason repeats his words.",
      unused: "He set this filter to get these results. Use it. It just needs no reason.",
    },
  },
  {
    id: "grade",
    text: "Halaqa picked a group using his Statistics grade.",
    answer: "unused",
    why: {
      reason: "A true reason shows his grade, and another reason hides the real one. Do not pick with it.",
      none: "Saying nothing still uses a grade he did not offer for this. Do not pick with it, or ask first.",
    },
  },
  {
    id: "exact",
    text: "Search results for the exact name he typed.",
    answer: "none",
    why: {
      reason: "Give a reason is for results Halaqa chose. He typed the name, so the match explains itself.",
      unused: "Nothing private is used here: it is his own search.",
    },
  },
  {
    id: "distance",
    text: "Five groups ranked by distance from his campus.",
    answer: "reason",
    why: {
      none: "No reason is for orders he chose. Halaqa chose this order, so say it: closest to your campus first.",
      unused: "He gave his campus so Halaqa can find places near him. Use it and say so.",
    },
  },
  {
    id: "missed",
    text: "Halaqa picked a group because he missed classes.",
    answer: "unused",
    why: {
      reason: "Missed classes are private, and another reason would hide the real one. Do not pick with them.",
      none: "Hiding the reason still uses a fact he did not offer for this. Do not pick with it, or ask first.",
    },
  },
  {
    id: "only-one",
    text: "The only group for his course this week.",
    answer: "reason",
    why: {
      none: "No reason is for results he chose. Halaqa chose this, and 'the only one this week' helps him decide.",
      unused: "Being the only group this week is not a private fact. Use it and say it.",
    },
  },
  {
    id: "asked",
    text: "He asked for help with Statistics last week.",
    answer: "reason",
    why: {
      none: "No reason is for results he chose. Halaqa chose the group, so say why: you asked for help with Statistics.",
      unused: "It sounds private, but he told Halaqa so it could help. Using it for that is fine.",
    },
  },
  {
    id: "sorted",
    text: "A list sorted by the start time he picked.",
    answer: "none",
    why: {
      reason: "Give a reason is for results Halaqa chose. He picked the sort, so the order explains itself.",
      unused: "He picked this sort to get this order. Use it. It needs no reason.",
    },
  },
];

export const productFindReasonOrNot: CustomCanvasSpec = {
  kind: "custom",
  title: "Does this result need a reason?",
  purpose: "Sort nine results by whether Halaqa should give a reason, give none, or not use a private fact.",
  limits:
    "The privacy rule (do not choose with a private fact the person did not give for that purpose) is course practice. It is in the spirit of Microsoft's guideline to match social norms, which was checked with designers, not tested with learners. Real cases can be less clear. Halaqa is fictional.",
  component: makeSorterCanvas({
    buckets: REASON_BUCKETS,
    cards: REASON_CARDS,
    deckLabel: "Result on Tariq's screen",
    prompt: "What should Halaqa do here?",
    hint: "Tap the tray this result belongs in, or drag the card onto it.",
    endNote: "Halaqa chose: say why. He chose: none. Private fact: do not use it.",
  }),
};
