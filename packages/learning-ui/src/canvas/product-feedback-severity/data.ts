import type { CustomCanvasSpec } from "../registry";
import type { SortBucket, SortCard } from "../models/sorter";
import { makeSorterCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 9.4: seven note groups from twelve classmates who
// tried Halaqa (fictional). Judge how many, how bad and how often. Effort is a
// separate question.
//
// The rule, stated in the reasons:
// - Fix now: it stops a task or leads people wrong.
// - Fix later: it gets in the way, but the task still gets done.
// - Leave out: a wish, with no task blocked. Write one line why.
// Wrong-surface cards: "once" sounds mild but led to a wrong day, "6 of 12"
// sounds urgent but the task got done, and a map sounds like a big gap.

export const SEVERITY_BUCKETS: SortBucket[] = [
  { id: "now", label: "Fix now", sub: "stops or misleads" },
  { id: "later", label: "Fix later", sub: "gets in the way" },
  { id: "out", label: "Leave out", sub: "note why" },
];

export const SEVERITY_CARDS: SortCard[] = [
  {
    id: "saved",
    text: "Saved groups lost: 7 of 12, every time, they gave up.",
    answer: "now",
    why: {
      later: "Fix later is for tasks that still get done. These people gave up, and it happens every time.",
      out: "Leave out is for wishes that block nothing. This is common, lasting and stops the task.",
    },
  },
  {
    id: "dark",
    text: "Dark mode: 2 of 12 said they would like it.",
    answer: "out",
    why: {
      now: "Fix now is for what stops or misleads people. No one reported being stopped or misled.",
      later: "Fix later is for something that got in the way. No trouble is reported: note it as a wish.",
    },
  },
  {
    id: "wifi",
    text: "Join fails on campus wifi: 4 of 12, every time.",
    answer: "now",
    why: {
      later: "Fix later is for tasks that still get done. A failed Join is the task not done, every time.",
      out: "Leave out is for wishes. Joining is the main task, and it fails.",
    },
  },
  {
    id: "font",
    text: "Small font: 3 of 12, on every visit. All could read it.",
    answer: "later",
    why: {
      now: "Fix now is for what stops or misleads. All three read it, though it is hard every visit.",
      out: "Leave out is for wishes with no cost. This one makes reading harder each time.",
    },
  },
  {
    id: "map",
    text: "Map of groups: 1 of 12 asked, and gave no reason.",
    answer: "out",
    why: {
      now: "A map is big, but size is not severity. No one reported being stopped, and it names a fix, not a problem.",
      later: "Fix later is for a problem that got in the way. No problem is stated: ask what they needed.",
    },
  },
  {
    id: "near",
    text: "Unlabelled near matches: 5 of 12 joined a wrong day once.",
    answer: "now",
    why: {
      later: "'Once' sounds mild, but impact decides: they joined a wrong-day group. Five people were misled.",
      out: "Leave out is for wishes. This led 5 of 12 to a wrong choice.",
    },
  },
  {
    id: "back",
    text: "Back clears filters: 6 of 12, every time. All redid them.",
    answer: "later",
    why: {
      now: "Many people met it, but each redid the filters and finished. Stopped and misled tasks go first.",
      out: "Leave out is for wishes. This costs half the testers extra work every time.",
    },
  },
];

export const productFeedbackSeverity: CustomCanvasSpec = {
  kind: "custom",
  title: "Which problems go first?",
  purpose: "Sort seven groups of notes into fix now, fix later or leave out by how many, how bad and how often.",
  limits:
    "Twelve classmates are not a measure of how often real users hit a problem. NN/g rates severity by frequency, impact and persistence and advises more than one rater; effort is judged apart. The three trays are the course's. Halaqa is fictional.",
  component: makeSorterCanvas({
    buckets: SEVERITY_BUCKETS,
    cards: SEVERITY_CARDS,
    deckLabel: "Group of notes",
    prompt: "What happens to this group?",
    hint: "Tap the tray this group belongs in, or drag the card onto it.",
    endNote: "Rate how many, how bad and how often. Then weigh effort on its own.",
  }),
};
