import type { CustomCanvasSpec } from "../registry";
import type { SortBucket, SortCard } from "../models/sorter";
import { makeSorterCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 7.7: what is worth interrupting Tariq for? Halaqa is
// fictional. The rule, stated in the reasons:
// - Tell now: he cares, and it loses value if it waits.
// - Daily summary: he cares, but later today or tomorrow is fine.
// - Stay quiet: he did not ask for it and need not act.
// Three cards point the wrong way on the surface: "URGENT" on a snack post,
// "important" on an offer, and a long-running search that sounds like it can
// wait.

export const PING_BUCKETS: SortBucket[] = [
  { id: "now", label: "Tell now", sub: "time matters" },
  { id: "daily", label: "Daily summary", sub: "can wait" },
  { id: "quiet", label: "Stay quiet", sub: "no message" },
];

export const PING_CARDS: SortCard[] = [
  {
    id: "seat",
    text: "A seat opens tonight in a group Tariq saved.",
    answer: "now",
    why: {
      daily: "Tonight is too soon for a summary. By tomorrow the seat and the meeting are gone.",
      quiet: "He saved this group to join it. A free seat is exactly what he hoped to hear.",
    },
  },
  {
    id: "chat",
    text: "Three new messages in a busy group chat.",
    answer: "daily",
    why: {
      now: "A busy chat would send messages all day. Group the messages so people do not turn everything off.",
      quiet: "He is in the group and may want to know. One summary is enough.",
    },
  },
  {
    id: "viewed",
    text: "Someone looked at Tariq's profile.",
    answer: "quiet",
    why: {
      now: "There is nothing for him to do. An interruption here has no use to him.",
      daily: "A summary should hold things he cares about. He did not ask to know who looked.",
    },
  },
  {
    id: "room",
    text: "Tonight's room changed, one hour before start.",
    answer: "now",
    why: {
      daily: "A summary would arrive after the meeting. He would walk to the wrong room.",
      quiet: "He needs this to get to the meeting. Silence would cost him the session.",
    },
  },
  {
    id: "tip",
    text: "A weekly study tip from Halaqa.",
    answer: "quiet",
    why: {
      now: "A tip never loses value by waiting, so it should not interrupt.",
      daily: "A summary could work if he asked for tips. He did not, so send nothing.",
    },
  },
  {
    id: "partner",
    text: "Partner search: 2 matches, both may join others today.",
    answer: "now",
    why: {
      daily: "He asked and is waiting, and both may join others today. Tomorrow can be too late.",
      quiet: "He started this search and left. Silence means he may never see the result.",
    },
  },
  {
    id: "files",
    text: "Two new files in a group. No deadline.",
    answer: "daily",
    why: {
      now: "Nothing is lost if he reads them tonight or tomorrow. Do not interrupt.",
      quiet: "They are from his group and may help him study. Put them in the summary.",
    },
  },
  {
    id: "snacks",
    text: "A post marked URGENT: snacks for next week.",
    answer: "daily",
    why: {
      now: "The word URGENT does not make it urgent. The snacks are next week.",
      quiet: "It is a real post from his group, so he may want it. It can sit in the summary.",
    },
  },
  {
    id: "offer",
    text: "An 'important' offer to try a new feature.",
    answer: "quiet",
    why: {
      now: "This is marketing, not something he waits for. Calling it important breaks trust.",
      daily: "Marketing needs his yes first. Without it, do not put it in his summary either.",
    },
  },
];

export const productPatternWorthAPing: CustomCanvasSpec = {
  kind: "custom",
  title: "Is it worth a message?",
  purpose: "Sort nine events into tell now, daily summary or stay quiet, with a short reason after each wrong try.",
  limits:
    "Real people want different things, so they need settings to change this. The rule follows NN/g on push notifications and Apple guidance, which binds Apple platforms only. Halaqa is fictional.",
  component: makeSorterCanvas({
    buckets: PING_BUCKETS,
    cards: PING_CARDS,
    deckLabel: "Something happens",
    prompt: "When should Halaqa tell Tariq?",
    hint: "Tap the tray this card belongs in, or drag the card onto it.",
    endNote: "Cares and cannot wait: now. Cares and can wait: summary. Otherwise: quiet.",
  }),
};
