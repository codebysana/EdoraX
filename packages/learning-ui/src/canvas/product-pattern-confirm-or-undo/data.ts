import type { CustomCanvasSpec } from "../registry";
import type { SortBucket, SortCard } from "../models/sorter";
import { makeSorterCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 7.5: how much should Halaqa (fictional) stand between
// a tap and the result? The rule, stated in the reasons:
// Ask in this order:
// - Serious, or cannot come back: confirm first and name what happens.
// - The way back stays on screen: just do it.
// - The item leaves the screen but can be restored: offer undo.
// Three cards point the wrong way on the surface: "delete" on a draft that is
// kept is an undo case, "send" is a confirm case, and "close" is nothing.

export const CONFIRM_BUCKETS: SortBucket[] = [
  { id: "do", label: "Just do it", sub: "way back in view" },
  { id: "undo", label: "Offer undo", sub: "gone, restorable" },
  { id: "confirm", label: "Confirm first", sub: "serious or final" },
];

export const CONFIRM_CARDS: SortCard[] = [
  {
    id: "save",
    text: "Save a group. A second tap removes it.",
    answer: "do",
    why: {
      undo: "The Save button stays on screen and takes it back. An undo bar would only repeat it.",
      confirm: "Nothing is serious and the way back is on screen. A question teaches people to click through.",
    },
  },
  {
    id: "leave",
    text: "Leave a group. It drops off your list. You can rejoin.",
    answer: "undo",
    why: {
      do: "The group leaves the screen, so the way back is not in view. Offer Undo.",
      confirm: "He can rejoin, so it is not serious or final. Do it, then offer Undo.",
    },
  },
  {
    id: "delete",
    text: "Delete a group: 23 files, 9 members. No restore.",
    answer: "confirm",
    why: {
      do: "Nine people lose 23 files for good. Serious or final comes first: confirm.",
      undo: "The files cannot be restored, so undo would be a false promise. Ask and name the loss.",
    },
  },
  {
    id: "mute",
    text: "Mute a chat. The Unmute button stays there.",
    answer: "do",
    why: {
      undo: "Unmute is already on screen, so an undo bar would only repeat it.",
      confirm: "Nothing serious is lost and the way back is on screen. Do not ask.",
    },
  },
  {
    id: "remove-saved",
    text: "Remove a file from your saved list. It stays in the group.",
    answer: "undo",
    why: {
      do: "The file leaves your list, so the way back is not in view. Offer Undo.",
      confirm: "Only your list changes and the group keeps the file. Offer Undo.",
    },
  },
  {
    id: "time",
    text: "Change the meeting time for all 9 members.",
    answer: "confirm",
    why: {
      do: "Nine people plan around this time, so it is serious. Ask before it changes.",
      undo: "The time can be set back, but plans may have changed. It is serious, so confirm.",
    },
  },
  {
    id: "open-list",
    text: "Close the list of members.",
    answer: "do",
    why: {
      undo: "The button that opens the list stays on screen. No Undo is needed.",
      confirm: "Close sounds final, but the way back stays on screen. Asking only slows people.",
    },
  },
  {
    id: "draft",
    text: "Delete your draft. It leaves the list, kept 30 days.",
    answer: "undo",
    why: {
      do: "The draft leaves the screen. Show him how to get it back with Undo.",
      confirm: "Delete sounds serious, but the draft is kept for 30 days. Undo is enough.",
    },
  },
  {
    id: "send-change",
    text: "Send a room change message to 9 members.",
    answer: "confirm",
    why: {
      do: "Nine people may walk to the wrong room. A sent message cannot be taken back.",
      undo: "A message that was read cannot be unread. Show the room and ask before sending.",
    },
  },
];

export const productPatternConfirmOrUndo: CustomCanvasSpec = {
  kind: "custom",
  title: "Just do it, undo or confirm?",
  purpose: "Sort nine actions into just do it, offer undo or confirm first, with a short reason after each wrong try.",
  limits:
    "The order of questions is the course's way to sort, and undo is only honest if the app can really restore. The advice behind it is from NN/g articles on confirmation and undo. Halaqa is fictional.",
  component: makeSorterCanvas({
    buckets: CONFIRM_BUCKETS,
    cards: CONFIRM_CARDS,
    deckLabel: "Action in Halaqa",
    prompt: "What should happen on this tap?",
    hint: "Tap the tray this card belongs in, or drag the card onto it.",
    endNote: "Serious or final: confirm. Way back in view: do it. Gone: undo.",
  }),
};
