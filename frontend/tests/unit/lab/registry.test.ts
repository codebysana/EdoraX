import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { LAB_CHECK_COUNTS, LAB_SLUGS } from "@/shared/lab/slugs";
import { getLabSpec, labRegistry } from "@buildment/learning-ui/labs/registry";
import { validateLabSpec } from "@buildment/learning-ui/labs/types";

const LAB_DIR = resolve(process.cwd(), "../packages/learning-ui/src/labs");

describe("lab registry", () => {
  it("has keys exactly equal to LAB_SLUGS", () => {
    expect(Object.keys(labRegistry).sort()).toEqual([...LAB_SLUGS].sort());
  });

  it("returns null for non-slugs including prototype keys", () => {
    expect(getLabSpec("__proto__")).toBeNull();
    expect(getLabSpec("constructor")).toBeNull();
    expect(getLabSpec("not-a-lab")).toBeNull();
  });

  it("resolves every registered slug to its spec", () => {
    for (const slug of LAB_SLUGS) {
      expect(getLabSpec(slug)).toBe(labRegistry[slug]);
    }
  });

  it("keeps LAB_CHECK_COUNTS identical to what each board scores", () => {
    // The server validates saved progress against LAB_CHECK_COUNTS, so the
    // counts must match the totals the boards report: challenge checks (or
    // the four target checks) for HLD, checks / plan needs / build goals
    // for net labs.
    for (const slug of LAB_SLUGS) {
      const spec = labRegistry[slug];
      let scored: number;
      if (spec.family === "hld") scored = spec.challenge ? spec.challenge.checks.length : 4;
      else if (spec.family === "net" && spec.mode === "plan") scored = spec.plan?.needs.length ?? 0;
      else if (spec.family === "net" && spec.mode === "build") scored = spec.goals?.length ?? 0;
      else if (spec.family === "net") scored = spec.checks?.length ?? 0;
      else scored = 0;
      expect(LAB_CHECK_COUNTS[slug], slug).toBe(scored);
    }
  });

  it("registers only valid specs, each with a spec.md", () => {
    for (const slug of LAB_SLUGS) {
      expect(validateLabSpec(labRegistry[slug])).toEqual([]);
      expect(existsSync(resolve(LAB_DIR, slug, "spec.md"))).toBe(true);
    }
  });
});
