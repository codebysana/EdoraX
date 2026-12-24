import type { CustomCanvasSpec } from "../registry";
import type { SpecBlock, SpecScreen } from "../models/ui-specimen";
import { makeSpecimenCompareCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 8.4: one group, the same facts (6 members, created
// 3 November, meets Wednesday at 7 pm), shown as facts only, with one Join
// button, after the tap with a ready hello, and drawn three ways on three
// screens. Nothing is sent for Tariq.
// Halaqa is fictional.

const GROUP = "Data structures, exam Thursday";
const MEETS = "Meets: Wednesday, 7 pm";

const card = (children: SpecBlock[]): SpecBlock => ({ kind: "box", fill: "card", border: true, radius: 12, pad: 10, gap: 6, children });
const name: SpecBlock = { kind: "text", text: GROUP, size: 13, weight: 700 };
const line = (text: string): SpecBlock => ({ kind: "text", text, size: 13 });
const where = (text: string): SpecBlock => ({ kind: "text", text, size: 12, weight: 600, tone: "muted" });

function row(a: string, b: string, c: string, head = false): SpecBlock {
  const cell = (text: string): SpecBlock => ({ kind: "text", text, size: 12, weight: head ? 700 : 400, tone: head ? "muted" : "fg" });
  return { kind: "row", gap: 8, weights: [3, 1.8, 1.6], children: [cell(a), cell(b), cell(c)] };
}

const FACTS: SpecScreen = {
  alt: "A table row: the group Data structures, exam Thursday, 6 members, created 3 November, meets Wednesday at 7 pm. There is no button.",
  gap: 10,
  blocks: [
    { kind: "nav", title: "Groups" },
    row("Group", "Members", "Created", true),
    { kind: "divider" },
    row(GROUP, "6", "3 Nov"),
    line(MEETS),
    { kind: "space", height: 190 },
  ],
};

const ONE: SpecScreen = {
  alt: "The same group as a card with its members, date and meeting time, and one Join button. Nothing has been tapped yet.",
  gap: 10,
  blocks: [
    { kind: "nav", title: "Groups" },
    card([name, line("6 members, created 3 Nov"), line(MEETS), { kind: "button", label: "Join", full: true }]),
    { kind: "space", height: 180 },
  ],
};

const AFTER: SpecScreen = {
  alt: "The same group as a card after Tariq tapped Join on it. It says You joined, has a Leave button, and offers a hello message he can edit, with Send and Skip buttons. Nothing has been sent.",
  gap: 10,
  blocks: [
    { kind: "nav", title: "Groups" },
    card([
      name,
      line("6 members, created 3 Nov"),
      line(MEETS),
      { kind: "pill", text: "You joined", tone: "good" },
      { kind: "button", label: "Leave", variant: "ghost", size: 12 },
      { kind: "field", label: "Hello message, not sent", value: "Hi, I am Tariq. See you Wed.", hint: "Edit it, send it or skip it." },
      { kind: "row", gap: 10, children: [
        { kind: "button", label: "Send", full: true },
        { kind: "button", label: "Skip", variant: "secondary", full: true },
      ] },
    ]),
    { kind: "space", height: 30 },
  ],
};

const THREE: SpecScreen = {
  alt: "The same group drawn three ways. Home has a filled Join button first. Search has an Add me button under the facts. Suggestions has an Enter group link in another place.",
  gap: 10,
  blocks: [
    where("On Home"),
    card([name, { kind: "button", label: "Join", full: true }, line("6 members, created 3 Nov"), line(MEETS)]),
    where("On Search"),
    card([line("6 members, created 3 Nov"), name, line(MEETS), { kind: "button", label: "Add me", variant: "secondary" }]),
    where("On Suggestions"),
    card([line(MEETS), name, { kind: "button", label: "Enter group", variant: "ghost", align: "center" }, line("6 members, created 3 Nov")]),
  ],
};

export const productFindNextStep: CustomCanvasSpec = {
  kind: "custom",
  title: "One next step, in place",
  purpose: "Switch between facts only, one Join button, the card after Join, and one group drawn three ways.",
  limits:
    "Preparing the next step is course practice, supported in spirit by NN/g heuristics on recognition, control and consistency and by Microsoft's guidelines. No test here shows people join more. Halaqa is fictional.",
  component: makeSpecimenCompareCanvas({
    choiceLabel: "Design",
    versions: [
      { id: "facts", label: "Facts only", screen: FACTS, verdict: { text: "Facts, but no way to act here", tone: "bad" } },
      { id: "step", label: "One step", screen: ONE, verdict: { text: "One Join, beside the facts", tone: "good" } },
      { id: "after", label: "After Join", screen: AFTER, verdict: { text: "Joined. Hello unsent. He can leave", tone: "good" } },
      { id: "three", label: "3 designs", screen: THREE, verdict: { text: "One group, three ways to join it", tone: "bad" } },
    ],
    hint: "Ask what Tariq can do next on each.",
    start: "facts",
  }),
};
