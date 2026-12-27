// Tokens for the lab workspace, aligned with Edorax's flat Cobalt-on-Paper brand
// kit and shared by the web reader, desktop reader, and specimen gallery. CSS variables
// live on `.lab-board` so light and dark themes adapt cleanly without external stylesheets.

/** The part roles the icons and colours know. Mirrors the lab catalog's roles. */
export type LabRole =
  | "client"
  | "dns"
  | "cdn"
  | "firewall"
  | "limiter"
  | "balancer"
  | "gateway"
  | "compute"
  | "function"
  | "worker"
  | "cache"
  | "database"
  | "nosql"
  | "search"
  | "queue"
  | "stream"
  | "storage";

/** Six functional families so link and icon tint convey architectural role at a glance. */
export type LabFamily = "ingress" | "routing" | "compute" | "cache" | "data" | "bus";

export const ROLE_FAMILY: Record<LabRole, LabFamily> = {
  client: "ingress",
  dns: "ingress",
  cdn: "ingress",
  firewall: "ingress",
  limiter: "routing",
  balancer: "routing",
  gateway: "routing",
  compute: "compute",
  function: "compute",
  worker: "compute",
  cache: "cache",
  database: "data",
  nosql: "data",
  search: "data",
  storage: "data",
  queue: "bus",
  stream: "bus",
};

export const FAMILY_LABEL: Record<LabFamily, string> = {
  ingress: "Entry points",
  routing: "Traffic routing",
  compute: "Servers",
  cache: "Cache",
  data: "Storage",
  bus: "Queues",
};
export const LAB_FAMILIES: LabFamily[] = ["ingress", "routing", "compute", "cache", "data", "bus"];

export const familyColor = (f: LabFamily) => `var(--lab-${f})`;
export const roleColor = (role: LabRole) => familyColor(ROLE_FAMILY[role]);
/** A tint of a colour (for icon wells and badges) using standard CSS color-mix. */
export const tint = (color: string, percent: number) => `color-mix(in srgb, ${color} ${percent}%, transparent)`;

export const DOWN_COLOR = "var(--lab-down)";

/** Over its limit: more arrives than the part can serve. The margin only absorbs rounding noise at exactly 100%. */
export const isOverloaded = (u: number) => u > 1 + 1e-9;
/** The load as a whole percent. A part over its limit never reads as 100%, so the number and the word agree. */
export const loadPercent = (u: number) => (isOverloaded(u) ? Math.max(101, Math.round(u * 100)) : Math.round(u * 100));

/**
 * How busy a part is, in words as well as colour, so state is never conveyed by colour alone.
 */
export interface LoadState {
  key: "ok" | "warm" | "hot" | "over";
  tag: string;
  hint: string;
  fill: string;
  ink: string;
  /** Surface background for tags under ink text. */
  badge: string;
}

export function loadState(u: number): LoadState {
  if (u < 0.7) {
    return { key: "ok", tag: "", hint: "", fill: "var(--lab-ok)", ink: "var(--lab-ok-ink)", badge: "var(--lab-ok-ink)" };
  }
  if (u < 0.9) {
    return {
      key: "warm",
      tag: "GETTING BUSY",
      hint: "Getting busy: waiting time is starting to climb (past ~70% utilisation).",
      fill: "var(--lab-warm)",
      ink: "var(--lab-warm-ink)",
      badge: "var(--lab-warm-ink)",
    };
  }
  if (!isOverloaded(u)) {
    return {
      key: "hot",
      tag: "NEARLY FULL",
      hint: "Nearly full: requests are queueing up and latency rises sharply.",
      fill: "var(--lab-hot)",
      ink: "var(--lab-hot-ink)",
      badge: "var(--lab-hot-ink)",
    };
  }
  return {
    key: "over",
    tag: "OVERLOADED",
    hint: "Overloaded: more requests arrive than it can serve. Add capacity or shed load.",
    fill: "var(--lab-down)",
    ink: "var(--lab-down-ink)",
    badge: "var(--lab-down)",
  };
}

export const okText = (ok: boolean) => (ok ? "text-[color:var(--lab-ok-ink)]" : "text-[color:var(--lab-down-ink)]");

/**
 * Touch vs mouse copy split decided in CSS so server and hydrated HTML match.
 * Touch means a coarse pointer or a phone-width screen; controls hit at least 44px on touch.
 */
export const TOUCH_CSS = `
@media (pointer: coarse), (max-width: 639.98px) {
  .lab-mouse-only { display: none; }
  .lab-touch-target { min-width: 44px; min-height: 44px; }
}
@media (min-width: 640px) and (pointer: fine), (min-width: 640px) and (pointer: none) {
  .lab-touch-only { display: none; }
}
`;

/** Edorax Cobalt-on-Paper design tokens for `.lab-board` (flat, 1px borders, no gradients or glows). */
export const BOARD_CSS = `${TOUCH_CSS}
.lab-board {
  --lab-canvas: #F6F7FB;
  --lab-module: #FFFFFF;
  --lab-recessed: #EEF1FB;
  --lab-chrome: #FFFFFF;
  --lab-inspector: #FFFFFF;
  --lab-inspector-2: #F1F3FB;
  --lab-ink: #0A0F2C;
  --lab-ink2: #46507A;
  --lab-grid: #DCE0F2;
  --lab-accent: #2434E0;
  --lab-accent-soft: #E8EBFF;
  --lab-on-accent: #FFFFFF;
  --lab-edge-shadow: rgba(10, 15, 44, 0.06);
  --lab-ingress: #2434E0;
  --lab-routing: #6D28D9;
  --lab-compute: #0369A1;
  --lab-cache: #B45309;
  --lab-data: #0B6B45;
  --lab-bus: #0F766E;
  --lab-ok: #0B6B45;
  --lab-ok-ink: #0B6B45;
  --lab-ok-fill: #DDF3E8;
  --lab-warm: #D97706;
  --lab-warm-ink: #92400E;
  --lab-warm-fill: #FEF3C7;
  --lab-hot: #EA580C;
  --lab-hot-ink: #C2410C;
  --lab-down: #DC2626;
  --lab-down-ink: #B91C1C;
  --lab-down-fill: #FEE2E2;
  --background: var(--lab-module);
  --foreground: var(--lab-ink);
  --card: var(--lab-module);
  --card-foreground: var(--lab-ink);
  --muted: var(--lab-recessed);
  --muted-foreground: var(--lab-ink2);
  --border: var(--lab-grid);
  font-family: var(--font-sans), system-ui, sans-serif;
  color: var(--lab-ink);
}
.dark .lab-board {
  --lab-canvas: #0A0F2C;
  --lab-module: #111836;
  --lab-recessed: #172046;
  --lab-chrome: #111836;
  --lab-inspector: #111836;
  --lab-inspector-2: #172046;
  --lab-ink: #F6F7FB;
  --lab-ink2: #AAB3DE;
  --lab-grid: rgba(246, 247, 251, 0.14);
  --lab-accent: #7A8BFF;
  --lab-accent-soft: #1E2758;
  --lab-on-accent: #0A0F2C;
  --lab-edge-shadow: rgba(0, 0, 0, 0.35);
  --lab-ingress: #7A8BFF;
  --lab-routing: #C4B5FD;
  --lab-compute: #38BDF8;
  --lab-cache: #FBBF24;
  --lab-data: #3DDC97;
  --lab-bus: #5EEAD4;
  --lab-ok: #3DDC97;
  --lab-ok-ink: #3DDC97;
  --lab-ok-fill: #0E3326;
  --lab-warm: #F59E0B;
  --lab-warm-ink: #FBBF24;
  --lab-warm-fill: rgba(245, 158, 11, 0.15);
  --lab-hot: #FB923C;
  --lab-hot-ink: #FDBA74;
  --lab-down: #F87171;
  --lab-down-ink: #FCA5A5;
  --lab-down-fill: rgba(220, 38, 38, 0.18);
}
.lab-display {
  font-family: var(--font-heading), var(--font-sans), system-ui, sans-serif;
}
.lab-mono {
  font-family: var(--font-jetbrains-mono), var(--font-mono), ui-monospace, monospace;
  font-variant-numeric: tabular-nums;
}
.lab-hatch {
  background-image: repeating-linear-gradient(45deg, var(--lab-down) 0 4px, transparent 4px 9px);
}
@keyframes lab-edge-flow {
  from { stroke-dashoffset: 26; }
  to { stroke-dashoffset: 0; }
}
@keyframes lab-shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-3px); }
  75% { transform: translateX(3px); }
}
@keyframes lab-fill {
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
}
.lab-edge-live { animation: lab-edge-flow 0.9s linear infinite; }
.lab-shake { animation: lab-shake 0.18s ease-in-out 2; }
.lab-fill { transform-origin: left; animation: lab-fill var(--lab-phase-ms, 2600ms) linear forwards; }
@media (prefers-reduced-motion: reduce) {
  .lab-edge-live, .lab-shake, .lab-fill { animation: none; }
  .lab-fill { transform: scaleX(1); }
  .lab-packet { display: none; }
}
.lab-board .react-flow__controls {
  box-shadow: none;
  border: 1px solid var(--lab-grid);
  border-radius: 8px;
  overflow: hidden;
  background: var(--lab-module);
}
.lab-board .react-flow__controls-button {
  background: var(--lab-module);
  color: var(--lab-ink);
  border-bottom-color: var(--lab-grid);
}
.lab-board .react-flow__controls-button:hover {
  background: var(--lab-recessed);
}
.lab-board .react-flow__controls-button svg {
  fill: currentColor;
}
`;
