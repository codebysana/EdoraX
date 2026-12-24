import type { CustomCanvasSpec } from "../registry";
import type { SortBucket, SortCard } from "../models/sorter";
import { makeSorterCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 8.2: eight empty or locked moments in Halaqa
// (fictional), each with its best next move.
//
// The rule, stated in the reasons:
// - Widen it: results exist, but a left over setting or a lock hides them.
// - Near matches: what he asked for does not exist, but something close
//   works. Label it.
// - Start one: nothing works for him, and he needs a group.
// - Tell me later: nothing yet, and there is time to wait.
// Wrong-surface cards: the locked profile page sounds like a form task, "only
// group is Saturdays" sounds like a near match, and "no group yet" with a far
// exam sounds like a reason to start one.

export const MOVE_BUCKETS: SortBucket[] = [
  { id: "widen", label: "Widen it", sub: "show hidden ones" },
  { id: "near", label: "Near matches", sub: "close, labelled" },
  { id: "start", label: "Start one", sub: "make a group" },
  { id: "later", label: "Tell me later", sub: "wait for one" },
];

export const MOVE_CARDS: SortCard[] = [
  {
    id: "rare",
    text: "Rare course. No group on any day. Exam in 5 days.",
    answer: "start",
    why: {
      widen: "Widen it is for results that a setting hides. No group exists on any day, so nothing is hidden.",
      near: "Near matches need something close to show. There is no group at all for this course.",
      later: "Tell me later needs time to wait. His exam is in 5 days.",
    },
  },
  {
    id: "saturday",
    text: "Old Saturday filter still on: 0. Without it: 4.",
    answer: "widen",
    why: {
      near: "Near matches are for when what he asked for does not exist. This filter is only left over: offer to remove it.",
      start: "Start one is for when nothing works. Four groups appear without Saturday.",
      later: "Tell me later is for groups that do not exist yet. Four exist now.",
    },
  },
  {
    id: "thursday",
    text: "No Thursday group. Two meet Wed, he is free. Exam Friday.",
    answer: "near",
    why: {
      widen: "The app must not change his day silently. He may widen it with a tap. Show Wednesday, labelled.",
      start: "Start one is for when nothing close works. Wednesday is before his Friday exam.",
      later: "Tell me later leaves him waiting while two groups could help before Friday.",
    },
  },
  {
    id: "six",
    text: "No 7 pm group. Two meet at 6 pm. He is free from 6.",
    answer: "near",
    why: {
      widen: "Widen it would drop the time without saying so. Show the two and label them 6 pm, not 7 pm.",
      start: "Start one is for when nothing close works. A 6 pm group fits his evening.",
      later: "Tell me later is for when nothing fits yet. Two groups fit now.",
    },
  },
  {
    id: "no-lead",
    text: "No group yet. Exam in 3 weeks. He will not lead one.",
    answer: "later",
    why: {
      widen: "Widen it needs hidden results. No group exists yet.",
      near: "Near matches need something close. There is nothing to show yet.",
      start: "He does not want to lead a group. With 3 weeks left, offer to tell him when one opens.",
    },
  },
  {
    id: "next-month",
    text: "His course starts next month. No groups for it yet.",
    answer: "later",
    why: {
      widen: "Widen it needs hidden results. No group for this course exists yet.",
      near: "Near matches need something close. A group for another course would not help him.",
      start: "Starting now is early: the course has not begun. Offer to tell him when groups open.",
    },
  },
  {
    id: "saturdays",
    text: "Only group: Saturdays, when he works. Exam in 6 days.",
    answer: "start",
    why: {
      widen: "Widen it adds nothing: the only group is already on screen, and he cannot go.",
      near: "A near match must still work for him. He works on Saturdays, so this one does not.",
      later: "Tell me later needs time to wait. His exam is in 6 days.",
    },
  },
  {
    id: "locked",
    text: "Locked: finish profile. His course alone fits 5 groups.",
    answer: "widen",
    why: {
      near: "These 5 are not second best: they fit his course. Show them now and ask for the rest later.",
      start: "Start one is for when nothing exists. Five groups fit, hidden behind the lock.",
      later: "Tell me later is for groups that do not exist yet. Five exist now: unlock them.",
    },
  },
];

export const productFindNextMove: CustomCanvasSpec = {
  kind: "custom",
  title: "What is the next move?",
  purpose: "Sort eight empty or locked moments into widen it, near matches, start one or tell me later.",
  limits:
    "Real moments often allow two moves on one screen. The idea of a next move follows NN/g on empty states and Baymard on no-results shop searches; the locked page case is course practice. Halaqa is fictional.",
  component: makeSorterCanvas({
    buckets: MOVE_BUCKETS,
    cards: MOVE_CARDS,
    deckLabel: "Nothing to show",
    prompt: "What is the best next move?",
    hint: "Tap the tray for the best move, or drag the card onto it.",
    endNote: "Hidden: widen. Close: label it. Nothing: start one. Time to spare: tell me.",
  }),
};
