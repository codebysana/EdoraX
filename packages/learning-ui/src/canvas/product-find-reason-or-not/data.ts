import type { CustomCanvasSpec } from "../registry";
import type { SortBucket, SortCard } from "../models/sorter";
import { makeSorterCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 8.3: when is a reason the wrong tool? Nine results
// Halaqa (fictional) could show Tariq. Each needs a reason he can check, no
// reason at all, or a reason built only from facts he gave Halaqa himself.
//
// The rule that separates the trays, stated in every reason:
// - Give a reason: Halaqa chose this for him, and the reason uses ordinary facts.
// - No reason: he chose it himself, with a search, a filter or a sort.
// - His facts only: the true cause is private (a grade, a missed class), so
//   the card may use only what he told Halaqa, or say nothing.
// Wrong-surface cards: "the only group this week" sounds like it needs no
// reason but the system chose it and "only one" is useful; "suggested because
// you asked for help" sounds private but is a fact he gave.

export const REASON_BUCKETS: SortBucket[] = [
  { id: "reason", label: "Give a reason", sub: "Halaqa chose it" },
  { id: "none", label: "No reason", sub: "he chose it" },
  { id: "his", label: "His facts only", sub: "nothing private" },
];

export const REASON_CARDS: SortCard[] = [
  {
    id: "timetable",
    text: "Halaqa picked a group for him from his timetable.",
    answer: "reason",
    why: {
      none: "No reason is for results he chose himself. Here Halaqa chose, so say why: same course, free that evening.",
      his: "His facts only is for private causes. A timetable match is an ordinary fact he gave, so a plain reason is fine.",
    },
  },
  {
    id: "filter",
    text: "He filtered: Data structures, evenings.",
    answer: "none",
    why: {
      reason: "Give a reason is for results Halaqa chose. Every result here matches his own filter, so a reason repeats his words.",
      his: "His facts only is for private causes. A filter he set is not private: it simply needs no reason.",
    },
  },
  {
    id: "grade",
    text: "Halaqa saw his Statistics grade drop.",
    answer: "his",
    why: {
      reason: "Give a reason is for ordinary facts. A dropped grade is private, and friends read screens over his shoulder.",
      none: "No reason is for results he chose. Halaqa chose this one, so it can say why, but only with facts he gave.",
    },
  },
  {
    id: "exact",
    text: "Search results for the exact name he typed.",
    answer: "none",
    why: {
      reason: "Give a reason is for results Halaqa chose. He typed the name, so the match explains itself.",
      his: "His facts only is for private causes. Nothing private here: it is his own search.",
    },
  },
  {
    id: "distance",
    text: "Five groups ranked by distance from his campus.",
    answer: "reason",
    why: {
      none: "No reason is for orders he chose. Halaqa chose this order, so say it: closest to your campus first.",
      his: "His facts only is for private causes. His campus is a fact he gave and not private, so a plain reason is fine.",
    },
  },
  {
    id: "missed",
    text: "Halaqa noticed he missed two classes.",
    answer: "his",
    why: {
      reason: "Give a reason is for ordinary facts. Missed classes are private: never put them on the card.",
      none: "No reason is for results he chose. Halaqa chose this, so if it shows a reason, use only facts he gave.",
    },
  },
  {
    id: "only-one",
    text: "The only group for his course this week.",
    answer: "reason",
    why: {
      none: "No reason is for results he chose. Halaqa chose this, and 'the only one this week' helps him decide.",
      his: "His facts only is for private causes. Being the only group is a plain fact, so say it.",
    },
  },
  {
    id: "asked",
    text: "He asked for help with Statistics last week.",
    answer: "reason",
    why: {
      none: "No reason is for results he chose. Halaqa chose the group, so say why: you asked for help with Statistics.",
      his: "It sounds private, but he told Halaqa himself. A reason built on what he said is fine to show.",
    },
  },
  {
    id: "sorted",
    text: "A list sorted by the start time he picked.",
    answer: "none",
    why: {
      reason: "Give a reason is for results Halaqa chose. He picked the sort, so the order explains itself.",
      his: "His facts only is for private causes. A sort he picked is not private: it needs no reason.",
    },
  },
];

export const productFindReasonOrNot: CustomCanvasSpec = {
  kind: "custom",
  title: "Does this result need a reason?",
  purpose: "Sort nine results by whether Halaqa should give a reason, give none, or use only facts Tariq gave it himself.",
  limits:
    "The privacy rule (build reasons only from facts the person gave and would say out loud) is course practice. It is in the spirit of Microsoft's guideline to match social norms, which was checked with designers, not tested with learners. Real cases can be less clear. Halaqa is fictional.",
  component: makeSorterCanvas({
    buckets: REASON_BUCKETS,
    cards: REASON_CARDS,
    deckLabel: "Result on Tariq's screen",
    prompt: "What should this card say?",
    hint: "Tap the tray this result belongs in, or drag the card onto it.",
    endNote: "Halaqa chose it: give a reason. He chose it: none. A private cause: only facts he gave.",
  }),
};
