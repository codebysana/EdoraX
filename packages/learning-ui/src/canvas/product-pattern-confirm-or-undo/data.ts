import type { CustomCanvasSpec } from "../registry";
import type { SortBucket, SortCard } from "../models/sorter";
import { makeSorterCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 7.5: how much should Halaqa (fictional) stand between
// a tap and the result? The rule, stated in the reasons:
// - Just do it: small, and one tap puts it back.
// - Offer undo: it removes something, but Halaqa can restore it.
// - Confirm first: serious, or it cannot be taken back. Name what happens.
// Three cards point the wrong way on the surface: "delete" on a note that is
// kept is an undo case, "send" is a confirm case, and "close" is nothing.

export const CONFIRM_BUCKETS: SortBucket[] = [
  { id: "do", label: "Just do it", sub: "no question" },
  { id: "undo", label: "Offer undo", sub: "act, then undo" },
  { id: "confirm", label: "Confirm first", sub: "name the loss" },
];

export const CONFIRM_CARDS: SortCard[] = [
  {
    id: "save",
    text: "Save a group to look at later.",
    answer: "do",
    why: {
      undo: "Tapping Save again already removes it. A separate undo bar adds nothing.",
      confirm: "Nothing is lost by saving. A question here only teaches people to click through.",
    },
  },
  {
    id: "leave",
    text: "Leave a group that you can join again.",
    answer: "undo",
    why: {
      do: "Leaving by mistake is possible and he may miss messages. Give him a way back right away.",
      confirm: "He can join again, so asking first slows every leave. Do it and offer undo.",
    },
  },
  {
    id: "delete",
    text: "Delete a group: 23 shared files, 9 members.",
    answer: "confirm",
    why: {
      do: "Nine people lose 23 files. That is too serious to happen on one tap.",
      undo: "These files cannot be brought back here, so undo would be a false promise. Ask and name the loss.",
    },
  },
  {
    id: "mute",
    text: "Mute a busy chat.",
    answer: "do",
    why: {
      undo: "An undo bar would also work, but the mute button already unmutes in one tap. Nothing is lost.",
      confirm: "Muting loses nothing and is easy to turn off. A question would only be in the way.",
    },
  },
  {
    id: "remove-member",
    text: "Remove a member, who can be added back.",
    answer: "undo",
    why: {
      do: "This changes another person's access. A wrong tap needs an easy way back.",
      confirm: "The member can be added back, so do it and offer undo. Confirm is for serious loss.",
    },
  },
  {
    id: "time",
    text: "Change the meeting time for all 9 members.",
    answer: "confirm",
    why: {
      do: "Nine people plan around this time. One slip could send them to the wrong meeting.",
      undo: "The time can be set back, but members may have seen it and changed plans. Ask first.",
    },
  },
  {
    id: "open-list",
    text: "Close the list of members.",
    answer: "do",
    why: {
      undo: "Opening the list again is the undo. No extra button is needed.",
      confirm: "Close sounds final, but nothing is lost. Asking would be noise.",
    },
  },
  {
    id: "draft",
    text: "Delete your own draft, kept for 30 days.",
    answer: "undo",
    why: {
      do: "It removes his writing. Show him that it is gone and how to get it back.",
      confirm: "Delete sounds serious, but the draft is kept for 30 days. Undo is enough.",
    },
  },
  {
    id: "send-change",
    text: "Send a room change message to 9 members.",
    answer: "confirm",
    why: {
      do: "Nine people may walk to the wrong room. A sent message is hard to take back.",
      undo: "A message that was read cannot be unread. Show the room and ask before sending.",
    },
  },
];

export const productPatternConfirmOrUndo: CustomCanvasSpec = {
  kind: "custom",
  title: "Just do it, undo or confirm?",
  purpose: "Sort nine actions into just do it, offer undo or confirm first, with a short reason after each wrong try.",
  limits:
    "Some actions could fairly go in two trays, and undo is only honest if the app can really restore. The rule comes from NN/g articles on confirmation and undo, which are expert advice. Halaqa is fictional.",
  component: makeSorterCanvas({
    buckets: CONFIRM_BUCKETS,
    cards: CONFIRM_CARDS,
    deckLabel: "Action in Halaqa",
    prompt: "What should happen on this tap?",
    hint: "Tap the tray this card belongs in, or drag the card onto it.",
    endNote: "Small: do it. Can be restored: offer undo. Serious or final: confirm and name it.",
  }),
};
