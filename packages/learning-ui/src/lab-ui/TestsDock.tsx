"use client";

// Responsive side dock / mobile sheet shared across system design and networking
// boards. Flat Paper surface with 1px hairline border and filled Iconify indicators.

import type { ReactNode } from "react";
import { UiIcon } from "./Glyph";

/** The container width from which the open panel is a column beside the board: 56rem or 72rem. */
export type TestsDockColumnFrom = "4xl" | "6xl";
export type TestsDockTone = "idle" | "pass" | "fail";

const TESTS_DOCK_CSS = `
@keyframes lab-sheet-in { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
@keyframes lab-drawer-in { from { transform: translateX(20px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
.lab-dock-in { animation: lab-sheet-in 0.2s cubic-bezier(.23,1,.32,1) both; }
@container (min-width: 42rem) { .lab-dock-in { animation-name: lab-drawer-in; } }
@container (min-width: 56rem) { .lab-dock-in.lab-dock-from-4xl { animation: none; } }
@container (min-width: 72rem) { .lab-dock-in.lab-dock-from-6xl { animation: none; } }
@media (prefers-reduced-motion: reduce) { .lab-dock-in { animation: none; } }
`;

const PANEL_BASE = "custom-scrollbar min-h-0 overflow-y-auto border-border bg-card";
const PANEL_OVER = `${PANEL_BASE} absolute bottom-0 left-0 right-0 z-30 max-h-[60%] rounded-t-[12px] border-t shadow-[0_-8px_24px_-12px_rgba(10,15,44,0.25)] @2xl:left-auto @2xl:top-0 @2xl:max-h-none @2xl:w-[min(370px,calc(100%-36px))] @2xl:rounded-none @2xl:border-l @2xl:border-t-0 @2xl:shadow-[-8px_0_24px_-12px_rgba(10,15,44,0.18)]`;
const PANEL: Record<TestsDockColumnFrom, string> = {
  "4xl": `${PANEL_OVER} lab-dock-from-4xl @4xl:static @4xl:z-auto @4xl:w-auto @4xl:shadow-none`,
  "6xl": `${PANEL_OVER} lab-dock-from-6xl @6xl:static @6xl:z-auto @6xl:w-auto @6xl:shadow-none`,
};
const PANEL_COLUMN_ONLY: Record<TestsDockColumnFrom, string> = {
  "4xl": "hidden @4xl:block",
  "6xl": "hidden @6xl:block",
};
const TAB_BELOW_COLUMN: Record<TestsDockColumnFrom, string> = {
  "4xl": "@4xl:hidden",
  "6xl": "@6xl:hidden",
};

const TAB_EDGE = "absolute right-3 bottom-3 z-20 @2xl:bottom-auto @2xl:right-0 @2xl:top-1/2 @2xl:-translate-y-1/2";
const TAB_RAIL = `${TAB_EDGE} @6xl:static @6xl:h-full @6xl:translate-y-0 @6xl:border-l @6xl:border-border @6xl:bg-muted/40`;
const TAB_BUTTON =
  "flex items-center gap-2 rounded-[8px] border border-border bg-card px-3 py-2 text-foreground shadow-sm transition-colors hover:border-[color:var(--lab-accent)] hover:text-[color:var(--lab-accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--lab-accent)] @2xl:flex-col @2xl:rounded-r-none @2xl:border-r-0 @2xl:px-1.5 @2xl:py-3";
const TAB_BUTTON_RAIL = `${TAB_BUTTON} @6xl:h-full @6xl:w-full @6xl:justify-center @6xl:rounded-none @6xl:border-0 @6xl:bg-transparent @6xl:px-2 @6xl:shadow-none`;

const TONE: Record<TestsDockTone, string> = {
  idle: "bg-muted text-muted-foreground",
  pass: "bg-[color:var(--lab-ok-fill)] text-[color:var(--lab-ok-ink)]",
  fail: "bg-[color:var(--lab-down-fill)] text-[color:var(--lab-down-ink)]",
};

export function TestsDock({
  open,
  columnFrom = "6xl",
  closedAs = "tab",
  label = "Tests",
  panelLabel = "Test suite",
  badge,
  tone = "idle",
  onOpen,
  className = "",
  testId = "tests-dock",
  children,
}: {
  open: boolean | null;
  columnFrom?: TestsDockColumnFrom;
  closedAs?: "tab" | "rail";
  label?: string;
  panelLabel?: string;
  badge: string;
  tone?: TestsDockTone;
  onOpen: () => void;
  className?: string;
  testId?: string;
  children: ReactNode;
}) {
  const tab = (extra: string) => (
    <aside
      className={`${closedAs === "rail" ? TAB_RAIL : TAB_EDGE} ${extra}`}
      aria-label={`${panelLabel}, closed`}
      data-testid={`${testId}-tab`}
    >
      <button
        type="button"
        onClick={onOpen}
        className={closedAs === "rail" ? TAB_BUTTON_RAIL : TAB_BUTTON}
        title={`Open the ${label.toLowerCase()}`}
        aria-label={`Open the ${label.toLowerCase()}`}
        aria-expanded={false}
      >
        <UiIcon name="caretLeft" size={14} className="hidden @2xl:inline-block" />
        <span className="text-[11px] font-semibold @2xl:[writing-mode:vertical-rl]">{label}</span>
        <span className={`lab-mono rounded-full px-1.5 py-0.5 text-[10px] font-bold ${TONE[tone]}`}>{badge}</span>
      </button>
    </aside>
  );

  const panel = (extra: string) => (
    <aside className={`${PANEL[columnFrom]} ${className} ${extra}`} aria-label={panelLabel} data-testid={testId}>
      <div aria-hidden className="mx-auto mt-2 h-1 w-9 rounded-full bg-border @2xl:hidden" />
      {children}
    </aside>
  );

  return (
    <>
      <style>{TESTS_DOCK_CSS}</style>
      {open === null ? (
        <>
          {tab(TAB_BELOW_COLUMN[columnFrom])}
          {panel(PANEL_COLUMN_ONLY[columnFrom])}
        </>
      ) : open ? (
        panel("lab-dock-in")
      ) : (
        tab("")
      )}
    </>
  );
}

/** Close control for the workspace dock: down chevron on mobile bottom sheets, right chevron on desktop drawers. */
export function TestsDockClose({
  label = "tests",
  onClose,
  className = "",
}: {
  label?: string;
  onClose: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClose}
      className={`lab-touch-target flex size-7 shrink-0 items-center justify-center rounded-[6px] border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground ${className}`}
      title={`Close the ${label}`}
      aria-label={`Close the ${label}`}
    >
      <UiIcon name="caretDown" size={14} className="@2xl:hidden" />
      <UiIcon name="caretRight" size={14} className="hidden @2xl:inline-block" />
    </button>
  );
}
