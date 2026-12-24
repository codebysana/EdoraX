import type { CustomCanvasSpec } from "../registry";
import type { SortBucket, SortCard } from "../models/sorter";
import { makeSorterCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 7.6: nine questions on "Find me a group" in Halaqa
// (fictional). Tariq has linked a timetable and signed in with a student email.
// The rule, stated in the reasons:
// Ask in this order:
// - Drop it: the answer changes no group found.
// - Fill it in: it changes the result and Halaqa already knows it.
// - Ask it: it changes the result and Halaqa does not know it.
// Three cards point the wrong way on the surface: campus and free evenings
// sound like they must be asked, and a phone number sounds useful.

export const ASK_BUCKETS: SortBucket[] = [
  { id: "changes", label: "Ask it", sub: "needed, not known" },
  { id: "have", label: "Fill it in", sub: "already known" },
  { id: "drop", label: "Drop it", sub: "changes nothing" },
];

export const ASK_CARDS: SortCard[] = [
  {
    id: "course",
    text: "Which course do you need a group for?",
    answer: "have",
    why: {
      changes: "It changes the groups, but Halaqa knows it from the link. Fill it in.",
      drop: "The course picks the groups, so it matters. Halaqa knows it, so fill it in.",
    },
  },
  {
    id: "level",
    text: "Do you want a starter or an advanced group?",
    answer: "changes",
    why: {
      have: "It changes the groups, and nothing he linked shows it. Ask him.",
      drop: "The answer picks different groups, and Halaqa does not know it. Ask.",
    },
  },
  {
    id: "colour",
    text: "Your favourite colour, for your profile.",
    answer: "drop",
    why: {
      changes: "A colour changes no group that is found. It only adds a step.",
      have: "It changes no group found, so there is nothing to fill in. Drop it.",
    },
  },
  {
    id: "evenings",
    text: "Which evenings are you free?",
    answer: "have",
    why: {
      changes: "Free evenings change the groups, but his timetable shows them. Fill them in.",
      drop: "Free time changes the groups. His timetable has it, so fill it in.",
    },
  },
  {
    id: "language",
    text: "Which language should the group use?",
    answer: "changes",
    why: {
      have: "It changes the groups, and nothing he linked says it. Ask him.",
      drop: "A group in another language is a bad match. It matters and is not known.",
    },
  },
  {
    id: "phone",
    text: "Your phone number, before you can join.",
    answer: "drop",
    why: {
      changes: "A number changes no group found. Drop it until a step needs it.",
      have: "He gave it at sign-up, but it changes no group found. Do not ask it here.",
    },
  },
  {
    id: "campus",
    text: "Which campus do you study on?",
    answer: "have",
    why: {
      changes: "Campus changes the groups, but his student email gives it. Fill it in.",
      drop: "Campus picks which groups are near. Halaqa knows it, so fill it in.",
    },
  },
  {
    id: "birth",
    text: "Your date of birth.",
    answer: "drop",
    why: {
      changes: "Groups are picked by course and time, not age. It changes nothing.",
      have: "It changes no group found, so it does not matter who has it. Drop it.",
    },
  },
  {
    id: "hear",
    text: "How did you hear about us?",
    answer: "drop",
    why: {
      changes: "This helps Maryam, not the search. It changes no group he is shown.",
      have: "It changes no group found, so there is nothing to fill in. Drop it.",
    },
  },
];

export const productPatternAskLess: CustomCanvasSpec = {
  kind: "custom",
  title: "Ask less",
  purpose: "Sort nine questions on Find me a group into ask it, fill it in, or drop it.",
  limits:
    "Using data for a new purpose is also a privacy question that usability advice does not answer. The rule comes from GOV.UK and NN/g guidance and WCAG 3.3.7, which covers one process. Halaqa is fictional.",
  component: makeSorterCanvas({
    buckets: ASK_BUCKETS,
    cards: ASK_CARDS,
    deckLabel: "Question on the form",
    prompt: "What should Halaqa do with this?",
    hint: "Halaqa has his timetable link and student email. Tap or drag the card.",
    endNote: "Changes nothing: drop. Known: fill. Needed, not known: ask.",
  }),
};
