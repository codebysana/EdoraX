"use client";

// Interactive HLD architecture workbench and challenge runner.
//
// Redesigned around Edorax's Paper + Cobalt kit:
// - Single unified header bar across inline and fullscreen (no stacked Esc banner).
// - Direct click-to-inspect: clicking any node opens its Tune / Why inspector
//   inside the docked workspace column (or clean bottom sheet on phones).
// - Non-blocking run diagnostics: finishes directly into the Checks panel instead of
//   a modal takeover, with Click-to-Show highlighting on the board.
// - True Side-by-Side Split View + Diff Inspector when comparing with the Reference.

import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { DragEvent, KeyboardEvent, MouseEvent as ReactMouseEvent } from "react";
import { createPortal } from "react-dom";
import {
  Background,
  BackgroundVariant,
  BaseEdge,
  ConnectionMode,
  Controls,
  EdgeLabelRenderer,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  getSmoothStepPath,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type EdgeProps,
  type FinalConnectionState,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { ComponentKind } from "./catalog";
import { COMPONENT_CATALOG, SIZE_CATALOG, canConnect, isComponentKind, roleOf } from "./catalog";
import type { Board, HldLabSpec } from "./types";
import { initialControls, type BoardControls, type NodeConfig } from "./hld-board-model";
import type { EdgePart, ModelResult, TierLoad } from "./tiered-architecture";
import { runChallenge, runModel } from "./challenge";
import { PHASE_MS, ResultsDialog, RunPanelContent, type RunState } from "./RunPanel";
import { SettingsDrawer, cacheSentence } from "./SettingsDrawer";
import { CompareView, ConfirmBar, PartExplainer, PartList } from "./SolutionPanel";
import {
  compareDesigns,
  type ComparePartDiff,
  type CompareResult,
  type GhostState,
} from "./solution";
import {
  BOARD_CSS,
  FAMILY_LABEL,
  RED,
  ROLE_LABEL,
  colorOf,
  familyColor,
  familyOf,
  paletteFor,
  tint,
} from "./board-style";
import { NamesProvider, useNames } from "./names-context";
import { KindGlyph } from "./Glyph";
import { KIND_BRAND_ICON, NodeCard, TestsDock, TestsDockClose, UiIcon, WireTag, loadState } from "../lab-ui";

const DRAG_TYPE = "application/x-lab-kind";
const HEAD_BTN =
  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[6px] border border-border bg-card px-2.5 text-[12px] font-medium text-foreground transition-colors hover:border-[color:var(--lab-accent)]/60 hover:bg-muted/70 disabled:opacity-45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--lab-accent)]";
const NODE_W = 198;
const NODE_H = 112;
const EMPTY_SET: Set<string> = new Set();

type TierData = { kind: ComponentKind };
type Ctx = {
  tiers: Map<string, TierLoad>;
  cfg: Record<string, NodeConfig>;
  reachable: Set<string>;
  selected: string | null;
  drawerId: string | null;
  hit: Set<string>;
  armed: Set<string>;
  locked: boolean;
  running: boolean;
  ghost?: Record<string, GhostState>;
  nameOf: (kind: ComponentKind) => string;
  sizeLabel: (kind: ComponentKind, sizeId: string) => string;
  awsMode: boolean;
  readOnly: boolean;
  openSettings: (id: string) => void;
  focus: Set<string> | null;
};
const BoardCtx = createContext<Ctx | null>(null);

const PORT =
  "!h-2.5 !w-2.5 !rounded-full !border-2 !border-white dark:!border-[#111836] transition-transform hover:!scale-[1.45] after:absolute after:-inset-3 after:content-['']";

const TierNode = memo(function TierNode({ id, data }: NodeProps<Node<TierData>>) {
  const ctx = useContext(BoardCtx)!;
  const cfg = ctx.cfg[id] ?? {};
  const tier = ctx.tiers.get(id);
  const down = Boolean(cfg.down);
  const linked = ctx.reachable.has(id);
  const size = typeof cfg.size === "string" ? cfg.size : null;
  const count =
    typeof cfg.count === "number"
      ? cfg.count
      : typeof cfg.replicas === "number"
        ? cfg.replicas + 1
        : typeof cfg.zones === "number"
          ? cfg.zones
          : 1;
  const load = tier && linked && !down && !tier.managed ? tier.utilisation : null;
  const units = tier && !tier.managed && linked ? tier.units : count;
  const color = colorOf(data.kind);
  const brand = ctx.awsMode || data.kind.startsWith("aws-") ? KIND_BRAND_ICON[data.kind] : undefined;
  const subtitle = size
    ? `${ctx.sizeLabel(data.kind, size)}${units > 1 ? ` · ${units}x` : ""}`
    : ROLE_LABEL[roleOf(data.kind)];

  return (
    <NodeCard
      name={ctx.nameOf(data.kind)}
      subtitle={subtitle}
      role={roleOf(data.kind)}
      brand={brand}
      color={color}
      units={units}
      load={load}
      lost={ctx.hit.has(id) && !down}
      down={down}
      armed={ctx.armed.has(id)}
      linked={linked}
      managed={Boolean(tier?.managed)}
      selected={ctx.selected === id}
      dimmed={ctx.focus != null && !ctx.focus.has(id)}
      open={ctx.drawerId === id}
      readOnly={ctx.readOnly}
      shaking={ctx.running && down}
      ghost={ctx.ghost?.[id]}
      note={tier?.note}
      caption={data.kind === "client" ? "Where requests start" : undefined}
      title={tier?.cacheStats && linked && !down ? cacheSentence(tier.cacheStats) : undefined}
      tuneFor={id}
      tuneDisabled={ctx.locked}
      onTune={data.kind === "client" && !ctx.readOnly ? undefined : () => ctx.openSettings(id)}
    >
      <Handle type="source" id="t" position={Position.Top} className={PORT} style={{ backgroundColor: color }} />
      <Handle type="source" id="r" position={Position.Right} className={PORT} style={{ backgroundColor: color }} />
      <Handle type="source" id="l" position={Position.Left} className={PORT} style={{ backgroundColor: color }} />
      <Handle type="source" id="b" position={Position.Bottom} className={PORT} style={{ backgroundColor: color }} />
    </NodeCard>
  );
});
const nodeTypes = { tier: TierNode };

type LinkState = "live" | "hot" | "over" | "dead";
type FlowData = { color: string; state: LinkState; flow: number; dim: boolean; parts: EdgePart[] };

function dotsFor(flow: number): number {
  if (flow < 1) return 0;
  return Math.min(4, Math.max(1, Math.ceil(Math.log10(flow + 1)) - 1));
}

const FlowEdge = memo(function FlowEdge({
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  selected,
  data,
}: EdgeProps<Edge<FlowData>>) {
  const running = useContext(BoardCtx)?.running ?? false;
  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 10,
  });
  const state = data?.state ?? "live";
  const color = data?.color ?? "var(--lab-compute)";
  const strained = state === "hot" || state === "over";
  const fade = (data?.dim ? 0.2 : 1) * (state === "dead" ? 0.65 : 1);
  // Only animate packet markers while a run is actively playing so idle boards stay 60fps.
  const dots = running && state !== "dead" ? Math.min(2, dotsFor(data?.flow ?? 0)) : 0;
  const duration = strained ? 0.9 : 1.6;
  const dash = state === "dead" ? "2 5" : state === "over" ? "10 3" : state === "hot" ? "10 3 2 3" : "8 5";
  return (
    <>
      <path
        d={path}
        fill="none"
        stroke="var(--lab-grid)"
        strokeWidth={selected ? 7 : 5}
        strokeLinecap="round"
        opacity={0.4 * fade}
        aria-hidden
      />
      <BaseEdge
        path={path}
        markerEnd={markerEnd}
        interactionWidth={36}
        className={state === "dead" ? undefined : "lab-edge-live"}
        style={{
          stroke: color,
          strokeWidth: state === "over" ? 3.5 : selected || strained ? 2.75 : 2,
          strokeDasharray: dash,
          opacity: fade,
        }}
      />
      {Array.from({ length: dots }, (_, i) => (
        <rect
          key={i}
          x={-3}
          y={-1.25}
          width={6}
          height={2.5}
          rx={1.25}
          fill={color}
          opacity={fade}
          className="lab-packet"
          aria-hidden
        >
          <animateMotion
            dur={`${duration}s`}
            begin={`${-(duration / dots) * i}s`}
            repeatCount="indefinite"
            path={path}
            rotate="auto"
          />
        </rect>
      ))}
      {state !== "dead" && data && data.flow > 0 ? (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan pointer-events-none absolute"
            style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`, opacity: fade }}
          >
            <WireTag color={color} flow={data.flow} parts={data.parts} />
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
});
const edgeTypes = { flow: FlowEdge };

const CANVAS_WORDS = {
  "node.a11yDescription.default":
    "Select this part to inspect or tune its settings, or use the Remove button. With a keyboard: Enter selects it, arrow keys move it, Delete removes it.",
  "node.a11yDescription.keyboardDisabled": "Select this part to inspect its settings or remove it.",
  "edge.a11yDescription.default":
    "Select this link to get a Remove button. With a keyboard: Enter selects it, Delete removes it.",
};
const READ_ONLY_WORDS = {
  "node.a11yDescription.default": "Part of the reference solution. Select it to read why it is there.",
  "node.a11yDescription.keyboardDisabled": "Part of the reference solution. Select it to read why it is there.",
  "edge.a11yDescription.default": "Link in the reference solution.",
};

function defaultsFor(kind: ComponentKind): NodeConfig {
  const cfg: NodeConfig = {};
  for (const p of COMPONENT_CATALOG[kind].properties) cfg[p.id] = p.default;
  return cfg;
}

function startPositions(nodes: Board["nodes"]): Map<string, { x: number; y: number }> {
  const columns = new Set(nodes.map((n) => n.x)).size;
  const rows = new Set(nodes.map((n) => n.y)).size;
  const grid = columns > 1 && rows > 1;
  return new Map(
    nodes.map((n, i) => [
      n.id,
      grid ? { x: n.x * 268 + 32, y: n.y * 158 + 24 } : { x: 80, y: i * 148 },
    ]),
  );
}

/** Segmented Plain / AWS toggle using crisp zero-lag Paper/Cobalt tabs. */
function NamesToggle() {
  const names = useNames();
  return (
    <div
      role="group"
      aria-label="Component names"
      data-testid="names-toggle"
      title="Show plain names or real AWS service names. Only the labels change."
      className="flex shrink-0 items-center gap-0.5 rounded-[7px] border border-border bg-muted/70 p-0.5"
    >
      {(["generic", "aws"] as const).map((m) => {
        const active = names.mode === m;
        return (
          <button
            key={m}
            type="button"
            aria-pressed={active}
            data-testid={`names-${m}`}
            onClick={() => names.setMode(m)}
            className={`rounded-[5px] px-2.5 py-1 text-[11.5px] font-semibold transition-colors duration-75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--lab-accent)] ${
              active
                ? "bg-card text-[color:var(--lab-accent)] shadow-xs ring-1 ring-border"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {m === "aws" ? "AWS" : "Plain"}
          </button>
        );
      })}
    </div>
  );
}

/** Live read-only canvas mirror of the learner's design shown beside the reference during Compare. */
function MineCompareCanvas({
  spec,
  board,
  load,
  ghost,
  focusedId,
  onSelectKind,
}: {
  spec: HldLabSpec;
  board: Board;
  load: number;
  ghost?: Record<string, GhostState>;
  focusedId?: string | null;
  onSelectKind?: (kind: ComponentKind, nodeId: string) => void;
}) {
  const names = useNames();
  const { fitView } = useReactFlow();
  const targets = useMemo(() => spec.levels[0]?.targets ?? {}, [spec]);
  const result = useMemo(() => runModel(spec, board, load, targets), [spec, board, load, targets]);
  const cfgMap = useMemo<Record<string, NodeConfig>>(
    () => Object.fromEntries(board.nodes.map((n) => [n.id, (n.props ?? {}) as NodeConfig])),
    [board.nodes],
  );
  const reachable = useMemo(() => {
    const seen = new Set<string>();
    const next = new Map<string, string[]>();
    for (const e of board.edges) next.set(e.from, [...(next.get(e.from) ?? []), e.to]);
    const isDown = (id: string) => Boolean(cfgMap[id]?.down);
    const queue = board.nodes.filter((n) => n.kind === "client" && !isDown(n.id)).map((n) => n.id);
    queue.forEach((id) => seen.add(id));
    while (queue.length) {
      const id = queue.shift()!;
      for (const to of next.get(id) ?? []) {
        if (!isDown(to) && !seen.has(to)) {
          seen.add(to);
          queue.push(to);
        }
      }
    }
    return seen;
  }, [board.edges, board.nodes, cfgMap]);

  const nodes: Node<TierData>[] = useMemo(() => {
    const fallback = startPositions(board.nodes);
    return board.nodes.map((n) => ({
      id: n.id,
      type: "tier",
      position: typeof n.x === "number" && typeof n.y === "number" && (n.x !== 0 || n.y !== 0)
        ? { x: n.x, y: n.y }
        : fallback.get(n.id)!,
      width: NODE_W,
      height: NODE_H,
      selected: focusedId === n.id,
      data: { kind: n.kind },
    }));
  }, [board.nodes, focusedId]);

  const edges: Edge<FlowData>[] = useMemo(
    () =>
      board.edges.map((e) => {
        const live = reachable.has(e.from) && reachable.has(e.to);
        const targetTier = result.tiers.find((t) => t.id === e.to);
        const loadKey = targetTier ? loadState(targetTier.utilisation).key : "ok";
        const state: LinkState = !live ? "dead" : loadKey === "over" || loadKey === "hot" ? loadKey : "live";
        const sourceKind = board.nodes.find((n) => n.id === e.from)?.kind ?? "app-server";
        const color = state === "live" ? colorOf(sourceKind) : state === "hot" ? "var(--lab-hot)" : RED;
        return {
          id: `${e.from}-${e.to}`,
          source: e.from,
          target: e.to,
          sourceHandle: e.via?.[0] ?? "b",
          targetHandle: e.via?.[1] ?? "t",
          type: "flow",
          data: {
            color,
            state,
            flow: result.edgeFlows[`${e.from}>${e.to}`] ?? 0,
            dim: false,
            parts: result.edgeParts[`${e.from}>${e.to}`] ?? [],
          },
          markerEnd: { type: MarkerType.ArrowClosed, color, width: 16, height: 16 },
        };
      }),
    [board.edges, board.nodes, reachable, result],
  );

  useEffect(() => {
    const t = setTimeout(() => fitView({ padding: 0.14, maxZoom: 1.15, minZoom: 0.35 }), 60);
    return () => clearTimeout(t);
  }, [fitView, board.nodes.length, focusedId]);

  const ctx: Ctx = useMemo(
    () => ({
      tiers: new Map(result.tiers.map((t) => [t.id, t])),
      cfg: cfgMap,
      reachable,
      selected: focusedId ?? null,
      drawerId: null,
      hit: EMPTY_SET,
      armed: EMPTY_SET,
      locked: false,
      running: false,
      ghost,
      nameOf: names.nameOf,
      sizeLabel: names.sizeText,
      awsMode: names.mode === "aws",
      readOnly: true,
      openSettings: (id) => {
        const n = board.nodes.find((item) => item.id === id);
        if (n) onSelectKind?.(n.kind, id);
      },
      focus: null,
    }),
    [result.tiers, cfgMap, reachable, focusedId, ghost, names, board.nodes, onSelectKind],
  );

  return (
    <BoardCtx.Provider value={ctx}>
      <div className="relative h-full min-h-[320px] w-full bg-[color:var(--lab-canvas)]">
        <div className="pointer-events-none absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-[6px] border border-border bg-card px-2.5 py-1 text-[11.5px] font-semibold text-foreground shadow-xs">
          <span>Your design</span>
          <span className="lab-mono text-[11px] font-normal text-muted-foreground">
            ({board.nodes.length} parts)
          </span>
        </div>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          nodesDraggable={false}
          nodesConnectable={false}
          onNodeClick={(_, n) => onSelectKind?.(n.data.kind, n.id)}
          minZoom={0.3}
          maxZoom={1.3}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={18} size={1.25} color="var(--lab-grid)" className="!bg-transparent" />
          <Controls showInteractive={false} position="bottom-left" />
        </ReactFlow>
      </div>
    </BoardCtx.Provider>
  );
}

/** Portable design snapshot saved per learner and restored across reloads or full-screen toggles. */
export interface HldBoardSnapshot {
  version: 1;
  board: Board;
  positions?: Record<string, { x: number; y: number }>;
  handles?: Record<string, [string, string]>;
  load?: number;
}

/** Validates an untrusted snapshot object before restoring it onto the board. */
export function parseHldSnapshot(raw: unknown): HldBoardSnapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1 || !obj.board || typeof obj.board !== "object") return null;
  const rawBoard = obj.board as Record<string, unknown>;
  if (!Array.isArray(rawBoard.nodes) || !Array.isArray(rawBoard.edges)) return null;

  const nodes: Board["nodes"] = [];
  const nodeIds = new Set<string>();
  for (const item of rawBoard.nodes) {
    if (!item || typeof item !== "object") return null;
    const n = item as Record<string, unknown>;
    if (typeof n.id !== "string" || !n.id || typeof n.kind !== "string" || !isComponentKind(n.kind)) return null;
    if (nodeIds.has(n.id)) return null;
    nodeIds.add(n.id);
    let props: Record<string, string | number> | undefined;
    if (n.props && typeof n.props === "object" && !Array.isArray(n.props)) {
      const cleanProps: Record<string, string | number> = {};
      for (const [k, v] of Object.entries(n.props as Record<string, unknown>)) {
        if (typeof v === "string" || (typeof v === "number" && Number.isFinite(v))) {
          cleanProps[k] = v;
        }
      }
      if (Object.keys(cleanProps).length > 0) props = cleanProps;
    }
    nodes.push({
      id: n.id,
      kind: n.kind,
      x: typeof n.x === "number" && Number.isFinite(n.x) ? n.x : 0,
      y: typeof n.y === "number" && Number.isFinite(n.y) ? n.y : 0,
      ...(props ? { props } : {}),
    });
  }

  const edges: Board["edges"] = [];
  for (const item of rawBoard.edges) {
    if (!item || typeof item !== "object") return null;
    const e = item as Record<string, unknown>;
    if (typeof e.from !== "string" || typeof e.to !== "string") return null;
    if (!nodeIds.has(e.from) || !nodeIds.has(e.to)) continue;
    edges.push({ from: e.from, to: e.to });
  }

  let positions: Record<string, { x: number; y: number }> | undefined;
  if (obj.positions && typeof obj.positions === "object" && !Array.isArray(obj.positions)) {
    const clean: Record<string, { x: number; y: number }> = {};
    for (const [id, val] of Object.entries(obj.positions as Record<string, unknown>)) {
      if (!nodeIds.has(id) || !val || typeof val !== "object") continue;
      const p = val as Record<string, unknown>;
      if (typeof p.x === "number" && Number.isFinite(p.x) && typeof p.y === "number" && Number.isFinite(p.y)) {
        clean[id] = { x: p.x, y: p.y };
      }
    }
    if (Object.keys(clean).length > 0) positions = clean;
  }

  let handles: Record<string, [string, string]> | undefined;
  if (obj.handles && typeof obj.handles === "object" && !Array.isArray(obj.handles)) {
    const clean: Record<string, [string, string]> = {};
    for (const [id, val] of Object.entries(obj.handles as Record<string, unknown>)) {
      if (Array.isArray(val) && val.length === 2 && typeof val[0] === "string" && typeof val[1] === "string") {
        clean[id] = [val[0], val[1]];
      }
    }
    if (Object.keys(clean).length > 0) handles = clean;
  }

  const load = typeof obj.load === "number" && Number.isFinite(obj.load) && obj.load > 0 ? obj.load : undefined;
  return { version: 1, board: { nodes, edges }, positions, handles, load };
}

interface HldEditorDraft {
  snapshot: HldBoardSnapshot;
  ranKey: string | null;
  armed: string[];
}

/** Outcome of one finished run, for hosts that react to it (e.g. landing page or progress saving). */
export interface RunScore {
  passed: number;
  total: number;
  allPass: boolean;
  snapshot?: HldBoardSnapshot;
  checks?: Array<{ id: string; label: string; pass: boolean; measured: string; target: string }>;
}

type RightTab = "checks" | "inspect" | "compare";

interface EditorProps {
  spec: HldLabSpec;
  initialDraft?: HldEditorDraft | null;
  onReset: () => void;
  inactive?: boolean;
  solutionMode?: boolean;
  compareMode?: boolean;
  mineSnapshot?: { board: Board; load: number } | null;
  onRun?: () => void;
  onRunDone?: (score: RunScore) => void;
  onSnapshot?: (board: Board, load: number) => void;
  /** Reports the full editor draft so full-screen toggles keep every edit. */
  onDraftChange?: (draft: HldEditorDraft) => void;
  canOpenSolution?: boolean;
  onOpenSolution?: () => void;
  onBack?: () => void;
  onCopy?: () => void;
  onCompare?: () => void;
  compare?: CompareResult | null;
  onHideCompare?: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

function Editor({
  spec,
  initialDraft = null,
  onReset,
  inactive = false,
  solutionMode = false,
  compareMode = false,
  mineSnapshot = null,
  onRun,
  onRunDone,
  onSnapshot,
  onDraftChange,
  canOpenSolution = false,
  onOpenSolution,
  onBack,
  onCopy,
  onCompare,
  compare,
  onHideCompare,
  isFullscreen = false,
  onToggleFullscreen,
}: EditorProps) {
  const readOnly = solutionMode || compareMode;
  const [confirm, setConfirm] = useState<"solution" | "copy" | null>(null);
  const start: Board = initialDraft?.snapshot.board ?? spec.startingBoard ?? { nodes: [], edges: [] };
  const targets = useMemo(() => spec.levels[0]?.targets ?? {}, [spec]);
  const { screenToFlowPosition, fitView } = useReactFlow();
  const names = useNames();
  const seq = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  const [initialNodes] = useState<Node<TierData>[]>(() => {
    const at = startPositions(start.nodes);
    const savedPositions = initialDraft?.snapshot.positions;
    return start.nodes.map((n) => ({
      id: n.id,
      type: "tier",
      position: savedPositions?.[n.id] ?? at.get(n.id)!,
      width: NODE_W,
      height: NODE_H,
      data: { kind: n.kind },
    }));
  });
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<TierData>>(initialNodes);
  const [initialEdges] = useState<Edge[]>(() => {
    const savedHandles = initialDraft?.snapshot.handles;
    return start.edges.map((e) => {
      const id = `${e.from}-${e.to}`;
      const via = savedHandles?.[id] ?? e.via;
      return { id, source: e.from, target: e.to, sourceHandle: via?.[0] ?? "b", targetHandle: via?.[1] ?? "t" };
    });
  });
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(initialEdges);
  const [controls, setControls] = useState<BoardControls>(() =>
    initialControls(start, initialDraft?.snapshot.load ?? spec.levels[0]?.load ?? 1000),
  );

  const selected = nodes.find((n) => n.selected)?.id ?? null;
  const selectNode = useCallback(
    (id: string | null) => {
      setNodes((ns) => ns.map((n) => (Boolean(n.selected) === (n.id === id) ? n : { ...n, selected: n.id === id })));
      setEdges((es) => es.map((e) => (e.selected ? { ...e, selected: false } : e)));
    },
    [setNodes, setEdges],
  );

  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<RightTab>(compareMode ? "compare" : solutionMode ? "inspect" : "checks");
  const [paletteCollapsed, setPaletteCollapsed] = useState(false);
  // Desktop shows the right column automatically; phones start collapsed to bottom pill unless user opens or clicks a node.
  const [dockOpen, setDockOpen] = useState<boolean | null>(null);
  const foldedForDock = useRef(false);
  const [componentsOpen, setComponentsOpen] = useState(false);
  const [resultsOpen, setResultsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [compareMobilePane, setCompareMobilePane] = useState<"ref" | "mine">("ref");
  const [focusedMineId, setFocusedMineId] = useState<string | null>(null);
  const load = spec.challenge ? spec.challenge.peakLoad : controls.load;

  useEffect(() => {
    if (compareMode) {
      setRightTab("compare");
      setDockOpen(true);
    } else if (solutionMode) {
      setRightTab(drawerId ? "inspect" : "checks");
    }
  }, [compareMode, solutionMode, drawerId]);

  // Separate topology+config from node x/y coordinates so dragging nodes runs cleanly at 60fps without re-simulating every frame.
  const modelKey = nodes.map((n) => `${n.id}:${n.data.kind}`).join("|");
  const edgeKey = edges.map((e) => `${e.source}>${e.target}`).join("|");
  const simBoard: Board = useMemo(
    () => ({
      nodes: nodes.map((n) => ({
        id: n.id,
        kind: n.data.kind,
        x: Math.round(n.position.x),
        y: Math.round(n.position.y),
        props: controls.perNode[n.id],
      })),
      edges: edges.map((e) => ({
        from: e.source,
        to: e.target,
        via: [e.sourceHandle ?? "b", e.targetHandle ?? "t"],
      })),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [modelKey, edgeKey, controls],
  );
  const latestBoardRef = useRef(simBoard);
  latestBoardRef.current = {
    nodes: nodes.map((n) => ({
      id: n.id,
      kind: n.data.kind,
      x: Math.round(n.position.x),
      y: Math.round(n.position.y),
      props: controls.perNode[n.id],
    })),
    edges: simBoard.edges,
  };
  const board = simBoard;
  const result: ModelResult = useMemo(() => runModel(spec, simBoard, load, targets), [spec, simBoard, load, targets]);
  const report = useMemo(() => runChallenge(spec, simBoard, load), [spec, simBoard, load]);
  const designKey = useMemo(
    () => JSON.stringify([simBoard.nodes.map((n) => [n.id, n.kind, n.props]), simBoard.edges, load]),
    [simBoard, load],
  );

  // ---- run lifecycle ----
  const [runPhase, setRunPhase] = useState<number | null>(null);
  const [ranKey, setRanKey] = useState<string | null>(() => initialDraft?.ranKey ?? null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const [armed, setArmed] = useState<Set<string>>(() => new Set(initialDraft?.armed ?? []));
  const [queuedRun, setQueuedRun] = useState(0);

  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;
  const edgesRef = useRef(edges);
  edgesRef.current = edges;
  const controlsRef = useRef(controls);
  controlsRef.current = controls;

  const buildSnapshot = useCallback((): HldBoardSnapshot => {
    const positions: Record<string, { x: number; y: number }> = {};
    for (const n of nodesRef.current) {
      positions[n.id] = { x: Math.round(n.position.x), y: Math.round(n.position.y) };
    }
    const handles: Record<string, [string, string]> = {};
    for (const e of edgesRef.current) {
      handles[`${e.source}-${e.target}`] = [e.sourceHandle ?? "b", e.targetHandle ?? "t"];
    }
    const snapBoard: Board = {
      nodes: nodesRef.current.map((n) => ({
        id: n.id,
        kind: n.data.kind,
        x: 0,
        y: 0,
        props: controlsRef.current.perNode[n.id],
      })),
      edges: edgesRef.current.map((e) => ({ from: e.source, to: e.target })),
    };
    return { version: 1, board: snapBoard, positions, handles, load };
  }, [load]);

  const runState: RunState =
    runPhase !== null ? "running" : ranKey === null ? "idle" : ranKey === designKey ? "done" : "stale";
  const previousRunState = useRef<RunState>(runState);

  useEffect(() => {
    if (runState === "done" && previousRunState.current !== "done") {
      setRightTab("checks");
      showDock(true);
      setResultsOpen(true);
      onRunDone?.({
        passed: report.passed,
        total: report.total,
        allPass: report.allPass,
        snapshot: buildSnapshot(),
        checks: report.checks.map((c) => ({
          id: c.id,
          label: c.label,
          pass: c.pass,
          measured: c.measured,
          target: c.target,
        })),
      });
    }
    previousRunState.current = runState;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runState]);

  useEffect(() => {
    if (!resultsOpen) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        setResultsOpen(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [resultsOpen]);

  useEffect(() => {
    if (!readOnly) onSnapshot?.(latestBoardRef.current, load);
    // Sync snapshot cleanly on topology/props/load changes without firing every drag animation frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelKey, edgeKey, controls, load, onSnapshot, readOnly]);

  useEffect(() => {
    if (readOnly || !onDraftChange) return;
    onDraftChange({ snapshot: buildSnapshot(), ranKey, armed: [...armed] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelKey, edgeKey, controls, load, ranKey, armed, buildSnapshot, onDraftChange, readOnly]);

  const previousFullscreen = useRef(isFullscreen);
  useEffect(() => {
    if (!isFullscreen) {
      setComponentsOpen(false);
    }
    if (isFullscreen !== previousFullscreen.current) {
      // Keep the desktop inspector column visible by default in fullscreen so tests/settings are never buried.
      setDockOpen(isFullscreen && boardWidth() >= MEDIUM ? true : null);
      if (foldedForDock.current) {
        foldedForDock.current = false;
        setPaletteCollapsed(false);
      }
    }
    previousFullscreen.current = isFullscreen;
  }, [isFullscreen]);

  function startRun() {
    if (armed.size > 0) {
      const ids = [...armed];
      setControls((c) => ({
        ...c,
        perNode: {
          ...c.perNode,
          ...Object.fromEntries(ids.map((id) => [id, { ...c.perNode[id], down: 1 }])),
        },
      }));
      setArmed(new Set());
      setQueuedRun((n) => n + 1);
      return;
    }
    playRun();
  }
  useEffect(() => {
    if (queuedRun > 0) playRun();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queuedRun]);

  function playRun() {
    onRun?.();
    clearTimers();
    setResultsOpen(false);
    setDrawerId(null);
    setComponentsOpen(false);
    setPreviewId(null);
    setRightTab("checks");
    showDock(true);
    const key = designKey;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setRanKey(key);
      return;
    }
    const total = report.phases.length;
    const step = (i: number) => {
      setRunPhase(i);
      timers.current.push(
        setTimeout(() => {
          if (i + 1 < total) step(i + 1);
          else {
            setRunPhase(null);
            setRanKey(key);
          }
        }, PHASE_MS),
      );
    };
    step(0);
  }

  function skipRun() {
    clearTimers();
    setRunPhase(null);
    setRanKey(designKey);
  }

  const view =
    runPhase !== null
      ? report.phases[runPhase]
      : previewId
        ? report.phases.find((p) => p.id === previewId) ?? null
        : null;
  const shownBoard = view ? view.board : board;
  const shownResult = view ? view.result : result;
  const shownCfg = useMemo<Record<string, NodeConfig>>(
    () => (view ? Object.fromEntries(view.board.nodes.map((n) => [n.id, (n.props ?? {}) as NodeConfig])) : controls.perNode),
    [view, controls.perNode],
  );
  const hit = useMemo(() => new Set(view?.hit ?? []), [view]);

  const reachable = useMemo(() => {
    const seen = new Set<string>();
    const next = new Map<string, string[]>();
    for (const e of shownBoard.edges) next.set(e.from, [...(next.get(e.from) ?? []), e.to]);
    const isDown = (id: string) => Boolean(shownCfg[id]?.down);
    const queue = shownBoard.nodes.filter((n) => n.kind === "client" && !isDown(n.id)).map((n) => n.id);
    queue.forEach((id) => seen.add(id));
    while (queue.length) {
      const id = queue.shift()!;
      for (const to of next.get(id) ?? []) {
        if (!isDown(to) && !seen.has(to)) {
          seen.add(to);
          queue.push(to);
        }
      }
    }
    return seen;
  }, [shownBoard, shownCfg]);

  const [hover, setHover] = useState<{ node?: string; edge?: string } | null>(null);
  const focus = useMemo(() => {
    if (!hover) return null;
    const ids = new Set<string>();
    for (const e of edges) {
      if (hover.edge === e.id || hover.node === e.source || hover.node === e.target) {
        ids.add(e.source);
        ids.add(e.target);
      }
    }
    if (hover.node) ids.add(hover.node);
    return ids;
  }, [hover, edges]);

  const openSettings = useCallback(
    (id: string) => {
      selectNode(id);
      setDrawerId(id);
      setRightTab("inspect");
      showDock(true);
      const kind = nodes.find((n) => n.id === id)?.data.kind;
      if (kind && compare?.parts) {
        const pair = compare.parts.find((p) => p.kind === kind);
        setFocusedMineId(pair?.mineNodeId ?? null);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nodes, compare, selectNode],
  );

  function closeDrawer() {
    const id = drawerId;
    setDrawerId(null);
    setRightTab(compareMode ? "compare" : "checks");
    if (id) {
      requestAnimationFrame(() =>
        rootRef.current?.querySelector<HTMLButtonElement>(`[data-settings-for="${CSS.escape(id)}"]`)?.focus(),
      );
    }
  }

  const ctx: Ctx = useMemo(
    () => ({
      tiers: new Map(shownResult.tiers.map((t) => [t.id, t])),
      cfg: shownCfg,
      reachable,
      selected,
      drawerId,
      hit,
      armed: view ? EMPTY_SET : armed,
      locked: runPhase !== null,
      running: runPhase !== null,
      ghost: readOnly ? compare?.nodes : undefined,
      readOnly,
      openSettings,
      focus,
      nameOf: names.nameOf,
      sizeLabel: names.sizeText,
      awsMode: names.mode === "aws",
    }),
    [shownResult, shownCfg, reachable, selected, drawerId, hit, armed, view, runPhase, focus, readOnly, compare, names, openSettings],
  );

  const shownEdges: Edge<FlowData>[] = edges.map((e) => {
    const live = reachable.has(e.source) && reachable.has(e.target);
    const target = shownResult.tiers.find((t) => t.id === e.target);
    const loadKey = target ? loadState(target.utilisation).key : "ok";
    const state: LinkState = !live ? "dead" : loadKey === "over" || loadKey === "hot" ? loadKey : "live";
    const sourceKind = nodes.find((n) => n.id === e.source)?.data.kind ?? "app-server";
    const color = state === "live" ? colorOf(sourceKind) : state === "hot" ? "var(--lab-hot)" : RED;
    const related = !hover || hover.edge === e.id || hover.node === e.source || hover.node === e.target;
    return {
      ...e,
      type: "flow",
      data: {
        color,
        state,
        flow: shownResult.edgeFlows[`${e.source}>${e.target}`] ?? 0,
        dim: !related,
        parts: shownResult.edgeParts[`${e.source}>${e.target}`] ?? [],
      },
      markerEnd: { type: MarkerType.ArrowClosed, color, width: 16, height: 16 },
    };
  });

  const familiesOnBoard = [...new Set(nodes.map((n) => familyOf(n.data.kind)))];
  const palette = useMemo(() => paletteFor(spec.allowedComponents), [spec]);
  const running = runPhase !== null;
  const locked = running || readOnly;

  function addNode(kind: ComponentKind, position?: { x: number; y: number }) {
    if (locked) return;
    seq.current += 1;
    const n = seq.current;
    const id = `${kind}-added-${n}`;
    const at = position ?? { x: 320 + Math.floor((n - 1) / 4) * 220, y: 24 + ((n - 1) % 4) * 140 };
    const cfg = defaultsFor(kind);
    setNodes((ns) => [...ns, { id, type: "tier", position: at, width: NODE_W, height: NODE_H, selected: true, data: { kind } }]);
    setEdges((es) => es.map((e) => (e.selected ? { ...e, selected: false } : e)));
    setControls((c) => ({ ...c, perNode: { ...c.perNode, [id]: cfg } }));
    setDrawerId(id);
    setRightTab("inspect");
    showDock(true);
  }

  function forgetNodes(ids: string[]) {
    if (drawerId && ids.includes(drawerId)) {
      setDrawerId(null);
      setRightTab("checks");
    }
    setArmed((a) => (ids.some((id) => a.has(id)) ? new Set([...a].filter((id) => !ids.includes(id))) : a));
  }

  function remove(nodeIds: string[], edgeIds: string[], label: string) {
    setNodes((ns) => ns.filter((n) => !nodeIds.includes(n.id)));
    setEdges((es) =>
      es.filter((e) => !edgeIds.includes(e.id) && !nodeIds.includes(e.source) && !nodeIds.includes(e.target)),
    );
    forgetNodes(nodeIds);
    setRemoved(`${label} removed.`);
    canvasRef.current?.focus({ preventScroll: true });
  }

  const setProp = (id: string, key: string, value: number | string) =>
    setControls((c) => ({ ...c, perNode: { ...c.perNode, [id]: { ...c.perNode[id], [key]: value } } }));

  const toggleDown = (id: string) => {
    if (controls.perNode[id]?.down) {
      setProp(id, "down", 0);
      return;
    }
    setArmed((a) => {
      const next = new Set(a);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const kind = event.dataTransfer.getData(DRAG_TYPE);
    if (!kind || !isComponentKind(kind)) return;
    const p = screenToFlowPosition({ x: event.clientX, y: event.clientY });
    addNode(kind, { x: p.x - NODE_W / 2, y: p.y - NODE_H / 2 });
  };

  const kindOf = (id?: string | null): ComponentKind | undefined => nodes.find((n) => n.id === id)?.data.kind;
  const orient = (a?: string | null, b?: string | null) => {
    const ka = kindOf(a);
    const kb = kindOf(b);
    if (!a || !b || !ka || !kb || a === b) return null;
    if (canConnect(ka, kb)) return { source: a, target: b };
    if (canConnect(kb, ka)) return { source: b, target: a };
    return null;
  };
  const alreadyLinked = (s: string, t: string) =>
    edges.some((e) => (e.source === s && e.target === t) || (e.source === t && e.target === s));
  const reaches = (from: string, to: string) => {
    const seen = new Set([from]);
    const queue = [from];
    while (queue.length > 0) {
      const id = queue.shift()!;
      if (id === to) return true;
      for (const e of edges) {
        if (e.source === id && !seen.has(e.target)) {
          seen.add(e.target);
          queue.push(e.target);
        }
      }
    }
    return false;
  };
  const isValidConnection = (c: Connection | Edge) => {
    const o = orient(c.source, c.target);
    return o != null && !alreadyLinked(o.source, o.target) && !reaches(o.target, o.source);
  };

  const pickedNodes = nodes.filter(
    (n) => n.selected && (n.data.kind !== "client" || spec.allowedComponents.includes("client")),
  );
  const pickedEdges = edges.filter((e) => e.selected);
  const pickedCount = pickedNodes.length + pickedEdges.length;
  const partName = (id: string) => {
    const kind = kindOf(id);
    return kind ? names.nameOf(kind) : id;
  };
  const pickedLabel =
    pickedCount > 1
      ? `${pickedCount} selected items`
      : pickedNodes[0]
        ? partName(pickedNodes[0].id)
        : pickedEdges[0]
          ? `Link: ${partName(pickedEdges[0].source)} to ${partName(pickedEdges[0].target)}`
          : "";

  const [removed, setRemoved] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flash = (message: string) => {
    setNotice(message);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), 3500);
  };
  const connect = (c: Connection) => {
    const o = orient(c.source, c.target);
    if (!o || alreadyLinked(o.source, o.target)) return;
    const flipped = o.source !== c.source;
    const sourceHandle = (flipped ? c.targetHandle : c.sourceHandle) ?? "b";
    const targetHandle = (flipped ? c.sourceHandle : c.targetHandle) ?? "t";
    setEdges((es) => [...es, { id: `${o.source}-${o.target}`, source: o.source, target: o.target, sourceHandle, targetHandle }]);
  };
  const explainFailedLink = (from?: string | null, to?: string | null) => {
    const ka = kindOf(from);
    const kb = kindOf(to);
    if (!ka || !kb || from === to) return;
    const a = COMPONENT_CATALOG[ka].label;
    const b = COMPONENT_CATALOG[kb].label;
    const o = orient(from, to);
    flash(
      !o
        ? `${a} and ${b} can't be linked: requests never flow between them.`
        : alreadyLinked(o.source, o.target)
          ? `${a} and ${b} are already linked.`
          : `That link would make a loop.`,
    );
  };

  useEffect(() => {
    const el = canvasRef.current;
    const fit = () => {
      const narrow = (rootRef.current?.clientWidth ?? 1000) < 520;
      fitView({ padding: isFullscreen ? 0.14 : 0.12, maxZoom: 1.25, minZoom: narrow ? 0.55 : 0.4 });
    };
    const t = setTimeout(fit, isFullscreen ? 120 : 60);
    if (!el || typeof ResizeObserver === "undefined") return () => clearTimeout(t);
    let lastW = 0;
    let lastH = 0;
    let raf: ReturnType<typeof setTimeout> | null = null;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (!r || r.width < 10 || r.height < 10) return;
      if (Math.abs(r.width - lastW) < 4 && Math.abs(r.height - lastH) < 4) return;
      lastW = r.width;
      lastH = r.height;
      if (raf) clearTimeout(raf);
      raf = setTimeout(fit, 50);
    });
    ro.observe(el);
    return () => {
      clearTimeout(t);
      if (raf) clearTimeout(raf);
      ro.disconnect();
    };
  }, [fitView, isFullscreen, compareMode, compareMobilePane]);

  const boardWidth = () => rootRef.current?.clientWidth ?? 0;
  const MEDIUM = 896;
  const WIDE = 1152;
  const dockIsColumn = () => boardWidth() >= WIDE || (boardWidth() >= MEDIUM && (isFullscreen || paletteCollapsed));
  const dockShown = () => dockOpen ?? boardWidth() >= WIDE;

  function showDock(open: boolean) {
    if (!isFullscreen && boardWidth() >= MEDIUM && boardWidth() < WIDE) {
      if (open && !paletteCollapsed) {
        foldedForDock.current = true;
        setPaletteCollapsed(true);
      } else if (!open && foldedForDock.current) {
        foldedForDock.current = false;
        setPaletteCollapsed(false);
      }
    }
    setDockOpen(open);
  }

  const sidePanels = `${dockOpen}:${paletteCollapsed}`;
  const previousSidePanels = useRef(sidePanels);
  useEffect(() => {
    if (previousSidePanels.current === sidePanels) return;
    previousSidePanels.current = sidePanels;
    const t = setTimeout(
      () => fitView({ padding: isFullscreen ? 0.14 : 0.12, maxZoom: 1.25, minZoom: boardWidth() < 520 ? 0.55 : 0.4 }),
      80,
    );
    return () => clearTimeout(t);
  }, [sidePanels, isFullscreen, fitView]);

  const onRootKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      if (resultsOpen) {
        e.stopPropagation();
        setResultsOpen(false);
      } else if (componentsOpen) {
        e.stopPropagation();
        setComponentsOpen(false);
      } else if (drawerId) {
        e.stopPropagation();
        closeDrawer();
      } else if (dockOpen && !dockIsColumn()) {
        e.stopPropagation();
        showDock(false);
      } else if (isFullscreen && onToggleFullscreen) {
        e.stopPropagation();
        onToggleFullscreen();
      }
    }
  };

  const hasCache = nodes.some((n) => roleOf(n.data.kind) === "cache");
  const drawerNode = drawerId ? nodes.find((n) => n.id === drawerId) : null;
  const ran = runState === "done";
  const challengeLabel = compareMode
    ? "Compare"
    : solutionMode
      ? "Reference"
      : spec.challenge
        ? "Visual challenge"
        : "Sandbox";
  const solution = spec.solution;
  const checkLabels = useMemo(() => Object.fromEntries(report.checks.map((c) => [c.id, c.label])), [report]);
  const diffsByKind = useMemo(
    () =>
      compare?.parts
        ? Object.fromEntries(compare.parts.map((p) => [p.kind, p]))
        : undefined,
    [compare],
  );
  const selectedDiff = drawerNode ? diffsByKind?.[drawerNode.data.kind] : undefined;

  const dockCollapsed = dockOpen === false;
  const dockColumnFrom = dockOpen === true && paletteCollapsed ? "4xl" : isFullscreen ? "4xl" : "6xl";

  // Keep exact @6xl column sizing aligned with frontend loading.tsx skeleton.
  const gridColumns = paletteCollapsed
    ? dockCollapsed
      ? "@2xl:grid-cols-[48px_minmax(0,1fr)] @6xl:grid-cols-[48px_minmax(420px,1fr)_48px]"
      : dockOpen === true
        ? "@2xl:grid-cols-[48px_minmax(0,1fr)] @4xl:grid-cols-[48px_minmax(0,1fr)_370px] @6xl:grid-cols-[48px_minmax(420px,1fr)_370px]"
        : "@2xl:grid-cols-[48px_minmax(0,1fr)] @6xl:grid-cols-[48px_minmax(420px,1fr)_370px]"
    : dockCollapsed
      ? "@2xl:grid-cols-[224px_minmax(0,1fr)] @6xl:grid-cols-[224px_minmax(420px,1fr)_48px]"
      : "@2xl:grid-cols-[224px_minmax(0,1fr)] @6xl:grid-cols-[224px_minmax(420px,1fr)_370px]";

  const workspaceModeValue = compareMode ? "compare" : solutionMode ? "solution" : "mine";

  const focusDiffPart = (diff: ComparePartDiff) => {
    setFocusedMineId(diff.mineNodeId ?? null);
    if (diff.refNodeId) {
      selectNode(diff.refNodeId);
      setDrawerId(diff.refNodeId);
      setRightTab("inspect");
      showDock(true);
    } else if (diff.mineNodeId) {
      setCompareMobilePane("mine");
    }
  };

  return (
    <BoardCtx.Provider value={ctx}>
      <style>{BOARD_CSS}</style>
      <div
        ref={rootRef}
        onKeyDown={onRootKeyDown}
        className={`lab-board not-prose @container relative flex flex-col overflow-hidden border border-border bg-card text-foreground ${
          isFullscreen ? "h-full rounded-none border-0" : "my-6 rounded-[10px]"
        }`}
      >
        {/* Single unified top toolbar (clean Paper chrome — zero stacked Esc header bars) */}
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-[color:var(--lab-chrome)] px-3.5 py-2.5 sm:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={`shrink-0 rounded-[5px] border px-2 py-0.5 text-[11px] font-semibold ${
                compareMode
                  ? "border-[color:var(--lab-accent)]/40 bg-[color:var(--lab-accent-soft)] text-[color:var(--lab-accent)]"
                  : solutionMode
                    ? "border-[color:var(--lab-warm)]/40 bg-[color:var(--lab-warm-fill)] text-[color:var(--lab-warm-ink)]"
                    : "border-border bg-muted/70 text-muted-foreground"
              }`}
              data-testid={readOnly ? "solution-badge" : undefined}
            >
              {challengeLabel}
            </span>
            <h3 className="m-0 truncate text-[14px] font-semibold tracking-tight text-foreground sm:text-[15px]">
              {spec.title}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isFullscreen && !readOnly ? (
              <button
                type="button"
                onClick={() => setComponentsOpen((open) => !open)}
                aria-expanded={componentsOpen}
                className={`${HEAD_BTN} ${
                  componentsOpen
                    ? "border-[color:var(--lab-accent)] bg-[color:var(--lab-accent-soft)] text-[color:var(--lab-accent)]"
                    : ""
                }`}
              >
                <UiIcon name="components" size={14} />
                <span>Components</span>
              </button>
            ) : null}

            <NamesToggle />

            {solution ? (
              <div className="flex items-center gap-0.5 rounded-[7px] border border-border bg-muted/70 p-0.5">
                <button
                  type="button"
                  onClick={() => (readOnly ? onBack?.() : undefined)}
                  className={`rounded-[5px] px-2.5 py-1 text-[11.5px] font-semibold transition-colors duration-75 ${
                    workspaceModeValue === "mine"
                      ? "bg-card text-[color:var(--lab-accent)] shadow-xs ring-1 ring-border"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Mine
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (compareMode) {
                      onHideCompare?.();
                    } else if (!solutionMode) {
                      if (canOpenSolution) onOpenSolution?.();
                      else setConfirm("solution");
                    }
                  }}
                  disabled={running}
                  data-testid="solution-button"
                  title={canOpenSolution ? "View reference solution" : "Run once first, or inspect the solution"}
                  className={`rounded-[5px] px-2.5 py-1 text-[11.5px] font-semibold transition-colors duration-75 disabled:opacity-45 ${
                    workspaceModeValue === "solution"
                      ? "bg-card text-[color:var(--lab-accent)] shadow-xs ring-1 ring-border"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Solution
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (readOnly) onCompare?.();
                    else {
                      onOpenSolution?.();
                      onCompare?.();
                    }
                  }}
                  disabled={running}
                  data-testid="compare-button"
                  className={`inline-flex items-center gap-1 rounded-[5px] px-2.5 py-1 text-[11.5px] font-semibold transition-colors duration-75 disabled:opacity-45 ${
                    workspaceModeValue === "compare"
                      ? "bg-card text-[color:var(--lab-accent)] shadow-xs ring-1 ring-border"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <UiIcon name="compare" size={12} />
                  <span>Compare</span>
                </button>
              </div>
            ) : null}

            {ran ? (
              <button
                type="button"
                onClick={() => setResultsOpen(true)}
                data-testid="score-chip"
                title="Open full checklist report"
                className={`lab-mono inline-flex h-8 items-center gap-1.5 rounded-[6px] border px-2.5 text-[11.5px] font-bold transition-colors ${
                  report.allPass
                    ? "border-[color:var(--lab-ok)]/40 bg-[color:var(--lab-ok-fill)] text-[color:var(--lab-ok-ink)]"
                    : "border-[color:var(--lab-down)]/40 bg-[color:var(--lab-down-fill)] text-[color:var(--lab-down-ink)]"
                }`}
              >
                <UiIcon name={report.allPass ? "checkCircle" : "failCircle"} size={13} />
                <span>{report.allPass ? `${report.total}/${report.total} pass` : `${report.passed}/${report.total}`}</span>
              </button>
            ) : null}

            {readOnly ? (
              <button
                type="button"
                onClick={() => setConfirm("copy")}
                disabled={running}
                className={HEAD_BTN}
                data-testid="copy-button"
              >
                <UiIcon name="copy" size={13} />
                <span className="hidden sm:inline">Copy to mine</span>
              </button>
            ) : (
              <button type="button" onClick={onReset} disabled={running} className={HEAD_BTN} title="Reset board">
                <UiIcon name="reset" size={13} />
                <span className="hidden sm:inline">Reset</span>
              </button>
            )}

            {running ? (
              <button type="button" onClick={skipRun} className={HEAD_BTN}>
                Skip to results
              </button>
            ) : null}

            {onToggleFullscreen ? (
              <button
                type="button"
                onClick={onToggleFullscreen}
                className={HEAD_BTN}
                title={isFullscreen ? "Exit full screen (Esc)" : "Expand workspace"}
                data-testid={inactive ? undefined : isFullscreen ? "exit-fullscreen" : "fullscreen-button"}
              >
                <UiIcon name={isFullscreen ? "collapse" : "expand"} size={14} />
                <span className="hidden sm:inline">{isFullscreen ? "Exit full screen" : "Full screen"}</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={startRun}
              disabled={running}
              data-testid={inactive ? undefined : "run-button"}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[6px] bg-[color:var(--lab-accent)] px-3.5 text-[12px] font-semibold text-[color:var(--lab-on-accent)] transition-opacity hover:opacity-95 disabled:opacity-55 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--lab-accent)]"
            >
              <UiIcon name="play" size={12} />
              <span>{running ? "Testing..." : runState === "idle" ? "Run tests" : "Run again"}</span>
              {armed.size > 0 && !running ? (
                <span
                  className="rounded-full bg-[color:var(--lab-down)] px-1.5 py-px text-[10px] font-bold text-white"
                  data-testid="armed-count"
                  title={`${armed.size} armed to break on this run`}
                >
                  {armed.size} armed
                </span>
              ) : null}
            </button>
          </div>
        </header>

        {confirm === "solution" ? (
          <ConfirmBar
            message="Try running your own design first, or open the reference solution now?"
            no="Keep designing"
            yes="View solution"
            onNo={() => setConfirm(null)}
            onYes={() => {
              setConfirm(null);
              onOpenSolution?.();
            }}
          />
        ) : null}
        {confirm === "copy" ? (
          <ConfirmBar
            message="Replace your design with the reference architecture? Your board edits will be replaced."
            no="Keep mine"
            yes="Replace my design"
            onNo={() => setConfirm(null)}
            onYes={() => {
              setConfirm(null);
              onCopy?.();
            }}
          />
        ) : null}

        {/* Main responsive grid */}
        <div
          className={`relative grid grid-cols-1 overflow-hidden ${
            isFullscreen
              ? dockOpen === false
                ? ""
                : "@4xl:grid-cols-[minmax(0,1fr)_370px]"
              : compareMode
                ? "@4xl:grid-cols-[minmax(0,1fr)_370px]"
                : gridColumns
          } ${isFullscreen ? "min-h-0 flex-1 h-full grid-rows-[minmax(0,1fr)]" : "@6xl:h-[680px] @6xl:grid-rows-[minmax(0,1fr)]"}`}
        >
          {/* Components Drawer inside Fullscreen */}
          {isFullscreen && componentsOpen && !readOnly ? (
            <aside
              className="custom-scrollbar absolute left-3 top-3 z-40 max-h-[calc(100%-24px)] w-[min(320px,calc(100%-24px))] overflow-y-auto rounded-[10px] border border-border bg-card shadow-lg"
              role="dialog"
              aria-label="Components"
            >
              <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-3">
                <div>
                  <div className="text-[13px] font-semibold text-foreground">Add components</div>
                  <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                    <span className="lab-mouse-only">Drag onto the canvas or click to add.</span>
                    <span className="lab-touch-only">Tap any part to place it on the board.</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setComponentsOpen(false)}
                  className="lab-touch-target flex size-8 shrink-0 items-center justify-center rounded-[6px] border border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Close components"
                >
                  <UiIcon name="close" size={14} />
                </button>
              </div>
              <div className="space-y-4 p-3">
                {palette.map((group) => (
                  <section key={group.group}>
                    <h4 className="mb-1.5 px-1 text-[11.5px] font-semibold text-muted-foreground">{group.group}</h4>
                    <div className="grid grid-cols-2 gap-1.5">
                      {group.kinds.map((kind) => (
                        <button
                          key={kind}
                          type="button"
                          draggable={!locked}
                          disabled={locked}
                          onDragStart={(event) => {
                            event.dataTransfer.setData(DRAG_TYPE, kind);
                            event.dataTransfer.effectAllowed = "move";
                          }}
                          onClick={() => {
                            addNode(kind);
                            setComponentsOpen(false);
                          }}
                          className="flex min-h-12 items-center gap-2 rounded-[7px] border border-border bg-card px-2.5 py-2 text-left transition-colors hover:border-[color:var(--lab-accent)] hover:bg-[color:var(--lab-accent-soft)]/35 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <span
                            aria-hidden
                            className="grid size-7 shrink-0 place-items-center rounded-[5px]"
                            style={{ backgroundColor: tint(colorOf(kind), 12), color: colorOf(kind) }}
                          >
                            <KindGlyph kind={kind} size={16} />
                          </span>
                          <span className="text-[11.5px] font-semibold leading-tight text-foreground">
                            {names.nameOf(kind)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            </aside>
          ) : null}

          {/* Inline Left Palette */}
          {!isFullscreen && !compareMode ? (
            paletteCollapsed ? (
              <div
                className="flex min-h-[48px] items-center justify-center border-b border-border bg-muted/35 @2xl:min-h-0 @2xl:border-b-0 @2xl:border-r @6xl:h-full"
                role="group"
                aria-label="Collapsed components sidebar"
              >
                <button
                  type="button"
                  onClick={() => setPaletteCollapsed(false)}
                  className="flex h-full w-full items-center justify-center gap-2 px-2 py-2 text-muted-foreground hover:bg-muted hover:text-foreground @2xl:flex-col"
                  title="Expand components"
                  aria-label="Expand components"
                >
                  <UiIcon name="caretRight" size={14} />
                  <span className="text-[11px] font-semibold @2xl:[writing-mode:vertical-rl]">Components</span>
                </button>
              </div>
            ) : readOnly && solution ? (
              <div className="relative min-h-0 min-w-0 overflow-hidden @6xl:h-full">
                <button
                  type="button"
                  onClick={() => setPaletteCollapsed(true)}
                  className="absolute right-2 top-2 z-10 flex size-7 items-center justify-center rounded-[6px] border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                  title="Collapse parts sidebar"
                  aria-label="Collapse parts sidebar"
                >
                  <UiIcon name="caretLeft" size={14} />
                </button>
                <PartList
                  solution={solution}
                  nodes={nodes.map((n) => ({ id: n.id, kind: n.data.kind }))}
                  openId={drawerId}
                  diffsByKind={diffsByKind}
                  onOpen={openSettings}
                />
              </div>
            ) : (
              <div
                className="flex flex-col overflow-hidden border-b border-border bg-card/60 p-3 @2xl:border-b-0 @2xl:border-r @6xl:h-full"
                role="group"
                aria-label="Components"
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <div className="text-[12px] font-semibold text-foreground">Components</div>
                  <button
                    type="button"
                    onClick={() => setPaletteCollapsed(true)}
                    className="flex size-7 items-center justify-center rounded-[6px] border border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                    title="Collapse components"
                    aria-label="Collapse components"
                  >
                    <UiIcon name="caretLeft" size={14} />
                  </button>
                </div>
                <div className="mb-2 text-[11px] text-muted-foreground">
                  <span className="lab-mouse-only">Drag onto board or click to add.</span>
                  <span className="lab-touch-only">Tap a component to add it.</span>
                </div>
                <div
                  className={`diagram-scroll-container custom-scrollbar flex gap-2.5 overflow-x-auto pb-1.5 @2xl:block @2xl:overflow-x-hidden @2xl:overflow-y-auto @2xl:pb-1 @2xl:pr-1 @6xl:min-h-0 @6xl:flex-1 @6xl:max-h-none ${
                    isFullscreen ? "@2xl:max-h-[58vh]" : "@2xl:max-h-[540px]"
                  }`}
                >
                  {palette.map((grp) => (
                    <div key={grp.group} className="flex shrink-0 items-start gap-1.5 @2xl:mb-3 @2xl:block">
                      <div className="hidden text-[11px] font-semibold text-muted-foreground @2xl:mb-1.5 @2xl:block">
                        {grp.group}
                      </div>
                      {grp.kinds.map((k) => {
                        const price = SIZE_CATALOG.find(
                          (s) => s.id === COMPONENT_CATALOG[k].properties.find((p) => p.type === "size")?.default,
                        );
                        return (
                          <button
                            key={k}
                            type="button"
                            draggable={!locked}
                            disabled={locked}
                            aria-label={`Add ${names.nameOf(k)}`}
                            onDragStart={(e) => {
                              e.dataTransfer.setData(DRAG_TYPE, k);
                              e.dataTransfer.effectAllowed = "move";
                            }}
                            onClick={() => addNode(k)}
                            className="flex shrink-0 cursor-grab items-center gap-2 rounded-[7px] border border-border bg-card px-2.5 py-2 text-left transition-colors hover:border-[color:var(--lab-accent)] hover:bg-[color:var(--lab-accent-soft)]/35 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--lab-accent)] @2xl:mb-1.5 @2xl:w-full"
                          >
                            <span
                              aria-hidden
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px]"
                              style={{ backgroundColor: tint(colorOf(k), 12), color: colorOf(k) }}
                            >
                              <KindGlyph kind={k} size={15} />
                            </span>
                            <span className="flex-1 whitespace-nowrap text-[12px] font-medium leading-tight @2xl:whitespace-normal">
                              {names.nameOf(k)}
                            </span>
                            {price ? (
                              <span className="lab-mono hidden shrink-0 text-[10.5px] text-muted-foreground @2xl:inline">
                                ${price.pricePerHour}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            )
          ) : null}

          {/* Canvas stage (Side-by-Side split in Compare mode on desktop, switcher on narrow screens) */}
          <div className={`flex min-w-0 flex-col overflow-hidden ${isFullscreen ? "h-full min-h-0" : "@6xl:h-full @6xl:min-h-0"}`}>
            {compareMode ? (
              <div className="flex items-center justify-between border-b border-border bg-muted/40 px-3 py-1.5 @4xl:hidden">
                <div className="flex gap-0.5 rounded-[7px] border border-border bg-muted/70 p-0.5">
                  <button
                    type="button"
                    onClick={() => setCompareMobilePane("ref")}
                    className={`rounded-[5px] px-2.5 py-1 text-[11.5px] font-semibold transition-colors duration-75 ${
                      compareMobilePane === "ref"
                        ? "bg-card text-[color:var(--lab-accent)] shadow-xs ring-1 ring-border"
                        : "text-muted-foreground"
                    }`}
                  >
                    Reference board
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompareMobilePane("mine")}
                    className={`rounded-[5px] px-2.5 py-1 text-[11.5px] font-semibold transition-colors duration-75 ${
                      compareMobilePane === "mine"
                        ? "bg-card text-[color:var(--lab-accent)] shadow-xs ring-1 ring-border"
                        : "text-muted-foreground"
                    }`}
                  >
                    Your board
                  </button>
                </div>
              </div>
            ) : null}

            <div
              className={`grid grid-rows-[minmax(0,1fr)] overflow-hidden ${
                compareMode ? "grid-cols-1 @4xl:grid-cols-2 @4xl:divide-x @4xl:divide-border" : "grid-cols-1"
              } ${isFullscreen ? "h-full min-h-0 flex-1" : "h-[460px] @2xl:h-[540px] @6xl:h-auto @6xl:min-h-0 @6xl:flex-1"}`}
            >
              {/* Learner's Split Pane in Compare mode */}
              {compareMode && mineSnapshot ? (
                <div
                  className={`min-h-0 overflow-hidden ${
                    compareMobilePane === "mine" ? "block h-full" : "hidden @4xl:block"
                  }`}
                >
                  <ReactFlowProvider>
                    <MineCompareCanvas
                      spec={spec}
                      board={mineSnapshot.board}
                      load={mineSnapshot.load}
                      ghost={compare?.mineNodes}
                      focusedId={focusedMineId}
                      onSelectKind={(kind, id) => {
                        setFocusedMineId(id);
                        const refMatch = nodes.find((n) => n.data.kind === kind);
                        if (refMatch) openSettings(refMatch.id);
                      }}
                    />
                  </ReactFlowProvider>
                </div>
              ) : null}

              {/* Primary / Reference React Flow Canvas */}
              <div
                ref={canvasRef}
                tabIndex={-1}
                role="group"
                aria-label="Board"
                className={`relative min-h-0 overflow-hidden bg-[color:var(--lab-canvas)] outline-none ${
                  compareMode && compareMobilePane === "mine" ? "hidden @4xl:block" : "h-full"
                }`}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                }}
                onDrop={onDrop}
              >
                {compareMode ? (
                  <div className="pointer-events-none absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-[6px] border border-[color:var(--lab-accent)]/40 bg-card px-2.5 py-1 text-[11.5px] font-semibold text-[color:var(--lab-accent)] shadow-xs">
                    <span>Reference solution</span>
                    <span className="lab-mono text-[11px] font-normal text-muted-foreground">({nodes.length} parts)</span>
                  </div>
                ) : null}

                <ReactFlow
                  nodes={nodes}
                  edges={shownEdges}
                  nodeTypes={nodeTypes}
                  onNodesChange={onNodesChange}
                  onEdgesChange={onEdgesChange}
                  onConnect={connect}
                  onConnectEnd={(_: MouseEvent | TouchEvent, state: FinalConnectionState) => {
                    if (!state.isValid && state.fromNode && state.toNode) {
                      explainFailedLink(state.fromNode.id, state.toNode.id);
                    }
                  }}
                  isValidConnection={isValidConnection}
                  connectionMode={ConnectionMode.Loose}
                  connectionRadius={40}
                  nodesDraggable={!locked}
                  nodesConnectable={!locked}
                  onNodeClick={(_: ReactMouseEvent, n) => openSettings(n.id)}
                  onNodeDragStop={() => {
                    if (!readOnly) {
                      onSnapshot?.(latestBoardRef.current, load);
                      onDraftChange?.({ snapshot: buildSnapshot(), ranKey, armed: [...armed] });
                    }
                  }}
                  onNodeDoubleClick={(_, n) => {
                    if (!locked) toggleDown(n.id);
                  }}
                  onEdgeDoubleClick={(_, e) => {
                    if (!locked) setEdges((es) => es.filter((x) => x.id !== e.id));
                  }}
                  onNodesDelete={(deleted) => forgetNodes(deleted.map((n) => n.id))}
                  onPaneClick={() => {
                    setHelpOpen(false);
                    setDrawerId(null);
                    setRightTab(compareMode ? "compare" : "checks");
                  }}
                  edgeTypes={edgeTypes}
                  ariaLabelConfig={readOnly ? READ_ONLY_WORDS : CANVAS_WORDS}
                  onNodeMouseEnter={(_, n) => setHover({ node: n.id })}
                  onNodeMouseLeave={() => setHover(null)}
                  onEdgeMouseEnter={(_, e) => setHover({ edge: e.id })}
                  onEdgeMouseLeave={() => setHover(null)}
                  deleteKeyCode={locked ? null : ["Backspace", "Delete"]}
                  minZoom={0.35}
                  maxZoom={1.5}
                  proOptions={{ hideAttribution: true }}
                >
                  <Background
                    variant={BackgroundVariant.Dots}
                    gap={18}
                    size={1.25}
                    color="var(--lab-grid)"
                    className="!bg-transparent"
                  />
                  <Controls showInteractive={false} position="bottom-left" />
                </ReactFlow>

                <p className="sr-only" role="status">
                  {removed}
                </p>

                {!locked && pickedCount > 0 ? (
                  <div
                    className="absolute bottom-3 left-1/2 z-10 flex max-w-[calc(100%-96px)] -translate-x-1/2 items-center gap-2 rounded-[8px] border border-border bg-card py-1 pl-3 pr-1 shadow-sm"
                    role="group"
                    aria-label="Selected"
                    data-testid="selection-bar"
                  >
                    <span className="min-w-0 truncate text-[12px] font-medium" title={pickedLabel}>
                      {pickedLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        remove(
                          pickedNodes.map((n) => n.id),
                          pickedEdges.map((e) => e.id),
                          pickedLabel,
                        )
                      }
                      aria-label={`Remove ${pickedLabel}`}
                      data-testid="remove-selected"
                      className="lab-touch-target inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-[6px] border border-[color:var(--lab-down)]/50 bg-[color:var(--lab-down-fill)]/60 px-2.5 text-[12px] font-semibold text-[color:var(--lab-down-ink)] hover:bg-[color:var(--lab-down-fill)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--lab-accent)]"
                    >
                      <UiIcon name="trash" size={13} />
                      <span>Remove</span>
                    </button>
                  </div>
                ) : null}

                {running && view ? (
                  <div
                    className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center px-3"
                    aria-live="polite"
                    data-testid="run-animation"
                  >
                    <div className="w-full max-w-[400px] overflow-hidden rounded-[8px] border border-[color:var(--lab-accent)]/40 bg-card shadow-md">
                      <div className="flex items-center gap-3 px-3.5 py-2.5">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[color:var(--lab-accent-soft)] text-[color:var(--lab-accent)]">
                          <UiIcon name="play" size={13} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[12.5px] font-semibold text-foreground">
                            {names.text(view.title)}
                          </div>
                          <div className="truncate text-[11px] text-muted-foreground">{names.text(view.story)}</div>
                        </div>
                        <span className="lab-mono shrink-0 text-[11px] font-bold text-[color:var(--lab-accent)]">
                          {(runPhase ?? 0) + 1}/{report.phases.length}
                        </span>
                      </div>
                      <div className="h-[3px] bg-muted">
                        <span
                          key={`run-progress-${runPhase}`}
                          className="lab-fill block h-full bg-[color:var(--lab-accent)]"
                          style={{ ["--lab-phase-ms" as string]: `${PHASE_MS}ms` }}
                        />
                      </div>
                    </div>
                  </div>
                ) : null}
                {notice ? (
                  <div
                    role="status"
                    className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center px-3"
                  >
                    <div className="pointer-events-auto flex items-center gap-2 rounded-[8px] border border-[color:var(--lab-down)]/40 bg-card px-3 py-1.5 text-[11.5px] font-semibold text-[color:var(--lab-down-ink)] shadow-sm">
                      <UiIcon name="warnCircle" size={13} />
                      <span>{notice}</span>
                    </div>
                  </div>
                ) : null}

                {/* Floating (i) Board Guide & Link Legend — replaces permanent bottom banner walls */}
                {!compareMode ? (
                  <>
                    <div
                      hidden={!helpOpen}
                      role="region"
                      aria-label="Board controls and link colour legend"
                      className="absolute bottom-12 right-3 z-30 w-[min(320px,calc(100%-24px))] rounded-[10px] border border-border bg-card p-3 text-[11.5px] text-muted-foreground shadow-lg"
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-[12px] font-semibold text-foreground">Board guide</span>
                        <button
                          type="button"
                          onClick={() => setHelpOpen(false)}
                          aria-label="Close board guide"
                          className="flex size-6 items-center justify-center rounded-[5px] border border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <UiIcon name="close" size={12} />
                        </button>
                      </div>
                      <dl className="space-y-1 text-[11.5px] leading-snug">
                        {readOnly ? (
                          <div>
                            <dt className="inline font-semibold text-foreground">Inspect: </dt>
                            <dd className="inline">
                              <span className="lab-mouse-only">click any component to see why it is there</span>
                              <span className="lab-touch-only">tap any component to see why it is there</span>
                            </dd>
                          </div>
                        ) : (
                          <>
                            <div>
                              <dt className="inline font-semibold text-foreground">Configure: </dt>
                              <dd className="inline">
                                <span className="lab-mouse-only">click any component</span>
                                <span className="lab-touch-only">tap any component</span>
                              </dd>
                            </div>
                            <div>
                              <dt className="inline font-semibold text-foreground">Link: </dt>
                              <dd className="inline">drag between node ports</dd>
                            </div>
                            <div>
                              <dt className="inline font-semibold text-foreground">Remove: </dt>
                              <dd className="inline">
                                <span className="lab-mouse-only">click a part or link, then press Delete or the Remove button</span>
                                <span className="lab-touch-only">tap a part or link, then tap Remove</span>
                              </dd>
                            </div>
                          </>
                        )}
                        {hasCache ? (
                          <div>
                            <dt className="inline font-semibold text-foreground">Cache: </dt>
                            <dd className="inline">answers reads first; misses continue to the database</dd>
                          </div>
                        ) : null}
                      </dl>

                      <div className="mt-2.5 border-t border-border pt-2">
                        <div className="mb-1.5 text-[11px] font-semibold text-foreground">Link colour = source tier</div>
                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
                          {familiesOnBoard.map((f) => (
                            <span key={f} className="inline-flex items-center gap-1">
                              <span aria-hidden className="inline-block h-[3px] w-3.5 rounded-full" style={{ backgroundColor: familyColor(f) }} />
                              {FAMILY_LABEL[f]}
                            </span>
                          ))}
                          <span className="inline-flex items-center gap-1">
                            <span aria-hidden className="inline-block h-[3px] w-3.5 rounded-full bg-[color:var(--lab-hot)]" />
                            nearly full
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <span aria-hidden className="inline-block h-[3px] w-3.5 rounded-full bg-[color:var(--lab-down)]" />
                            down / overloaded
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setHelpOpen((open) => !open)}
                      aria-expanded={helpOpen}
                      aria-label="Board guide and link colours"
                      title="Board guide and link colours"
                      data-testid="board-help-button"
                      className={`lab-touch-target absolute bottom-3 right-3 z-20 flex size-8 items-center justify-center rounded-[7px] border shadow-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--lab-accent)] ${
                        helpOpen
                          ? "border-[color:var(--lab-accent)] bg-[color:var(--lab-accent-soft)] text-[color:var(--lab-accent)]"
                          : "border-border bg-card text-muted-foreground hover:border-[color:var(--lab-accent)] hover:text-foreground"
                      }`}
                    >
                      <UiIcon name="info" size={15} />
                    </button>
                  </>
                ) : null}
              </div>
            </div>
          </div>

          {/* Unified Docked Right Column / Mobile Sheet (Checks + Selected Component Inspector + Compare) */}
          <TestsDock
            open={isFullscreen ? dockOpen !== false : dockOpen}
            columnFrom={dockColumnFrom}
            closedAs={isFullscreen ? "tab" : "rail"}
            label={rightTab === "inspect" && drawerNode ? "Inspector" : compareMode ? "Compare" : "Checks"}
            panelLabel="Lab inspector and checks"
            badge={
              rightTab === "compare" && compare
                ? `${compare.lines.length} diff`
                : ran
                  ? `${report.passed}/${report.total}`
                  : String(report.total)
            }
            tone={ran ? (report.allPass ? "pass" : "fail") : "idle"}
            onOpen={() => showDock(!dockShown())}
            className="@6xl:h-full @6xl:bg-card"
            testId="run-panel"
          >
            {/* Top Mode Tabs inside Dock */}
            <div className="flex items-center gap-2 border-b border-border bg-muted/35 px-3 py-2">
              <div className="flex flex-1 gap-0.5 rounded-[7px] border border-border bg-muted/65 p-0.5">
                <button
                  type="button"
                  onClick={() => setRightTab("checks")}
                  className={`flex-1 rounded-[5px] px-2 py-1 text-[11.5px] font-semibold transition-colors duration-75 ${
                    rightTab === "checks"
                      ? "bg-card text-[color:var(--lab-accent)] shadow-xs ring-1 ring-border"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Checks ({ran ? `${report.passed}/${report.total}` : report.total})
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab("inspect")}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-[5px] px-2 py-1 text-[11.5px] font-semibold transition-colors duration-75 ${
                    rightTab === "inspect"
                      ? "bg-card text-[color:var(--lab-accent)] shadow-xs ring-1 ring-border"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span>{readOnly ? "Explain" : "Inspect"}</span>
                  {drawerNode ? (
                    <span
                      aria-hidden
                      className="size-1.5 rounded-full bg-[color:var(--lab-accent)]"
                    />
                  ) : null}
                </button>
                {compareMode && compare ? (
                  <button
                    type="button"
                    onClick={() => setRightTab("compare")}
                    className={`flex-1 rounded-[5px] px-2 py-1 text-[11.5px] font-semibold transition-colors duration-75 ${
                      rightTab === "compare"
                        ? "bg-card text-[color:var(--lab-accent)] shadow-xs ring-1 ring-border"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Diff ({compare.parts.filter((p) => p.status !== "matched").length})
                  </button>
                ) : null}
              </div>
              <TestsDockClose label="panel" onClose={() => showDock(false)} />
            </div>

            {rightTab === "compare" && compareMode && compare ? (
              <CompareView
                compare={compare}
                onClose={() => onHideCompare?.()}
                onFocusPart={focusDiffPart}
              />
            ) : rightTab === "inspect" ? (
              <div className="p-3.5">
                {drawerNode && readOnly ? (
                  <PartExplainer
                    docked
                    floating={false}
                    id={drawerNode.id}
                    kind={drawerNode.data.kind}
                    part={solution?.parts[drawerNode.id]}
                    cfg={controls.perNode[drawerNode.id] ?? {}}
                    tier={result.tiers.find((t) => t.id === drawerNode.id)}
                    checkLabels={checkLabels}
                    diff={selectedDiff}
                    onClose={closeDrawer}
                  />
                ) : drawerNode ? (
                  <SettingsDrawer
                    docked
                    floating={false}
                    id={drawerNode.id}
                    kind={drawerNode.data.kind}
                    cfg={controls.perNode[drawerNode.id] ?? {}}
                    tier={result.tiers.find((t) => t.id === drawerNode.id)}
                    onChange={(key, value) => setProp(drawerNode.id, key, value)}
                    onToggleDown={() => toggleDown(drawerNode.id)}
                    armed={armed.has(drawerNode.id)}
                    onRemove={() => remove([drawerNode.id], [], names.nameOf(drawerNode.data.kind))}
                    onClose={closeDrawer}
                  />
                ) : (
                  <div className="rounded-[8px] border border-dashed border-border bg-muted/35 p-4 text-center">
                    <div className="mx-auto mb-2 flex size-9 items-center justify-center rounded-full bg-[color:var(--lab-accent-soft)] text-[color:var(--lab-accent)]">
                      <UiIcon name={readOnly ? "info" : "tune"} size={17} />
                    </div>
                    <div className="text-[13px] font-semibold text-foreground">
                      Select any component on the board
                    </div>
                    <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
                      {readOnly
                        ? "Click any node to read why the reference architecture includes it and inspect its configuration."
                        : "Click any node to resize it, adjust instances or caching, arm faults, or inspect its live load."}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <RunPanelContent
                spec={spec}
                result={result}
                report={report}
                state={runState}
                running={runPhase}
                ran={ran}
                load={load}
                previewId={previewId}
                onLoad={(n) => setControls((c) => ({ ...c, load: n }))}
                onShow={(scenario) => {
                  setPreviewId(scenario);
                  setRightTab("checks");
                }}
                onBack={() => setPreviewId(null)}
                onOpenResults={() => setResultsOpen(true)}
              />
            )}
          </TestsDock>
        </div>

        {resultsOpen && ran ? (
          <ResultsDialog
            spec={spec}
            result={result}
            report={report}
            onClose={() => setResultsOpen(false)}
            onInspect={(scenario) => {
              setPreviewId(scenario);
              setRightTab("checks");
              showDock(true);
            }}
            onRunAgain={startRun}
          />
        ) : null}
      </div>
    </BoardCtx.Provider>
  );
}

export function HldBoard({
  spec,
  initialSnapshot,
  initialFullscreen = false,
  fullscreenActive,
  hideWhenInline = false,
  onExitFullscreen,
  onRunDone,
}: {
  spec: HldLabSpec;
  /** Optional saved board snapshot to restore on load. */
  initialSnapshot?: unknown;
  initialFullscreen?: boolean;
  fullscreenActive?: boolean;
  hideWhenInline?: boolean;
  onExitFullscreen?: () => void;
  onRunDone?: (score: RunScore) => void;
}) {
  const [generation, setGeneration] = useState(0);
  const [mode, setMode] = useState<"mine" | "solution" | "compare">("mine");
  const [seed, setSeed] = useState<Board | null>(null);
  const [draft, setDraft] = useState<HldEditorDraft | null>(() => {
    const parsed = parseHldSnapshot(initialSnapshot);
    return parsed ? { snapshot: parsed, ranKey: null, armed: [] } : null;
  });
  const [everRan, setEverRan] = useState(false);
  const [compare, setCompare] = useState<CompareResult | null>(null);
  const [uncontrolledFullscreen, setUncontrolledFullscreen] = useState(initialFullscreen);
  const isFullscreen = fullscreenActive ?? uncontrolledFullscreen;
  const mine = useRef<{ board: Board; load: number } | null>(null);
  const latestDraft = useRef<HldEditorDraft | null>(draft);
  const [mineSnap, setMineSnap] = useState<{ board: Board; load: number } | null>(null);

  const onSnapshot = useCallback((board: Board, load: number) => {
    const next = { board, load };
    mine.current = next;
    setMineSnap(next);
  }, []);
  const onDraftChange = useCallback((next: HldEditorDraft) => {
    latestDraft.current = next;
  }, []);
  const commitDraft = useCallback(() => {
    if (latestDraft.current) setDraft(latestDraft.current);
  }, []);

  const mineSpec = useMemo(() => (seed ? { ...spec, startingBoard: seed } : spec), [spec, seed]);
  const solutionSpec = useMemo(
    () => (spec.solution ? { ...spec, startingBoard: spec.solution.board } : spec),
    [spec],
  );

  const exitFullscreen = useCallback(() => {
    commitDraft();
    if (fullscreenActive === undefined) setUncontrolledFullscreen(false);
    onExitFullscreen?.();
  }, [commitDraft, fullscreenActive, onExitFullscreen]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") exitFullscreen();
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullscreen, exitFullscreen]);

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) exitFullscreen();
    else {
      commitDraft();
      setUncontrolledFullscreen(true);
    }
  }, [commitDraft, isFullscreen, exitFullscreen]);

  const computeCompare = () => {
    if (mine.current) {
      setCompare(
        compareDesigns(spec, mine.current.board, runChallenge(spec, mine.current.board, mine.current.load)),
      );
      setMode("compare");
    }
  };

  const boardContent = (
    <div
      role={isFullscreen ? "dialog" : undefined}
      aria-modal={isFullscreen ? true : undefined}
      aria-label={isFullscreen ? `${spec.title} lab workspace` : undefined}
      className={
        isFullscreen
          ? "fixed inset-0 z-[100] flex flex-col bg-background"
          : hideWhenInline
            ? "hidden"
            : ""
      }
    >
      <div className={isFullscreen ? "h-full w-full" : ""}>
        <div hidden={mode !== "mine"} className={isFullscreen ? "h-full" : ""}>
          <ReactFlowProvider key={generation}>
            <Editor
              spec={mineSpec}
              initialDraft={draft}
              inactive={mode !== "mine"}
              onReset={() => {
                latestDraft.current = null;
                setDraft(null);
                setSeed(null);
                setGeneration((g) => g + 1);
              }}
              onRun={() => setEverRan(true)}
              onRunDone={onRunDone}
              onSnapshot={onSnapshot}
              onDraftChange={onDraftChange}
              canOpenSolution={everRan}
              onOpenSolution={() => {
                setCompare(null);
                setMode("solution");
              }}
              onCompare={computeCompare}
              isFullscreen={isFullscreen}
              onToggleFullscreen={toggleFullscreen}
            />
          </ReactFlowProvider>
        </div>
        {(mode === "solution" || mode === "compare") && spec.solution ? (
          <div className={isFullscreen ? "h-full" : ""}>
            <ReactFlowProvider>
              <Editor
                spec={solutionSpec}
                solutionMode={mode === "solution"}
                compareMode={mode === "compare"}
                mineSnapshot={mineSnap}
                onReset={() => undefined}
                onBack={() => setMode("mine")}
                onCopy={() => {
                  latestDraft.current = null;
                  setDraft(null);
                  setSeed(spec.solution!.board);
                  setGeneration((g) => g + 1);
                  setMode("mine");
                }}
                onCompare={computeCompare}
                compare={compare}
                onHideCompare={() => {
                  setCompare(null);
                  setMode("solution");
                }}
                isFullscreen={isFullscreen}
                onToggleFullscreen={toggleFullscreen}
              />
            </ReactFlowProvider>
          </div>
        ) : null}
      </div>
    </div>
  );

  return (
    <NamesProvider>
      {isFullscreen && typeof document !== "undefined" ? createPortal(boardContent, document.body) : boardContent}
    </NamesProvider>
  );
}
