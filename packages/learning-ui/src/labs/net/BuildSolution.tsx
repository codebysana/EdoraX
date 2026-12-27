"use client";

import { UiIcon } from "../../lab-ui";
import type { NetSolution } from "../types";
import { Reveal } from "./NetSolution";

export function BuildSolutionPanel({ solution, onLoad }: { solution: NetSolution; onLoad: () => void }) {
  const build = solution.build;
  if (!build) return null;
  return (
    <Reveal label="Show a solution">
      <p className="mb-3 text-sm text-foreground">{solution.summary}</p>
      <ol className="list-decimal space-y-2 pl-5">
        {build.steps.map((step, i) => (
          <li key={i} className="text-sm text-foreground">
            {step.text}
            <p className="mt-0.5 text-muted-foreground">{step.why}</p>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={onLoad}
        className="mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-[7px] bg-primary px-3.5 py-1.5 text-sm font-semibold text-primary-foreground hover:opacity-95"
      >
        <UiIcon name="copy" size={14} />
        <span>Put this on the canvas</span>
      </button>
    </Reveal>
  );
}
