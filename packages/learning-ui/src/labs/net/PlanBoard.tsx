"use client";

// Plan mode: one parent block drawn as an address line, one input per group.
// Each block the learner writes is drawn on the line where it really sits, so
// a gap, an overlap or a block outside the parent is visible before the
// checks say so.

import { useMemo, useState } from "react";
import type { NetSolution } from "../types";
import { PlanSolution } from "./NetSolution";
import type { PlanSpec } from "./plan";
import { BOARD_CSS } from "../board-style";
import { blockRange, checkPlan } from "./plan";
import type { Cidr } from "./ip";
import { networkOf, parseCidr, usableHosts } from "./ip";

const TONES = ["bg-[#2434E0]", "bg-amber-600", "bg-emerald-600", "bg-sky-600", "bg-rose-600", "bg-teal-600", "bg-slate-600", "bg-orange-600"];

interface PlanSnapshot {
  version: 1;
  kind: "net-plan";
  answers: Record<string, string>;
}

function parsePlanSnapshot(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object") return {};
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1 || obj.kind !== "net-plan" || !obj.answers || typeof obj.answers !== "object" || Array.isArray(obj.answers)) {
    return {};
  }
  const clean: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj.answers as Record<string, unknown>)) {
    if (typeof value === "string" && value.length <= 64) clean[key] = value;
  }
  return clean;
}

export interface PlanBoardResult {
  passed: number;
  total: number;
  allPass: boolean;
  designSnapshot: PlanSnapshot;
}

export function PlanBoard({
  plan,
  solution,
  initialSnapshot,
  onResult,
}: {
  plan: PlanSpec;
  solution?: NetSolution;
  initialSnapshot?: unknown;
  onResult?: (result: PlanBoardResult) => void;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>(() => parsePlanSnapshot(initialSnapshot));
  const parent = parseCidr(plan.parent) as Cidr;
  const size = 2 ** (32 - parent.prefix);
  const start = networkOf(parent);
  const result = useMemo(() => checkPlan(plan, answers), [plan, answers]);

  function updateAnswers(next: Record<string, string>) {
    setAnswers(next);
    if (!onResult || plan.needs.length === 0) return;
    const checked = checkPlan(plan, next);
    const passed = checked.needs.filter((n) => n.ok).length;
    onResult({
      passed,
      total: plan.needs.length,
      allPass: checked.allPass,
      designSnapshot: { version: 1, kind: "net-plan", answers: next },
    });
  }

  return (
    <div className="lab-board not-prose @container my-6 overflow-hidden rounded-[10px] border border-border bg-card text-foreground">
      <style>{BOARD_CSS}</style>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/35 px-3.5 py-2.5 sm:px-4">
        <div className="flex items-center gap-2.5">
          <span className="rounded-[5px] border border-border bg-card px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
            Address plan
          </span>
          <span className="lab-mono text-[12px] font-semibold text-foreground">{plan.parent}</span>
        </div>
        <span className="lab-mono text-[11.5px] text-muted-foreground">
          {result.free} of {size} free
        </span>
      </header>
      <div className="space-y-3 p-3.5">
        <section className="rounded-[8px] border border-border bg-muted/25 p-3" aria-label="Address line">
        <div className="mb-1 flex justify-between font-mono text-[11px] text-muted-foreground">
          <span>{plan.parent}</span>
          <span>{size} addresses</span>
        </div>
        <div className="relative h-9 overflow-hidden rounded-lg bg-muted">
          {plan.needs.map((need, i) => {
            const r = result.needs[i];
            if (!r.block) return null;
            const from = networkOf(r.block) - start;
            const width = 2 ** (32 - r.block.prefix);
            if (from < 0 || from >= size) return null;
            return (
              <div
                key={need.id}
                title={`${need.label}: ${blockRange(r.block)}`}
                className={`absolute top-0 h-full border-x border-background/70 ${TONES[i % TONES.length]} ${r.ok ? "opacity-90" : "opacity-70 ring-2 ring-inset ring-red-600 dark:ring-red-400"}`}
                style={{ left: `${(from / size) * 100}%`, width: `${Math.min(width, size - from) / size * 100}%` }}
              >
                <span className="block truncate px-1 pt-2 text-[10px] font-semibold text-white">{need.label}</span>
              </div>
            );
          })}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{result.free} addresses still free.</p>
      </section>
      {result.allPass && (
        <div role="status" className="rounded-xl border border-emerald-500 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
          Every group fits, inside {plan.parent}, with no overlaps.
        </div>
      )}
      <ul className="grid gap-2 sm:grid-cols-2">
        {plan.needs.map((need, i) => {
          const r = result.needs[i];
          const typed = (answers[need.id] ?? "").trim().length > 0;
          return (
            <li key={need.id} className="rounded-xl border border-border bg-card p-3">
              <div className="mb-1 flex items-center gap-2">
                <span className={`size-3 rounded-full ${TONES[i % TONES.length]}`} />
                <span className="text-sm font-semibold">{need.label}</span>
                <span className="ml-auto text-xs text-muted-foreground">{need.hosts} devices</span>
              </div>
              <input
                value={answers[need.id] ?? ""}
                onChange={(e) => updateAnswers({ ...answers, [need.id]: e.target.value })}
                placeholder="for example 10.20.0.0/26"
                spellCheck={false}
                aria-label={`Block for ${need.label}`}
                className="w-full rounded-lg border border-border bg-background px-2 py-1 font-mono text-sm"
              />
              {typed && r.block && r.ok && (
                <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">
                  {blockRange(r.block)}, {usableHosts(r.block.prefix)} usable. Fits.
                </p>
              )}
              {typed && !r.ok && (
                <ul className="mt-1 space-y-0.5 text-xs text-red-700 dark:text-red-400">
                  {r.problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}
              {!typed && <p className="mt-1 text-xs text-muted-foreground">Write the block as address/prefix.</p>}
            </li>
          );
        })}
      </ul>
      {solution?.blocks && (
        <PlanSolution
          solution={solution}
          plan={plan}
          answers={answers}
          onFill={() => updateAnswers(Object.fromEntries(Object.entries(solution.blocks ?? {}).map(([id, b]) => [id, b.block])))}
        />
      )}
      </div>
    </div>
  );
}
