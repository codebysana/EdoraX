import type { CustomCanvasSpec } from "../registry";
import type { SortBucket, SortCard } from "../models/sorter";
import { makeSorterCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 9.5: eight prompts Maryam could read to a classmate
// testing Halaqa (fictional). The app's screen words are Suggested groups,
// Join, Save and filter.
//
// The rule, stated in the reasons:
// - Leads them: it names the screen words or the steps.
// - Neutral task: a goal to act on, in everyday words.
// - Opinion: it asks what they think or would do, so nothing is watched.
// Wrong-surface cards: "Press Save on a group you like" sounds like an opinion,
// "How would you find" sounds like a task, and "Fix your plan" does not sound
// like a task at all.

export const PROMPT_BUCKETS: SortBucket[] = [
  { id: "leads", label: "Leads them", sub: "gives the way" },
  { id: "neutral", label: "Neutral task", sub: "a goal to do" },
  { id: "opinion", label: "Opinion", sub: "asks a view" },
];

export const PROMPT_CARDS: SortCard[] = [
  {
    id: "stats",
    text: "Find a Statistics group you could attend this week.",
    answer: "neutral",
    why: {
      leads: "Leads them is for screen words or steps. This gives a goal and leaves the way to them.",
      opinion: "Opinion asks for a view. This asks them to do something you can watch.",
    },
  },
  {
    id: "first",
    text: "Tap Suggested groups and join the first one.",
    answer: "leads",
    why: {
      neutral: "A neutral task gives a goal only. This gives the screen name and every step.",
      opinion: "Opinion is for asking what they think. This tells them what to tap.",
    },
  },
  {
    id: "monday",
    text: "You can only study on Mondays. Get into a group.",
    answer: "neutral",
    why: {
      leads: "It gives a limit from their life, not a button or a step. They choose the way.",
      opinion: "Opinion asks what they think. This asks them to act.",
    },
  },
  {
    id: "like",
    text: "Do you like the new home screen?",
    answer: "opinion",
    why: {
      leads: "Leads them is for giving away the way. This gives no task at all: it asks for a view.",
      neutral: "A neutral task asks for an action. Here there is nothing to watch.",
    },
  },
  {
    id: "how",
    text: "How would you find a new group?",
    answer: "opinion",
    why: {
      leads: "It names no button or step. The trouble is that it asks them to imagine, not to do.",
      neutral: "It sounds like a task, but they can answer by talking. You see nothing they do.",
    },
  },
  {
    id: "filter",
    text: "Use the filter to find an evening group.",
    answer: "leads",
    why: {
      neutral: "The goal is fine, but 'use the filter' names the control. You cannot learn if they would find it.",
      opinion: "Opinion asks for a view. This asks for an action, and tells them how.",
    },
  },
  {
    id: "clash",
    text: "Your group moved to a time you have class. Fix your plan.",
    answer: "neutral",
    why: {
      leads: "It names no screen word and no step. It gives a problem and leaves the way open.",
      opinion: "Opinion asks for a view. This asks them to solve something while you watch.",
    },
  },
  {
    id: "save",
    text: "Press Save on a group you like.",
    answer: "leads",
    why: {
      neutral: "A neutral task uses everyday words. 'Press Save' gives the button and the step.",
      opinion: "'You like' sounds like a view, but it tells them which button to press.",
    },
  },
];

export const productFeedbackLeadingOrNeutral: CustomCanvasSpec = {
  kind: "custom",
  title: "Does this prompt lead them?",
  purpose: "Sort eight test prompts into leads them, neutral task or opinion.",
  limits:
    "A prompt can be both leading and an opinion question; these each have one main fault or none. The advice follows NN/g on writing usability tasks, which is expert advice. Halaqa is fictional.",
  component: makeSorterCanvas({
    buckets: PROMPT_BUCKETS,
    cards: PROMPT_CARDS,
    deckLabel: "Prompt for a tester",
    prompt: "What kind of prompt is this?",
    hint: "On screen: Suggested groups, Join, Save, filter. Tap or drag the card.",
    endNote: "Give a goal in everyday words. Then watch, and do not steer.",
  }),
};
