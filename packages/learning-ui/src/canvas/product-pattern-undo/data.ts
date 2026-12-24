import type { CustomCanvasSpec } from "../registry";
import type { SpecBlock, SpecScreen } from "../models/ui-specimen";
import { makeSpecimenCompareCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 7.5: leaving and deleting a group in Halaqa
// (fictional). A vague question before a small action is weak, an undo bar fits
// an action that can be restored, and a confirm that names the loss fits one
// that cannot.

const ROW = (text: string): SpecBlock => ({
  kind: "box",
  border: true,
  pad: 8,
  children: [{ kind: "text", text, size: 12, tone: "muted" }],
});

const SURE: SpecScreen = {
  alt: "After tapping Leave, a box asks Are you sure? with the buttons Cancel and OK. It does not say what will be lost.",
  gap: 8,
  blocks: [
    { kind: "nav", title: "My groups" },
    ROW("Statistics 101 revision"),
    ROW("Physics lab prep"),
    {
      kind: "box",
      border: "accent",
      shadow: true,
      pad: 14,
      gap: 12,
      children: [
        { kind: "text", text: "Are you sure?", size: 14, weight: 700, align: "center" },
        { kind: "row", gap: 8, children: [
          { kind: "button", label: "Cancel", variant: "secondary", full: true },
          { kind: "button", label: "OK", full: true },
        ] },
      ],
    },
    { kind: "space", height: 30 },
  ],
};

const BAR: SpecScreen = {
  alt: "The group is already gone from the list. A bar says You left Statistics 101 revision, with an Undo button.",
  gap: 8,
  blocks: [
    { kind: "nav", title: "My groups" },
    ROW("Physics lab prep"),
    ROW("Arabic literature reading"),
    { kind: "space", height: 70 },
    {
      kind: "box",
      border: "accent",
      shadow: true,
      pad: 10,
      gap: 8,
      children: [
        { kind: "text", text: "You left Statistics 101 revision.", size: 12.5, weight: 600 },
        { kind: "button", label: "Undo", variant: "secondary", full: true },
      ],
    },
  ],
};

const DELETE: SpecScreen = {
  alt: "A box asks: Delete Statistics 101 revision and its 23 files for all 9 members? This cannot be undone. The buttons are Delete group and files, and Cancel.",
  gap: 8,
  blocks: [
    { kind: "nav", title: "Statistics 101" },
    {
      kind: "box",
      border: "accent",
      shadow: true,
      pad: 14,
      gap: 10,
      children: [
        { kind: "text", text: "Delete Statistics 101 revision and its 23 files for all 9 members?", size: 14, weight: 700 },
        { kind: "text", text: "This cannot be undone.", size: 12.5, tone: "bad", weight: 600 },
        { kind: "button", label: "Delete group and files", variant: "danger", full: true },
        { kind: "button", label: "Cancel", variant: "secondary", full: true },
      ],
    },
    { kind: "space", height: 40 },
  ],
};

export const productPatternUndo: CustomCanvasSpec = {
  kind: "custom",
  title: "Leaving a group, deleting a group",
  purpose: "Switch between a vague question, an undo bar and a confirm that names what a delete will remove.",
  limits:
    "A clear confirm still does not make sure anyone reads it, and undo needs the app to keep the old state. The rule comes from NN/g advice on confirmation dialogs, not a controlled test. Halaqa is fictional.",
  component: makeSpecimenCompareCanvas({
    choiceLabel: "Screen",
    versions: [
      { id: "sure", label: "Sure?", screen: SURE, verdict: { text: "It does not say what is lost", tone: "accent" } },
      { id: "bar", label: "Undo bar", screen: BAR, verdict: { text: "Already left, with Undo on screen", tone: "accent" } },
      { id: "delete", label: "Delete group", screen: DELETE, verdict: { text: "It names the group and what goes", tone: "accent" } },
    ],
    hint: "Read what each one tells the person.",
    start: "sure",
  }),
};
