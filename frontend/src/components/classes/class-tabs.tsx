"use client";

import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { ReducedMotionConfig, useMotionTokens } from "@animate-ui/react/utils/motion";
import { cn } from "@/lib/utils";

export type ClassTabPanel = { key: string; label: string; node: ReactNode };

// All panels stay mounted so a half-edited due date survives a switch of tab.
export function ClassTabs({ panels, label = "Class sections" }: { panels: ClassTabPanel[]; label?: string }) {
  const { spring } = useMotionTokens();
  const [active, setActive] = useState(panels[0]?.key ?? "");

  return (
    <ReducedMotionConfig>
      <div className="space-y-6">
        <div role="tablist" aria-label={label} className="flex flex-wrap items-center gap-5 border-b border-border">
          {panels.map((panel) => {
            const selected = panel.key === active;
            return (
              <button
                key={panel.key}
                type="button"
                role="tab"
                id={`class-tab-${panel.key}`}
                aria-selected={selected}
                aria-controls={`class-panel-${panel.key}`}
                onClick={() => setActive(panel.key)}
                className={cn(
                  "relative -mb-px inline-flex shrink-0 items-center pb-2.5 text-xs font-semibold tracking-wide outline-none transition-colors focus-visible:text-primary focus-visible:ring-2 focus-visible:ring-ring",
                  selected ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span>{panel.label}</span>
                {selected ? (
                  <motion.span
                    layoutId="class-detail-active-tab"
                    transition={spring.selection}
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-primary"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
        {panels.map((panel) => (
          <div
            key={panel.key}
            role="tabpanel"
            id={`class-panel-${panel.key}`}
            aria-labelledby={`class-tab-${panel.key}`}
            hidden={panel.key !== active}
          >
            {panel.node}
          </div>
        ))}
      </div>
    </ReducedMotionConfig>
  );
}
