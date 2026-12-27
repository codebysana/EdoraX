"use client";

// A lab's solution, hidden behind a deliberate click so the learner attempts the
// problem first. Aligned with Edorax Paper + Cobalt surfaces and filled Iconify cues.

import { useState } from "react";
import { UiIcon } from "../../lab-ui";
import type { NetSolution } from "../types";
import type { PlanSpec } from "./plan";
import { checkPlan } from "./plan";

export function Reveal({ children, label }: { children: React.ReactNode; label: string }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <section className="rounded-[10px] border border-dashed border-border bg-card p-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <UiIcon name="solution" size={16} className="text-primary" />
          <p className="text-sm text-muted-foreground">Stuck, or finished and want to compare? Try solving it first.</p>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="ml-auto rounded-[7px] border border-border bg-card px-3 py-1.5 text-sm font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
          >
            {label}
          </button>
        </div>
      </section>
    );
  }
  return (
    <section
      className="rounded-[10px] border border-primary/35 bg-secondary/45 p-3.5"
      aria-label="Solution"
    >
      <div className="mb-2.5 flex items-center gap-2">
        <UiIcon name="solution" size={15} className="text-primary" />
        <h3 className="text-sm font-semibold text-foreground">Solution</h3>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="ml-auto text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
        >
          Hide
        </button>
      </div>
      {children}
    </section>
  );
}

export function FaultSolution({ solution, onApply }: { solution: NetSolution; onApply: () => void }) {
  return (
    <Reveal label="Show the solution">
      <p className="mb-3 text-sm text-foreground">{solution.summary}</p>
      <ol className="space-y-2.5">
        {(solution.steps ?? []).map((step, i) => (
          <li key={i} className="rounded-[8px] border border-border bg-card p-2.5 text-sm">
            <code className="rounded bg-[#0A0F2C] px-2 py-0.5 font-mono text-[12px] text-white">
              <span className="text-[#3DDC97]">{step.device}#</span> {step.command}
            </code>
            <p className="mt-1.5 text-muted-foreground">{step.why}</p>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={onApply}
        className="mt-3 inline-flex items-center gap-1.5 rounded-[7px] bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground hover:opacity-95"
      >
        <UiIcon name="play" size={13} />
        <span>Run these commands on the network</span>
      </button>
    </Reveal>
  );
}

export function PlanSolution({
  solution,
  plan,
  answers,
  onFill,
}: {
  solution: NetSolution;
  plan: PlanSpec;
  answers: Record<string, string>;
  onFill: () => void;
}) {
  const yours = checkPlan(plan, answers);
  return (
    <Reveal label="Show a solution">
      <p className="mb-3 text-sm text-foreground">{solution.summary}</p>
      <div className="overflow-x-auto rounded-[8px] border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-semibold">Group</th>
              <th className="px-3 py-2 font-semibold">Yours</th>
              <th className="px-3 py-2 font-semibold">Reference</th>
              <th className="px-3 py-2 font-semibold">Why</th>
            </tr>
          </thead>
          <tbody>
            {plan.needs.map((need, i) => {
              const mine = (answers[need.id] ?? "").trim();
              const theirs = solution.blocks?.[need.id];
              const same = mine === theirs?.block;
              const works = yours.needs[i].ok;
              return (
                <tr key={need.id} className="border-t border-border align-top">
                  <td className="px-3 py-2 font-medium">{need.label}</td>
                  <td className="px-3 py-2 font-mono text-[12px]">
                    {mine || <span className="text-muted-foreground">empty</span>}
                    {mine && (
                      <span
                        className={`block font-sans text-[11px] font-medium ${
                          works ? "text-[#0B6B45] dark:text-[#3DDC97]" : "text-red-700 dark:text-red-400"
                        }`}
                      >
                        {same ? "Matches reference" : works ? "Different, and it works" : "Does not work yet"}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 font-mono text-[12px] font-semibold">{theirs?.block}</td>
                  <td className="px-3 py-2 text-muted-foreground">{theirs?.why}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Other plans can pass too: any blocks that fit, align on size boundaries, and avoid overlap are valid.
      </p>
      <button
        type="button"
        onClick={onFill}
        className="mt-3 rounded-[7px] bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground hover:opacity-95"
      >
        Fill in this solution
      </button>
    </Reveal>
  );
}
