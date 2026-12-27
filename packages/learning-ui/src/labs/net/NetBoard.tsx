"use client";

// Network troubleshooting & exploration workbench in Edorax's flat Paper + Cobalt
// system. Pairs an interactive SVG topology map (with filled Iconify glyphs and
// shielded interface pills), an integrated Edorax Ink terminal, a hop-by-hop
// packet stepper, and a unified docked Checks | Solution sidebar (plus fullscreen).

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { TestsDock, TestsDockClose, UiIcon } from "../../lab-ui";
import { UI_ICONIFY } from "../../lab-ui/iconify-icons";
import { BOARD_CSS } from "../board-style";
import type { NetLabSpec } from "../types";
import type { NetCheck, NetCheckResult } from "./checks";
import { describeCheck, runChecks } from "./checks";
import type { CommandResult } from "./commands";
import { prompt, runCommand } from "./commands";
import type { Frame, NetEvent, Run } from "./engine";
import type { DeviceState, NetDeviceSpec, NetTopology, World } from "./model";
import { buildWorld, cloneWorld } from "./model";
import { FaultSolution } from "./NetSolution";
import { formatCidr, formatIp } from "./ip";

interface LogEntry {
  device: string;
  command: string;
  output: string;
}

interface Stepper {
  title: string;
  events: NetEvent[];
  index: number;
}

const NODE_W = 158;
const NODE_H = 66;

const KIND_TONE: Record<NetDeviceSpec["kind"], { card: string; iconBg: string; iconColor: string; sub: string }> = {
  host: {
    card: "fill-card stroke-[#2434E0]/45 dark:stroke-[#7A8BFF]/55",
    iconBg: "fill-[#EEF1FB] dark:fill-[#172046]",
    iconColor: "#2434E0",
    sub: "fill-[#2434E0] dark:fill-[#7A8BFF]",
  },
  router: {
    card: "fill-card stroke-[#D97706]/60 dark:stroke-[#FBBF24]/60",
    iconBg: "fill-[#FEF3C7] dark:fill-[#2D2209]",
    iconColor: "#B45309",
    sub: "fill-[#92400E] dark:fill-[#FBBF24]",
  },
  switch: {
    card: "fill-card stroke-border",
    iconBg: "fill-muted",
    iconColor: "#475569",
    sub: "fill-muted-foreground",
  },
};

const KIND_ICON_KEY: Record<NetDeviceSpec["kind"], "device" | "network" | "brief"> = {
  host: "device",
  router: "network",
  switch: "brief",
};

function kindLine(device: DeviceState): string {
  if (device.kind === "switch") return "Switch";
  if (device.kind === "router") {
    return device.forwarding ? (device.silent ? "Router · quiet" : "Router") : "Router · fwd off";
  }
  return device.forwarding ? "Host · fwd on" : "Host";
}

function shortEvent(e: NetEvent): string {
  switch (e.kind) {
    case "arp-request":
      return "ARP who has?";
    case "arp-reply":
      return "ARP reply";
    case "arp-ignored":
      return "stays quiet";
    case "arp-failed":
      return "no answer";
    case "switch-learn":
      return "learns MAC";
    case "switch-flood":
      return "floods";
    case "switch-forward":
      return "forwards";
    case "forward":
      return "sends";
    case "frame":
      return "receives";
    case "ttl-expired":
      return "TTL 0";
    case "filtered":
      return "filter drop";
    case "no-route":
    case "no-route-back":
      return "no route";
    case "not-forwarding":
      return "drops";
    case "deliver":
      return "arrived";
    case "local-error":
      return "refuses";
  }
}

function Topology({
  spec,
  world,
  selected,
  focus,
  onSelect,
}: {
  spec: NetTopology;
  world: World;
  selected: string;
  focus?: NetEvent;
  onSelect: (id: string) => void;
}) {
  const pos = new Map(spec.devices.map((d) => [d.id, { x: d.x, y: d.y }]));
  const xs = spec.devices.map((d) => d.x);
  const ys = spec.devices.map((d) => d.y);
  const padX = 110;
  const padY = 64;
  const minX = Math.min(...xs) - NODE_W / 2 - padX;
  const minY = Math.min(...ys) - NODE_H / 2 - padY;
  const width = Math.max(...xs) - Math.min(...xs) + NODE_W + padX * 2;
  const height = Math.max(...ys) - Math.min(...ys) + NODE_H + padY * 2;

  return (
    <svg viewBox={`${minX} ${minY} ${width} ${height}`} className="h-auto w-full select-none" role="img" aria-label="Network map">
      {world.links.map((link, i) => {
        const a = pos.get(link.a.dev);
        const b = pos.get(link.b.dev);
        if (!a || !b) return null;
        const aUp = world.devices[link.a.dev]?.ifaces.find((f) => f.name === link.a.iface)?.up ?? false;
        const bUp = world.devices[link.b.dev]?.ifaces.find((f) => f.name === link.b.iface)?.up ?? false;
        const live = focus?.link === i;
        return (
          <line
            key={`l${i}`}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            strokeWidth={live ? 4 : 2}
            strokeDasharray={aUp && bUp ? undefined : "5 5"}
            className={
              live
                ? "stroke-[#2434E0] dark:stroke-[#7A8BFF]"
                : aUp && bUp
                  ? "stroke-slate-300 dark:stroke-slate-600"
                  : "stroke-red-500"
            }
          />
        );
      })}
      {world.links.flatMap((link, i) =>
        [link.a, link.b].map((end, side) => {
          const self = pos.get(end.dev);
          const other = pos.get((side === 0 ? link.b : link.a).dev);
          const device = world.devices[end.dev];
          if (!self || !other || !device || device.kind === "switch") return null;
          const iface = device.ifaces.find((f) => f.name === end.iface);
          const dx = other.x - self.x;
          const dy = other.y - self.y;
          const len = Math.hypot(dx, dy) || 1;
          const reach = Math.min(len / 2, Math.abs(dx) / len > 0.6 ? NODE_W / 2 + 72 : NODE_H / 2 + 38);
          const nx = dy / len;
          const ny = -dx / len;
          const x = self.x + (dx / len) * reach + nx * 24;
          const y = self.y + (dy / len) * reach + ny * 24;
          const addrText = iface?.addrs[0] ? formatCidr(iface.addrs[0]) : "no address";
          const pillW = Math.max(82, addrText.length * 7.6 + 16);
          const pillH = 30;
          return (
            <g key={`i${i}-${side}`} className="pointer-events-none">
              <rect
                x={x - pillW / 2}
                y={y - pillH / 2}
                width={pillW}
                height={pillH}
                rx={5}
                className="fill-card stroke-border"
                strokeWidth={1}
              />
              <text x={x} y={y - 3} textAnchor="middle" className="fill-muted-foreground font-mono text-[10.5px]">
                {end.iface}
              </text>
              <text
                x={x}
                y={y + 10}
                textAnchor="middle"
                className={`font-mono text-[11.5px] font-semibold ${iface?.up ? "fill-foreground" : "fill-red-600 dark:fill-red-400"}`}
              >
                {addrText}
              </text>
            </g>
          );
        }),
      )}
      {spec.devices.map((d) => {
        const device = world.devices[d.id];
        const tone = KIND_TONE[d.kind];
        const isFocus = focus?.device === d.id;
        const isSelected = selected === d.id;
        const iconData = UI_ICONIFY[KIND_ICON_KEY[d.kind]];
        const left = d.x - NODE_W / 2;
        const top = d.y - NODE_H / 2;
        const hasDownIface = Boolean(device?.ifaces.some((f) => !f.up));

        return (
          <g
            key={d.id}
            role="button"
            tabIndex={0}
            aria-label={d.kind === "switch" ? `${d.label} (no terminal)` : `${d.label}, open its terminal`}
            onClick={() => onSelect(d.id)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect(d.id)}
            className="cursor-pointer outline-none"
          >
            {isFocus ? (
              <rect
                x={left - 5}
                y={top - 5}
                width={NODE_W + 10}
                height={NODE_H + 10}
                rx={11}
                className="fill-[#2434E0]/10 stroke-[#2434E0] dark:stroke-[#7A8BFF]"
                strokeWidth={2}
              />
            ) : null}
            <rect
              x={left}
              y={top}
              width={NODE_W}
              height={NODE_H}
              rx={8}
              strokeWidth={isSelected ? 2.25 : 1.25}
              className={`${tone.card} ${isSelected ? "stroke-[#2434E0] dark:stroke-[#7A8BFF]" : ""}`}
            />
            <rect x={left + 10} y={top + 13} width={30} height={30} rx={6} className={tone.iconBg} />
            <svg
              x={left + 17}
              y={top + 20}
              width={16}
              height={16}
              viewBox={`0 0 ${iconData.width ?? 256} ${iconData.height ?? 256}`}
              fill={tone.iconColor}
              className="pointer-events-none"
              aria-hidden
              dangerouslySetInnerHTML={{ __html: iconData.body }}
            />
            <text x={left + 48} y={top + 26} className="fill-foreground text-[14px] font-semibold">
              {d.label}
            </text>
            <text x={left + 48} y={top + 43} className={`${tone.sub} text-[11px] font-medium`}>
              {device ? kindLine(device) : d.kind}
            </text>
            {hasDownIface ? (
              <circle cx={left + NODE_W - 10} cy={top + 10} r={4} className="fill-red-500" />
            ) : null}
            {isFocus && focus ? (
              <g>
                <rect x={d.x - 48} y={top - 26} width={96} height={20} rx={5} className="fill-[#2434E0] dark:fill-[#7A8BFF]" />
                <text x={d.x} y={top - 12} textAnchor="middle" className="fill-white text-[10.5px] font-semibold dark:fill-[#0A0F2C]">
                  {shortEvent(focus)}
                </text>
              </g>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

function Inspector({ frame }: { frame?: Frame }) {
  if (!frame) return <p className="text-xs text-muted-foreground">Step through a traced command to inspect packet headers.</p>;
  const rows: Array<[string, string]> = [
    ["Destination MAC", frame.dstMac === "ff:ff:ff:ff:ff:ff" ? "ff:ff:ff:ff:ff:ff (broadcast)" : frame.dstMac],
    ["Source MAC", frame.srcMac],
  ];
  if (frame.arp) {
    rows.push(["Protocol", `ARP ${frame.arp.op}`], ["Sender", `${formatIp(frame.arp.senderIp)} (${frame.arp.senderMac})`], ["Target", formatIp(frame.arp.targetIp)]);
  }
  if (frame.ip) {
    rows.push(["Protocol", `IPv4 · ${frame.ip.kind}`], ["Source IP", formatIp(frame.ip.src)], ["Destination IP", formatIp(frame.ip.dst)], ["TTL", String(frame.ip.ttl)]);
    if (frame.ip.dport) rows.push(["Ports", `${frame.ip.sport ?? "?"} -> ${frame.ip.dport}`]);
  }
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 font-mono text-[11px]">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="break-all text-foreground">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Checks({ checks, results }: { checks: NetCheck[]; results: NetCheckResult[] }) {
  return (
    <ul className="space-y-2" aria-label="Checks">
      {checks.map((c, i) => {
        const r = results[i];
        const pass = Boolean(r?.pass);
        const stateText =
          c.kind === "tcp" || c.kind === "ping"
            ? r?.reached
              ? "reached"
              : "not reached"
            : pass
              ? "configured"
              : "not fixed yet";
        return (
          <li
            key={c.id}
            className={`rounded-[8px] border px-2.5 py-2 text-[12px] ${
              pass ? "border-border bg-card" : "border-[color:var(--lab-down)]/35 bg-card"
            }`}
          >
            <div className="flex items-start gap-2">
              <span
                aria-label={pass ? "passes" : "fails"}
                className={`mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full ${
                  pass
                    ? "bg-[color:var(--lab-ok-fill)] text-[color:var(--lab-ok-ink)]"
                    : "bg-[color:var(--lab-down-fill)] text-[color:var(--lab-down-ink)]"
                }`}
              >
                <UiIcon name={pass ? "checkCircle" : "failCircle"} size={12} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-semibold leading-snug text-foreground">{c.label}</div>
                <div
                  className={`lab-mono mt-0.5 text-[11px] ${
                    pass ? "text-[color:var(--lab-ok-ink)]" : "text-muted-foreground"
                  }`}
                >
                  {describeCheck(c)} · {stateText}
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

type NetTab = "checks" | "inspect" | "solution";

type NetCommandStep = { device: string; command: string };

interface NetCommandSnapshot {
  version: 1;
  kind: "net-commands";
  steps: NetCommandStep[];
}

function parseNetSnapshot(raw: unknown): NetCommandStep[] {
  if (!raw || typeof raw !== "object") return [];
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1 || obj.kind !== "net-commands" || !Array.isArray(obj.steps)) return [];
  const out: NetCommandStep[] = [];
  for (const item of obj.steps.slice(0, 200)) {
    if (!item || typeof item !== "object") continue;
    const step = item as Record<string, unknown>;
    if (typeof step.device === "string" && step.device && typeof step.command === "string" && step.command.trim()) {
      out.push({ device: step.device, command: step.command.trim() });
    }
  }
  return out;
}

export interface NetBoardResult {
  passed: number;
  total: number;
  allPass: boolean;
  designSnapshot: NetCommandSnapshot;
}

export function NetBoard({
  spec,
  initialSnapshot,
  onResult,
}: {
  spec: NetLabSpec;
  initialSnapshot?: unknown;
  onResult?: (result: NetBoardResult) => void;
}) {
  const topology = spec.topology as NetTopology;
  const shells = topology.devices.filter((d) => d.kind !== "switch");
  const restored = useMemo(() => {
    const steps = parseNetSnapshot(initialSnapshot);
    const initialWorld = buildWorld(topology);
    const initialLog: LogEntry[] = [];
    const validSteps: NetCommandStep[] = [];
    for (const step of steps) {
      if (!initialWorld.devices[step.device]) continue;
      const out = runCommand(initialWorld, step.device, step.command);
      initialLog.push({ device: step.device, command: step.command, output: out.output });
      validSteps.push(step);
    }
    return { world: initialWorld, log: initialLog, steps: validSteps };
    // Replay saved steps only when mounting for this lab.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [world, setWorld] = useState<World>(() => restored.world);
  const [selected, setSelected] = useState<string>(spec.startDevice ?? shells[0]?.id ?? "");
  const [log, setLog] = useState<LogEntry[]>(() => restored.log);
  const [recordedSteps, setRecordedSteps] = useState<NetCommandStep[]>(() => restored.steps);
  const [line, setLine] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [historyAt, setHistoryAt] = useState(-1);
  const [stepper, setStepper] = useState<Stepper | null>(null);
  const [checksOpen, setChecksOpen] = useState<boolean | null>(null);
  const [rightTab, setRightTab] = useState<NetTab>("checks");
  const [tasksOpen, setTasksOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => (spec.checks ? runChecks(world, spec.checks) : []), [world, spec.checks]);
  const passed = results.filter((r) => r.pass).length;
  const totalChecks = spec.checks?.length ?? 0;
  const allPass = totalChecks > 0 && results.every((r) => r.pass);
  const focus = stepper ? stepper.events[stepper.index] : undefined;
  const device = world.devices[selected];

  const exitFullscreen = useCallback(() => setIsFullscreen(false), []);
  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") exitFullscreen();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [isFullscreen, exitFullscreen]);

  function selectDevice(id: string) {
    if (world.devices[id]?.kind === "switch") return;
    setSelected(id);
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function reportChecks(nextWorld: World, nextSteps: NetCommandStep[]) {
    if (!onResult || !spec.checks || spec.checks.length === 0) return;
    const checked = runChecks(nextWorld, spec.checks);
    const nextPassed = checked.filter((r) => r.pass).length;
    onResult({
      passed: nextPassed,
      total: spec.checks.length,
      allPass: nextPassed === spec.checks.length,
      designSnapshot: { version: 1, kind: "net-commands", steps: nextSteps.slice(-200) },
    });
  }

  function run(command: string) {
    const text = command.trim();
    if (!text) return;
    if (text === "clear") {
      setLog((l) => l.filter((e) => e.device !== selected));
      return;
    }
    const next = cloneWorld(world);
    const result: CommandResult = runCommand(next, selected, text);
    const nextSteps = [...recordedSteps, { device: selected, command: text }].slice(-200);
    setWorld(next);
    setRecordedSteps(nextSteps);
    setLog((l) => [...l, { device: selected, command: text, output: result.output }]);
    setHistory((h) => [...h, text]);
    setHistoryAt(-1);
    if (result.run && result.run.events.length > 0) setStepper(stepperFor(text, result.run));
    reportChecks(next, nextSteps);
    requestAnimationFrame(() => scroller.current?.scrollTo({ top: scroller.current.scrollHeight }));
  }

  function applySolution() {
    const steps = spec.solution?.steps ?? [];
    const next = cloneWorld(world);
    const entries = steps.map((s) => ({ device: s.device, command: s.command, output: runCommand(next, s.device, s.command).output }));
    const nextSteps = [...recordedSteps, ...steps.map((s) => ({ device: s.device, command: s.command }))].slice(-200);
    setWorld(next);
    setRecordedSteps(nextSteps);
    setLog((l) => [...l, ...entries]);
    setStepper(null);
    setRightTab("checks");
    reportChecks(next, nextSteps);
  }

  function stepperFor(title: string, r: Run): Stepper {
    return { title, events: r.events, index: 0 };
  }

  function reset() {
    setWorld(buildWorld(topology));
    setRecordedSteps([]);
    setLog([]);
    setStepper(null);
  }

  function onKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      run(line);
      setLine("");
    } else if (e.key === "ArrowUp" && history.length > 0) {
      e.preventDefault();
      const at = historyAt < 0 ? history.length - 1 : Math.max(0, historyAt - 1);
      setHistoryAt(at);
      setLine(history[at]);
    } else if (e.key === "ArrowDown" && historyAt >= 0) {
      e.preventDefault();
      const at = atIndex(historyAt, history.length);
      setHistoryAt(at);
      setLine(at < 0 ? "" : history[at]);
    }
  }

  const mine = log.filter((e) => e.device === selected);
  const showSideDock = Boolean(spec.checks || spec.solution?.steps || shells.length > 0);
  const modeLabel = spec.mode === "fault" ? "Fix it" : "Explore";

  const boardUi = (
    <div
      className={`lab-board not-prose @container relative flex flex-col overflow-hidden border border-border bg-card text-foreground ${
        isFullscreen ? "fixed inset-0 z-[100] h-full rounded-none border-0" : "my-6 rounded-[10px]"
      }`}
    >
      <style>{BOARD_CSS}</style>

      {/* Unified Workbench Top Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-[color:var(--lab-chrome)] px-3.5 py-2.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="shrink-0 rounded-[5px] border border-border bg-muted/70 px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
            {modeLabel}
          </span>
          <h3 className="m-0 truncate text-[14px] font-semibold tracking-tight text-foreground sm:text-[15px]">
            {spec.title}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {spec.tasks && spec.tasks.length > 0 ? (
            <button
              type="button"
              onClick={() => setTasksOpen((open) => !open)}
              aria-expanded={tasksOpen}
              className={`inline-flex h-8 items-center gap-1.5 rounded-[6px] border px-2.5 text-[12px] font-semibold transition-colors ${
                tasksOpen
                  ? "border-[color:var(--lab-accent)] bg-[color:var(--lab-accent-soft)] text-[color:var(--lab-accent)]"
                  : "border-border bg-card text-foreground hover:bg-muted"
              }`}
            >
              <UiIcon name="info" size={14} />
              <span>Tasks ({spec.tasks.length})</span>
            </button>
          ) : null}

          {totalChecks > 0 ? (
            <span
              className={`lab-mono inline-flex h-8 items-center gap-1.5 rounded-[6px] border px-2.5 text-[11.5px] font-bold ${
                allPass
                  ? "border-[color:var(--lab-ok)]/40 bg-[color:var(--lab-ok-fill)] text-[color:var(--lab-ok-ink)]"
                  : "border-border bg-card text-muted-foreground"
              }`}
            >
              <UiIcon name={allPass ? "checkCircle" : "clock"} size={13} />
              <span>
                {passed}/{totalChecks} {allPass ? "pass" : ""}
              </span>
            </span>
          ) : null}

          <button
            type="button"
            onClick={reset}
            className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-border bg-card px-2.5 text-[12px] font-semibold text-foreground hover:bg-muted"
          >
            <UiIcon name="reset" size={13} />
            <span className="hidden sm:inline">Reset network</span>
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-border bg-card px-2.5 text-[12px] font-semibold text-foreground hover:bg-muted"
            title={isFullscreen ? "Exit full screen (Esc)" : "Expand workspace"}
          >
            <UiIcon name={isFullscreen ? "collapse" : "expand"} size={14} />
            <span className="hidden sm:inline">{isFullscreen ? "Exit full screen" : "Full screen"}</span>
          </button>
        </div>
      </header>

      {/* Collapsible Tasks Brief Bar */}
      {tasksOpen && spec.tasks && spec.tasks.length > 0 ? (
        <div className="border-b border-border bg-muted/40 px-4 py-2.5 text-[12.5px]">
          <ol className="m-0 list-decimal space-y-1 pl-5 text-foreground">
            {spec.tasks.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ol>
        </div>
      ) : null}

      {/* Main Responsive Workbench Grid */}
      <div
        className={`relative grid grid-cols-1 overflow-hidden ${
          showSideDock ? "@4xl:grid-cols-[minmax(0,1fr)_350px]" : ""
        } ${isFullscreen ? "min-h-0 flex-1 grid-rows-[minmax(0,1fr)]" : "@4xl:grid-rows-[minmax(0,1fr)]"}`}
      >
        {/* Left column: Network Canvas + Packet Stepper + Integrated Ink Terminal */}
        <div className="flex min-w-0 flex-col overflow-hidden">
          <div
            className="relative overflow-x-auto border-b border-border bg-[color:var(--lab-canvas)] p-3"
            style={{
              backgroundImage: "radial-gradient(circle, var(--lab-grid) 1px, transparent 1px)",
              backgroundSize: "18px 18px",
            }}
          >
            <div className="mx-auto min-w-[34rem] max-w-[48rem]">
              <Topology spec={topology} world={world} selected={selected} focus={focus} onSelect={selectDevice} />
            </div>
          </div>

          {stepper ? (
            <section className="border-b border-border bg-muted/35 px-3.5 py-2.5" aria-label="Packet steps">
              <div className="flex flex-wrap items-center gap-2">
                <UiIcon name="network" size={14} className="text-[color:var(--lab-accent)]" />
                <span className="text-[12.5px] font-semibold text-foreground">
                  Step through <code className="lab-mono font-semibold text-[color:var(--lab-accent)]">{stepper.title}</code>
                </span>
                <span className="lab-mono text-[11px] text-muted-foreground">
                  hop {stepper.index + 1}/{stepper.events.length}
                </span>
                <div className="ml-auto flex items-center gap-1.5">
                  <button
                    type="button"
                    className="h-7 rounded-[6px] border border-border bg-card px-2.5 text-[11.5px] font-semibold text-foreground hover:bg-muted disabled:opacity-40"
                    disabled={stepper.index === 0}
                    onClick={() => setStepper({ ...stepper, index: stepper.index - 1 })}
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    className="h-7 rounded-[6px] bg-[color:var(--lab-accent)] px-2.5 text-[11.5px] font-semibold text-[color:var(--lab-on-accent)] hover:opacity-95 disabled:opacity-40"
                    disabled={stepper.index >= stepper.events.length - 1}
                    onClick={() => setStepper({ ...stepper, index: stepper.index + 1 })}
                  >
                    Next hop
                  </button>
                  <button
                    type="button"
                    onClick={() => setStepper(null)}
                    aria-label="Close packet trace"
                    className="flex size-7 items-center justify-center rounded-[6px] border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <UiIcon name="close" size={13} />
                  </button>
                </div>
              </div>
              {focus?.text ? <p className="mt-1.5 text-[12px] leading-snug text-foreground">{focus.text}</p> : null}
              {focus?.frame ? (
                <div className="mt-2 rounded-[7px] border border-border bg-card p-2.5">
                  <Inspector frame={focus.frame} />
                </div>
              ) : null}
            </section>
          ) : null}

          {/* Integrated Edorax Ink Terminal */}
          <div className="flex min-h-[16rem] flex-1 flex-col bg-[#0A0F2C] text-slate-100">
            <div className="flex flex-wrap items-center gap-1 border-b border-white/10 px-3 py-2">
              <span className="mr-1 text-[11px] font-medium text-slate-400">Device:</span>
              {shells.map((d) => {
                const active = d.id === selected;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => selectDevice(d.id)}
                    className={`lab-mono rounded-[5px] px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
                      active
                        ? "bg-[#2434E0] text-white"
                        : "text-slate-300 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {d.id}
                  </button>
                );
              })}
              {spec.suggested && spec.suggested.length > 0 ? (
                <div className="ml-auto flex flex-wrap gap-1">
                  {spec.suggested.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => run(s)}
                      className="lab-mono rounded-[5px] border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] text-slate-200 transition-colors hover:border-[#7A8BFF] hover:bg-white/10"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div
              ref={scroller}
              className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-3.5 py-2.5 font-mono text-[12px] leading-relaxed"
              aria-live="polite"
            >
              {mine.length === 0 ? (
                <p className="m-0 text-slate-400">
                  Selected <span className="font-semibold text-white">{device?.label ?? selected}</span>. Type{" "}
                  <code className="text-[#7A8BFF]">ip addr</code>, <code className="text-[#7A8BFF]">ip route</code>, or{" "}
                  <code className="text-[#7A8BFF]">help</code>, then press Enter.
                </p>
              ) : null}
              {mine.map((e, i) => (
                <div key={i} className="mb-2.5 last:mb-0">
                  <div>
                    <span className="text-[#3DDC97]">{device ? prompt(device) : ""}</span>
                    {e.command}
                  </div>
                  {e.output ? <pre className="mt-0.5 whitespace-pre-wrap break-words text-slate-200">{e.output}</pre> : null}
                </div>
              ))}
            </div>

            <label className="flex items-center gap-1.5 border-t border-white/10 bg-black/25 px-3.5 py-2 font-mono text-[12px]">
              <span className="shrink-0 text-[#3DDC97]">{device ? prompt(device) : ""}</span>
              <input
                ref={inputRef}
                value={line}
                onChange={(e) => setLine(e.target.value)}
                onKeyDown={onKey}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                aria-label={`Command for ${selected}`}
                className="min-w-0 flex-1 bg-transparent text-slate-100 placeholder:text-slate-500 outline-none"
                placeholder="ip addr"
              />
            </label>
          </div>
        </div>

        {/* Right Docked Column: Checks | Device state | Solution */}
        {showSideDock ? (
          <TestsDock
            open={checksOpen === null ? null : checksOpen}
            columnFrom="4xl"
            label={totalChecks > 0 ? "Checks" : "Device"}
            panelLabel="Checks and device state"
            badge={totalChecks > 0 ? `${passed}/${totalChecks}` : selected}
            tone={allPass ? "pass" : totalChecks > 0 ? "fail" : "idle"}
            onOpen={() => setChecksOpen((o) => !o)}
            className="@4xl:h-full @4xl:border-l @4xl:bg-card"
            testId="checks-dock"
          >
            <div className="flex items-center gap-2 border-b border-border bg-muted/35 px-3 py-2">
              <div className="flex flex-1 gap-0.5 rounded-[7px] border border-border bg-muted/65 p-0.5">
                {totalChecks > 0 ? (
                  <button
                    type="button"
                    onClick={() => setRightTab("checks")}
                    className={`flex-1 rounded-[5px] px-2 py-1 text-[11.5px] font-semibold transition-colors ${
                      rightTab === "checks"
                        ? "bg-card text-[color:var(--lab-accent)] shadow-xs ring-1 ring-border"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Checks ({passed}/{totalChecks})
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setRightTab("inspect")}
                  className={`flex-1 rounded-[5px] px-2 py-1 text-[11.5px] font-semibold transition-colors ${
                    rightTab === "inspect" || (totalChecks === 0 && rightTab === "checks")
                      ? "bg-card text-[color:var(--lab-accent)] shadow-xs ring-1 ring-border"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Device ({selected})
                </button>
                {spec.solution?.steps ? (
                  <button
                    type="button"
                    onClick={() => setRightTab("solution")}
                    className={`flex-1 rounded-[5px] px-2 py-1 text-[11.5px] font-semibold transition-colors ${
                      rightTab === "solution"
                        ? "bg-card text-[color:var(--lab-accent)] shadow-xs ring-1 ring-border"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Solution
                  </button>
                ) : null}
              </div>
              <TestsDockClose label="panel" onClose={() => setChecksOpen(false)} className="@4xl:hidden" />
            </div>

            <div className="space-y-3 p-3">
              {rightTab === "solution" && spec.solution?.steps ? (
                <FaultSolution solution={spec.solution} onApply={applySolution} />
              ) : rightTab === "inspect" || totalChecks === 0 ? (
                device ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-border pb-2">
                      <div>
                        <div className="text-[13px] font-semibold text-foreground">{device.label}</div>
                        <div className="text-[11px] text-muted-foreground">{kindLine(device)}</div>
                      </div>
                      <span className="lab-mono rounded-[5px] bg-muted px-2 py-0.5 text-[11px] font-semibold text-foreground">
                        {selected}
                      </span>
                    </div>
                    <div>
                      <div className="mb-1.5 text-[11px] font-semibold text-muted-foreground">Interfaces</div>
                      <ul className="space-y-1.5">
                        {device.ifaces.map((f) => (
                          <li key={f.name} className="rounded-[7px] border border-border bg-muted/30 px-2.5 py-1.5 font-mono text-[11.5px]">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-foreground">{f.name}</span>
                              <span className={f.up ? "text-[color:var(--lab-ok-ink)]" : "text-red-600 dark:text-red-400"}>
                                {f.up ? "UP" : "DOWN"}
                              </span>
                            </div>
                            <div className="mt-0.5 text-muted-foreground">
                              {f.addrs.length > 0 ? f.addrs.map(formatCidr).join(", ") : "no address"}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="mb-1.5 text-[11px] font-semibold text-muted-foreground">Routing table</div>
                      {device.routes.length === 0 ? (
                        <p className="text-[11.5px] text-muted-foreground">No static or default routes configured.</p>
                      ) : (
                        <ul className="space-y-1 font-mono text-[11px]">
                          {device.routes.map((rt, i) => (
                            <li key={i} className="rounded-[6px] border border-border bg-muted/25 px-2 py-1 text-foreground">
                              {rt.dst.prefix === 0 ? "default" : formatCidr(rt.dst)}{" "}
                              {rt.via ? `via ${formatIp(rt.via)} ` : ""}dev {rt.dev}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                ) : null
              ) : (
                <>
                  {spec.mode === "fault" && allPass ? (
                    <div
                      role="status"
                      className="rounded-[8px] border border-[color:var(--lab-ok)]/40 bg-[color:var(--lab-ok-fill)] px-3 py-2 text-[12px] font-semibold text-[color:var(--lab-ok-ink)]"
                    >
                      Every check passes. The network works.
                    </div>
                  ) : null}
                  {spec.tasks && spec.tasks.length > 0 && !tasksOpen ? (
                    <div className="rounded-[8px] border border-border bg-muted/35 p-2.5">
                      <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-foreground">
                        <span>Goals</span>
                        <span className="lab-mono text-muted-foreground">
                          {passed}/{totalChecks}
                        </span>
                      </div>
                      <ol className="m-0 list-decimal space-y-1 pl-4 text-[11.5px] leading-snug text-muted-foreground">
                        {spec.tasks.map((t) => (
                          <li key={t}>{t}</li>
                        ))}
                      </ol>
                    </div>
                  ) : null}
                  {spec.checks ? <Checks checks={spec.checks} results={results} /> : null}
                </>
              )}
            </div>
          </TestsDock>
        ) : null}
      </div>
    </div>
  );

  return isFullscreen && typeof document !== "undefined" ? createPortal(boardUi, document.body) : boardUi;
}

function atIndex(current: number, length: number): number {
  const next = current + 1;
  return next >= length ? -1 : next;
}
