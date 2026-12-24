import type { CustomCanvasSpec } from "../registry";
import type { SortBucket, SortCard } from "../models/sorter";
import { makeSorterCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 8.4: Tariq taps a group in Halaqa (fictional). What
// may Halaqa do for him?
//
// One rule, asked in this order and stated in the reasons:
// - Leave it: private information, or an answer only he knows.
// - Prepare it: other people will read it in his name, so he sends it.
// - Do it for them: it touches only his own things and can be undone.
// Wrong-surface cards: "Send the hello message" and the room booking sound
// like jobs to do for him, and the poll reply sounds too small to need him.

export const STEP_BUCKETS: SortBucket[] = [
  { id: "prepare", label: "Prepare it", sub: "he confirms" },
  { id: "do", label: "Do it for them", sub: "with undo" },
  { id: "leave", label: "Leave it", sub: "he chooses" },
];

export const STEP_CARDS: SortCard[] = [
  {
    id: "booking",
    text: "Book a library room for the group in his name.",
    answer: "prepare",
    why: {
      do: "The library gets a request in his name. Fill in the form, and let him check it and send it.",
      leave: "Nothing here is private, and a filled form saves typing. Have it ready, with Send left to him.",
    },
  },
  {
    id: "send",
    text: "Send the hello message to the group.",
    answer: "prepare",
    why: {
      do: "Never send for him. Others would read words he did not check. Have it ready and let him tap Send.",
      leave: "Leave it would give him nothing. Halaqa can have the message ready, with Send left to him.",
    },
  },
  {
    id: "calendar",
    text: "Put the meeting in his calendar after he joins.",
    answer: "do",
    why: {
      prepare: "Prepare it is for things others will read. Only he sees his calendar, and he can undo this.",
      leave: "Leave it is for private things and answers only he knows. He joined, so the time is known.",
    },
  },
  {
    id: "phone",
    text: "Share his phone number with the group.",
    answer: "leave",
    why: {
      prepare: "His number is private. A prepared share still pushes him to give it away.",
      do: "Do it for them is for things only he sees. A shared number is private and hard to take back.",
    },
  },
  {
    id: "room",
    text: "Fill the group's room into his own reminder.",
    answer: "do",
    why: {
      prepare: "Prepare it is for things others will read. This reminder is only for him.",
      leave: "Leave it would make him copy the room by hand. It is not private and he can change it.",
    },
  },
  {
    id: "files",
    text: "Add the group's files to his own reading list.",
    answer: "do",
    why: {
      prepare: "Prepare it is for things others will read. Only he sees his list.",
      leave: "Nothing private and nothing to guess: he joined this group. He can remove them again.",
    },
  },
  {
    id: "times",
    text: "Show his free times to the other members.",
    answer: "leave",
    why: {
      prepare: "This is private. Who sees his week is his choice, so do not fill in an answer for him.",
      do: "Do it for them is for safe, undoable jobs. Who sees his week is his own choice.",
    },
  },
  {
    id: "poll",
    text: "Tick 'yes, I can come' in the group's poll.",
    answer: "leave",
    why: {
      prepare: "A ticked yes is a choice made for him. Only he knows if he can come. Tick nothing.",
      do: "It looks small, but it promises others he will be there. Only he can say that.",
    },
  },
];

export const productFindPreparedOrDone: CustomCanvasSpec = {
  kind: "custom",
  title: "Prepare it, do it, or leave it?",
  purpose: "Sort eight actions after Tariq taps a group by what Halaqa may do for him.",
  limits:
    "The three-way rule is course practice, supported in spirit by Microsoft's guideline to narrow what a system does when in doubt and NN/g's heuristic on user control. Teams may draw the lines elsewhere. Halaqa is fictional.",
  component: makeSorterCanvas({
    buckets: STEP_BUCKETS,
    cards: STEP_CARDS,
    deckLabel: "After Tariq taps a group",
    prompt: "What should Halaqa do here?",
    hint: "Tap the tray this action belongs in, or drag the card onto it.",
    endNote: "Private or only he knows: leave. Others read it: prepare. His own: do.",
  }),
};
