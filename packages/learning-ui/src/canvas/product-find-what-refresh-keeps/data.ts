import type { CustomCanvasSpec } from "../registry";
import type { SortBucket, SortCard } from "../models/sorter";
import { makeSorterCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 8.5: eight things on screen when Tariq asks Halaqa
// (fictional) for more groups.
//
// The rule, stated in the reasons:
// - Keep it: his own choices and his place.
// - Replace it: an unsaved suggestion that no longer helps.
// - Mark as new: something he has not seen, or a change he needs to notice.
// Wrong-surface cards: a changed time sounds like a reason to replace, a
// "Not for me" sounds like something to throw away.

export const KEEP_BUCKETS: SortBucket[] = [
  { id: "keep", label: "Keep it", sub: "as he left it" },
  { id: "replace", label: "Replace it", sub: "swap it out" },
  { id: "new", label: "Mark as new", sub: "make him notice" },
];

export const KEEP_CARDS: SortCard[] = [
  {
    id: "saved",
    text: "A group Tariq saved.",
    answer: "keep",
    why: {
      replace: "Replace it is for unsaved suggestions that no longer help. Saving was his choice.",
      new: "Mark as new is for things he has not seen. He saved this one himself.",
    },
  },
  {
    id: "dismissed",
    text: "His 'Not for me' choice on a group.",
    answer: "keep",
    why: {
      replace: "Replace it would lose the choice, and the group could come back. Keep the choice, so it stays hidden.",
      new: "Mark as new would show him the group again. He asked not to see it: keep it hidden.",
    },
  },
  {
    id: "full",
    text: "A group he did not save, now full.",
    answer: "replace",
    why: {
      keep: "Keep it is for his choices and place. He did not save this, and he cannot join it now.",
      new: "Mark as new is for something worth a look. A full group he never saved is not.",
    },
  },
  {
    id: "fits",
    text: "A group for his course and free time, added today.",
    answer: "new",
    why: {
      keep: "Keep it is for what he already had. He has not seen this group yet.",
      replace: "Replace it removes a suggestion. This one is arriving: mark it so he can find it.",
    },
  },
  {
    id: "filters",
    text: "His filters: Data structures, evenings.",
    answer: "keep",
    why: {
      replace: "Replace it would reset what he chose. More groups should still match his filters.",
      new: "Mark as new is for groups he has not seen. These are his own settings.",
    },
  },
  {
    id: "place",
    text: "His place in the list, where the new ones start.",
    answer: "keep",
    why: {
      replace: "Replace it would jump him to the top and make him search again. Keep his place.",
      new: "The new groups get the mark. His place in the list is not a new thing.",
    },
  },
  {
    id: "time",
    text: "A group he did not save. It moved from Monday to Tuesday.",
    answer: "new",
    why: {
      keep: "Keeping it unmarked hides the change. He may still think it meets at the old time.",
      replace: "Replace it removes a group that may now fit. Show it with its new time, marked.",
    },
  },
  {
    id: "gone",
    text: "A group he did not save, which stopped meeting.",
    answer: "replace",
    why: {
      keep: "Keep it is for his choices and place. This group is not his choice and no longer meets.",
      new: "Mark as new is for something worth a look. A group that stopped meeting is not.",
    },
  },
];

export const productFindWhatRefreshKeeps: CustomCanvasSpec = {
  kind: "custom",
  title: "Keep it, replace it, or mark it new?",
  purpose: "Sort eight things on screen into keep, replace or mark as new when the list refreshes.",
  limits:
    "This rule is course practice, supported in spirit by Microsoft's guideline to remember recent actions and Google PAIR on feedback. Keeping his place is course practice only. Halaqa is fictional.",
  component: makeSorterCanvas({
    buckets: KEEP_BUCKETS,
    cards: KEEP_CARDS,
    deckLabel: "Tariq asks for more groups",
    prompt: "What happens to this on refresh?",
    hint: "Tap the tray this belongs in, or drag the card onto it.",
    endNote: "His choices stay. Dead suggestions go. What he has not seen is marked.",
  }),
};
