import type { CustomCanvasSpec } from "../registry";
import type { SortBucket, SortCard } from "../models/sorter";
import { makeSorterCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 7.6: nine questions on "Find me a group" in Halaqa
// (fictional). Tariq has linked a timetable and signed in with a student email.
// The rule, stated in the reasons:
// - Changes result: the answer picks different groups and Halaqa lacks it.
// - Already have it: Halaqa can fill it in from what he gave.
// - Drop it: the answer changes no group found now.
// Three cards point the wrong way on the surface: campus and free evenings
// sound like they must be asked, and a phone number sounds useful.

export const ASK_BUCKETS: SortBucket[] = [
  { id: "changes", label: "Changes result", sub: "ask it" },
  { id: "have", label: "Already have it", sub: "fill it in" },
  { id: "drop", label: "Drop it", sub: "do not ask" },
];

export const ASK_CARDS: SortCard[] = [
  {
    id: "course",
    text: "Which course do you need a group for?",
    answer: "have",
    why: {
      changes: "It does change the result, but Halaqa has it from the link. Show it and let him change it.",
      drop: "The course picks the groups, so it is needed. It just does not need to be typed again.",
    },
  },
  {
    id: "level",
    text: "Do you want a starter or an advanced group?",
    answer: "changes",
    why: {
      have: "His timetable shows courses and hours, not how hard a group he wants. Ask him.",
      drop: "The answer picks different groups, so it earns its place.",
    },
  },
  {
    id: "colour",
    text: "Your favourite colour, for your profile.",
    answer: "drop",
    why: {
      changes: "A colour changes no group that is found. It only adds a step.",
      have: "Halaqa does not know it, and does not need to for finding a group.",
    },
  },
  {
    id: "evenings",
    text: "Which evenings are you free?",
    answer: "have",
    why: {
      changes: "Free evenings do change the result, but his timetable shows them. Fill them in for him to check.",
      drop: "Halaqa needs free time to pick groups. It can read it from the timetable instead of asking.",
    },
  },
  {
    id: "language",
    text: "Which language should the group use?",
    answer: "changes",
    why: {
      have: "Nothing he linked says which language he wants to study in. Ask him.",
      drop: "A group in a language he cannot follow is a bad match, so the answer matters.",
    },
  },
  {
    id: "phone",
    text: "Your phone number, before you can join.",
    answer: "drop",
    why: {
      changes: "A phone number does not change which groups fit. Ask later only if a step needs it.",
      have: "Halaqa does not have it here, and joining a group does not need it yet.",
    },
  },
  {
    id: "campus",
    text: "Which campus do you study on?",
    answer: "have",
    why: {
      changes: "Campus does change the result, but his student email already gives it. Show it, allow a change.",
      drop: "The campus picks which groups are near, so keep it as a filled field.",
    },
  },
  {
    id: "birth",
    text: "Your date of birth.",
    answer: "drop",
    why: {
      changes: "Study groups are picked by course and time, not by age. It changes nothing here.",
      have: "The point is not who has it. Finding a group does not need it, so do not ask.",
    },
  },
  {
    id: "hear",
    text: "How did you hear about us?",
    answer: "drop",
    why: {
      changes: "This helps Maryam, not Tariq's search. It changes no group he is shown.",
      have: "Halaqa does not know it, and Tariq should not have to tell it to find a group.",
    },
  },
];

export const productPatternAskLess: CustomCanvasSpec = {
  kind: "custom",
  title: "Ask less",
  purpose: "Sort nine questions on Find me a group into changes the result, already have it, or drop it.",
  limits:
    "Using data for a new purpose is also a privacy question that usability advice does not answer. The rule comes from GOV.UK and NN/g guidance and WCAG 3.3.7, which covers one process. Halaqa is fictional.",
  component: makeSorterCanvas({
    buckets: ASK_BUCKETS,
    cards: ASK_CARDS,
    deckLabel: "Question on the form",
    prompt: "What should Halaqa do with this?",
    hint: "Halaqa has his timetable link and student email. Tap or drag the card.",
    endNote: "Ask what changes the result. Fill in what you have. Drop the rest.",
  }),
};
