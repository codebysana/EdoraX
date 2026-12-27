// Comparing a learner's design with a lab's reference solution, in plain words.
// Pure and server-importable. `lines` stays directional for learners ("lower",
// "smaller") without revealing raw answer numbers in text hints, while `parts`
// carries structured side-by-side diffs for interactive split comparison.

import type { ComponentKind, PropertyDef } from "./catalog";
import { COMPONENT_CATALOG, SIZE_CATALOG } from "./catalog";
import type { Board, BoardNode, HldLabSpec } from "./types";
import type { ChallengeReport } from "./challenge";

export interface CompareLine {
  text: string;
  /** Labels of the learner's failing checks this difference helps explain. */
  explains: string[];
}

/** How one part of the reference design stands against the learner's design. */
export interface GhostState {
  state: "matched" | "missing" | "diff";
  /** Short notes for an under-configured part: "Hit rate lower". */
  notes: string[];
}

export interface ComparePropDiff {
  id: string;
  label: string;
  mineRaw: number | string;
  refRaw: number | string;
  direction: "lower" | "higher" | "smaller" | "larger" | "diff" | "toggle-on" | "toggle-off";
}

export interface ComparePartDiff {
  kind: ComponentKind;
  status: "matched" | "missing" | "diff" | "extra";
  refNodeId?: string;
  mineNodeId?: string;
  mineCount: number;
  refCount: number;
  props: ComparePropDiff[];
  explains: string[];
}

export interface CompareLinkDiff {
  from: ComponentKind;
  to: ComponentKind;
  explains: string[];
}

export interface CompareResult {
  /** By node id in the reference design. */
  nodes: Record<string, GhostState>;
  /** By node id in the learner's design. */
  mineNodes: Record<string, GhostState>;
  /** Structured per-component diff entries for split-board and inspector comparison. */
  parts: ComparePartDiff[];
  /** Links present in the reference between two parts the learner has, missing in yours. */
  missingLinks: CompareLinkDiff[];
  lines: CompareLine[];
  failing: number;
  /** How many of the failing checks at least one difference explains. */
  explained: number;
  headline: string;
}

const label = (kind: ComponentKind) => COMPONENT_CATALOG[kind].label;
const price = (id: unknown) => SIZE_CATALOG.find((s) => s.id === id)?.pricePerHour ?? 0;

function propValue(node: BoardNode, key: string): number | string | undefined {
  return node.props?.[key] ?? COMPONENT_CATALOG[node.kind].properties.find((p) => p.id === key)?.default;
}

/** Format a property value cleanly in plain words (without AWS service override). */
export function formatComparePropValue(prop: PropertyDef, v: number | string): string {
  if (prop.type === "toggle") return Number(v) > 0 ? "On" : "Off";
  if (prop.type === "ratio") return `${Math.round(Number(v) * 100)}%`;
  return String(v);
}

/** The learner's nodes of each kind, in board order. */
function byKind(board: Board): Map<ComponentKind, BoardNode[]> {
  const map = new Map<ComponentKind, BoardNode[]>();
  for (const n of board.nodes) map.set(n.kind, [...(map.get(n.kind) ?? []), n]);
  return map;
}

export function compareDesigns(spec: HldLabSpec, mine: Board, report: ChallengeReport): CompareResult {
  const solution = spec.solution;
  if (!solution) {
    return {
      nodes: {},
      mineNodes: {},
      parts: [],
      missingLinks: [],
      lines: [],
      failing: 0,
      explained: 0,
      headline: "This lab has no reference solution.",
    };
  }
  const failing = report.checks.filter((c) => !c.pass);
  const failingById = new Map(failing.map((c) => [c.id, c.label]));
  const explainsOf = (ids: string[]) => [...new Set(ids.filter((id) => failingById.has(id)).map((id) => failingById.get(id)!))];

  const ref = byKind(solution.board);
  const own = byKind(mine);
  const partChecks = (kind: ComponentKind) => {
    const node = ref.get(kind)?.[0];
    return node ? solution.parts[node.id]?.checks ?? [] : [];
  };
  const lines: CompareLine[] = [];
  const nodes: Record<string, GhostState> = {};
  const mineNodeStates: Record<string, GhostState> = {};
  const parts: ComparePartDiff[] = [];
  const missingLinks: CompareLinkDiff[] = [];

  for (const [kind, refNodes] of ref) {
    if (kind === "client") {
      const m0 = own.get("client")?.[0];
      if (m0) mineNodeStates[m0.id] = { state: "matched", notes: [] };
      if (refNodes[0]) nodes[refNodes[0].id] = { state: "matched", notes: [] };
      continue;
    }
    const mineNodes = own.get(kind) ?? [];
    const checks = partChecks(kind);
    const explains = explainsOf(checks);
    if (mineNodes.length === 0) {
      for (const n of refNodes) nodes[n.id] = { state: "missing", notes: [] };
      lines.push({ text: `The reference has a ${label(kind).toLowerCase()}. Your design has none.`, explains });
      parts.push({
        kind,
        status: "missing",
        refNodeId: refNodes[0]?.id,
        mineCount: 0,
        refCount: refNodes.length,
        props: [],
        explains,
      });
      continue;
    }
    refNodes.forEach((n, i) => {
      if (i >= mineNodes.length) nodes[n.id] = { state: "missing", notes: [] };
    });
    if (mineNodes.length < refNodes.length) {
      lines.push({
        text: `The reference has ${refNodes.length} of these: ${label(kind).toLowerCase()}. You have ${mineNodes.length}.`,
        explains,
      });
    }
    const refNode = refNodes[0]!;
    const mineNode = mineNodes[0]!;
    const notes: string[] = [];
    const propDiffs: ComparePropDiff[] = [];

    for (const prop of COMPONENT_CATALOG[kind].properties) {
      if (prop.id === "down") continue;
      const a = propValue(mineNode, prop.id);
      const b = propValue(refNode, prop.id);
      if (a === b || a === undefined || b === undefined) continue;
      let text: string;
      let direction: ComparePropDiff["direction"] = "diff";
      if (prop.type === "toggle") {
        const aOn = Number(a) > 0;
        direction = aOn ? "toggle-on" : "toggle-off";
        text = `${label(kind)}: "${prop.label}" is ${aOn ? "on in your design and off" : "off in your design and on"} in the reference.`;
      } else {
        const how =
          prop.type === "size"
            ? price(a) < price(b)
              ? "smaller"
              : "larger"
            : typeof a === "number" && typeof b === "number"
              ? a < b
                ? "lower"
                : "higher"
              : "different";
        direction = how === "different" ? "diff" : how;
        text = `${label(kind)}: "${prop.label}" is ${how} than in the reference.`;
      }
      lines.push({ text, explains });
      notes.push(
        prop.type === "toggle"
          ? `${prop.label} ${Number(a) > 0 ? "on" : "off"}`
          : `${prop.label} ${
              typeof a === "number" && typeof b === "number"
                ? a < b
                  ? "lower"
                  : "higher"
                : prop.type === "size"
                  ? price(a) < price(b)
                    ? "smaller"
                    : "larger"
                  : "differs"
            }`,
      );
      propDiffs.push({
        id: prop.id,
        label: prop.label,
        mineRaw: a,
        refRaw: b,
        direction,
      });
    }
    if (mineNodes.length < refNodes.length) notes.push("fewer than reference");
    const status = notes.length > 0 ? "diff" : "matched";
    nodes[refNode.id] = { state: status, notes };
    for (const m of mineNodes) mineNodeStates[m.id] = { state: status, notes };
    parts.push({
      kind,
      status,
      refNodeId: refNode.id,
      mineNodeId: mineNode.id,
      mineCount: mineNodes.length,
      refCount: refNodes.length,
      props: propDiffs,
      explains,
    });
  }

  // Links, by the kinds they join, so renamed or repeated parts do not confuse the comparison.
  const kindOf = (board: Board, id: string) => board.nodes.find((n) => n.id === id)?.kind;
  const mineLinks = new Set(mine.edges.map((e) => `${kindOf(mine, e.from)}>${kindOf(mine, e.to)}`));
  const seen = new Set<string>();
  for (const e of solution.board.edges) {
    const from = kindOf(solution.board, e.from);
    const to = kindOf(solution.board, e.to);
    if (!from || !to) continue;
    const key = `${from}>${to}`;
    if (seen.has(key) || mineLinks.has(key)) continue;
    seen.add(key);
    if (!own.has(from) || !own.has(to)) continue;
    const linkExplains = explainsOf([...partChecks(from), ...partChecks(to)]);
    missingLinks.push({ from, to, explains: linkExplains });
    lines.push({
      text: `The reference links ${label(from).toLowerCase()} to ${label(to).toLowerCase()}. Yours does not.`,
      explains: linkExplains,
    });
  }

  for (const [kind, mineNodes] of own) {
    if (!ref.has(kind)) {
      const extraExplains = explainsOf(["cost"]);
      lines.push({
        text: `You added a ${label(kind).toLowerCase()} that the reference does not use.`,
        explains: extraExplains,
      });
      for (const m of mineNodes) {
        mineNodeStates[m.id] = { state: "diff", notes: ["Not in reference"] };
      }
      parts.push({
        kind,
        status: "extra",
        mineNodeId: mineNodes[0]?.id,
        mineCount: mineNodes.length,
        refCount: 0,
        props: [],
        explains: extraExplains,
      });
    }
  }

  const explainedLabels = new Set(lines.flatMap((l) => l.explains));
  const explained = failing.filter((c) => explainedLabels.has(c.label)).length;
  const headline =
    failing.length === 0
      ? lines.length === 0
        ? "Your design matches the reference, and passes every check."
        : "Your design passes every check. These are the differences from the reference."
      : lines.length === 0
        ? `Your design fails ${failing.length} check${failing.length === 1 ? "" : "s"}, but nothing differs in parts, settings or links. Read each failure's reason.`
        : `Your design fails ${failing.length} check${failing.length === 1 ? "" : "s"}. These differences explain ${explained} of them.`;

  return {
    nodes,
    mineNodes: mineNodeStates,
    parts,
    missingLinks,
    lines,
    failing: failing.length,
    explained,
    headline,
  };
}
