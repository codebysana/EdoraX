import type { CustomCanvasSpec } from "../registry";
import type { SortBucket, SortCard } from "../models/sorter";
import { makeSorterCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 8.4: Tariq taps a group in Halaqa (fictional). What
// may Halaqa do for him?
//
// One rule, stated in the reasons:
// - Prepare it: it speaks to other people in his name, so he sends it.
// - Do it for them: it touches only his own things and can be undone.
// - Leave it: private information or a personal choice.
// Wrong-surface cards: "Send the hello message" sounds like a job to do for
// him, and the poll reply sounds too small to need his tap.

export const STEP_BUCKETS: SortBucket[] = [
  { id: "prepare", label: "Prepare it", sub: "he confirms" },
  { id: "do", label: "Do it for them", sub: "with undo" },
  { id: "leave", label: "Leave it", sub: "he chooses" },
];

export const STEP_CARDS: SortCard[] = [
  {
    id: "draft",
    text: "Write a hello message for his new group.",
    answer: "prepare",
    why: {
      do: "Do it for them is for things only he sees. This message speaks to others in his name: he should read it first.",
      leave: "Leave it is for private things and personal choices. A draft saves him typing and sends nothing.",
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
      prepare: "Prepare it is for things that speak to others. Only he sees his calendar, and he can undo this.",
      leave: "Leave it is for private things and choices. He joined, so adding the time helps and is easy to undo.",
    },
  },
  {
    id: "phone",
    text: "Share his phone number with the group.",
    answer: "leave",
    why: {
      prepare: "Prepare it is for messages he wants to send. A prepared share still pushes him on a private matter.",
      do: "Do it for them is for things only he sees. A shared number is private and hard to take back.",
    },
  },
  {
    id: "room",
    text: "Fill the group's room into his own reminder.",
    answer: "do",
    why: {
      prepare: "Prepare it is for things that speak to others. This reminder is only for him.",
      leave: "Leave it would make him copy the room by hand. It is not private and he can change it.",
    },
  },
  {
    id: "chat",
    text: "Post 'Tariq joined' in the group chat.",
    answer: "prepare",
    why: {
      do: "Do it for them is for things only he sees. The whole group would read this in his name.",
      leave: "Leaving it out is fair too. But a ready post he can send or skip saves typing and keeps his choice.",
    },
  },
  {
    id: "times",
    text: "Show his free times to the other members.",
    answer: "leave",
    why: {
      prepare: "Prepare it is for messages. This is a privacy choice, so do not fill in an answer for him.",
      do: "Do it for them is for safe, undoable chores. Who sees his week is his own choice.",
    },
  },
  {
    id: "poll",
    text: "Answer 'yes, I can come' in the group's poll.",
    answer: "prepare",
    why: {
      do: "It looks small, but it promises others he will be there. He should be the one who taps.",
      leave: "Leave it is for private things and choices with no good guess. A ready answer he confirms saves time.",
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
    endNote: "Speaks for him: prepare. Only his, can undo: do it. Private: leave it.",
  }),
};
