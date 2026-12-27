"use client";

import type { ReactNode } from "react";
import { UiIcon } from "../../lab-ui";
import type { GoalResult } from "./build-goals";
import type { BuildGoal } from "./build-model";

export function BuildGoals({
  goals,
  results,
  action,
}: {
  goals: BuildGoal[];
  results: GoalResult[] | null;
  action?: ReactNode;
}) {
  const passed = results ? results.filter((r) => r.pass).length : 0;
  return (
    <section className="p-3.5" aria-label="Goals">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">Goals</h3>
        <span
          className={`ml-auto text-xs font-semibold ${
            results && passed === goals.length ? "text-[#0B6B45] dark:text-[#3DDC97]" : "text-muted-foreground"
          }`}
        >
          {results ? `${passed} of ${goals.length} pass` : "Press Run to check"}
        </span>
        {action}
      </div>
      <ul className="space-y-2">
        {goals.map((goal, i) => {
          const r = results?.[i];
          const state = !r ? "not checked yet" : r.pass ? "passed" : "not passed";
          return (
            <li key={goal.id} className="flex items-start gap-2.5 rounded-[8px] border border-border bg-card p-2.5 text-sm">
              <span
                role="img"
                aria-label={state}
                className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ${
                  !r
                    ? "bg-muted text-muted-foreground"
                    : r.pass
                      ? "bg-[#DDF3E8] text-[#0B6B45] dark:bg-[#0E3326] dark:text-[#3DDC97]"
                      : "bg-red-500/15 text-red-700 dark:text-red-400"
                }`}
              >
                <UiIcon name={!r ? "clock" : r.pass ? "checkCircle" : "failCircle"} size={14} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="font-medium text-foreground">{goal.label}</span>
                {r && (
                  <span
                    className={`mt-0.5 block text-xs ${
                      r.pass ? "text-muted-foreground" : "text-red-700 dark:text-red-400"
                    }`}
                  >
                    {r.reason}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
