import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { layoutScreen, overflowingText } from "@buildment/learning-ui/canvas/models/ui-specimen";
import { decideProgress, decideScore, SpecimenDecide, type DecideChoice } from "@buildment/learning-ui/canvas/primitives/specimen-decide";
import { WHY_TRUST_CASES, WHY_TRUST_DESIGNS, productFindWhyTrust } from "@buildment/learning-ui/canvas/product-find-why-trust/data";
import { productFindWhyThisMatch } from "@buildment/learning-ui/canvas/product-find-why-this-match/data";
import { productFindHowSure } from "@buildment/learning-ui/canvas/product-find-how-sure/data";
import { canvasRegistry } from "@buildment/learning-ui/canvas/registry";

describe("decide-and-reveal scoring", () => {
  it("scores each choice against the facts", () => {
    const r = decideScore(WHY_TRUST_CASES, ["take", "pass", "take", "pass"]);
    expect(r.right).toBe(4);
    expect(r.rows.map((x) => x.right)).toEqual([true, true, true, true]);
  });

  it("makes following the scores fail: take the three high scores, skip the low one", () => {
    // Scores in card order: 91, 86, 64, 85.
    const byScore: DecideChoice[] = ["take", "take", "pass", "take"];
    expect(decideScore(WHY_TRUST_CASES, byScore).right).toBe(1);
  });

  it("makes trusting every confident card a coin toss", () => {
    expect(decideScore(WHY_TRUST_CASES, ["take", "take", "take", "take"]).right).toBe(2);
  });

  it("runs the designs in order and reveals nothing until the last one is done", () => {
    expect(decideProgress(3, 4, [[], [], []])).toEqual({ design: 0, card: 0, done: false });
    expect(decideProgress(3, 4, [["take", "take", "pass", "take"], ["take"], []])).toEqual({ design: 1, card: 1, done: false });
    expect(decideProgress(3, 4, [["take", "take", "pass", "take"], ["take", "take", "take", "take"], ["take", "pass", "take", "pass"]]).done).toBe(true);
  });

  it("gives every case a neutral title, so names give nothing away", () => {
    for (const c of WHY_TRUST_CASES) expect(c.title.startsWith("Data structures")).toBe(true);
  });

  it("scores a partial run only on the cards decided so far", () => {
    expect(decideScore(WHY_TRUST_CASES, ["pass"]).rows).toHaveLength(1);
  });
});

describe("product-find canvases", () => {
  it("draws every card under every design with no text running out of its box", () => {
    for (const c of WHY_TRUST_CASES) {
      for (const d of WHY_TRUST_DESIGNS) {
        const screen = c.screens[d.id];
        expect(screen, `${c.id}/${d.id}`).toBeTruthy();
        expect(overflowingText(layoutScreen(screen)), `${c.id}/${d.id}`).toEqual([]);
      }
    }
  });

  it("keeps design labels short enough for one segmented row", () => {
    for (const d of WHY_TRUST_DESIGNS) expect(d.label.length).toBeLessThanOrEqual(10);
  });

  it("renders the first frame of each canvas on the server", () => {
    for (const spec of [productFindWhyTrust, productFindWhyThisMatch, productFindHowSure]) {
      if (spec.kind !== "custom") throw new Error("expected a custom canvas");
      const html = renderToString(createElement(spec.component, { title: spec.title, limits: spec.limits }));
      expect(html.length).toBeGreaterThan(500);
    }
    const html = renderToString(
      createElement(SpecimenDecide, { title: "t", limits: "l", need: "Need", designs: WHY_TRUST_DESIGNS, cases: WHY_TRUST_CASES, actions: ["Join", "Skip"] as const, hint: "h" }),
    );
    expect(html).toContain("card 1 of 4");
    expect(html).toContain("Join");
  });
});

describe("modules 7 to 9 canvases", () => {
  const slugs = Object.keys(canvasRegistry).filter((s) => /^product-(pattern|find|feedback)-/.test(s));

  it("registers at least the module 7 and 8.3 canvases", () => {
    expect(slugs.length).toBeGreaterThanOrEqual(17);
  });

  it("renders the first frame of every canvas on the server", () => {
    for (const slug of slugs) {
      const spec = (canvasRegistry as unknown as Record<string, { kind: string; component?: unknown; title: string; limits: string }>)[slug];
      expect(spec.kind, slug).toBe("custom");
      const html = renderToString(createElement(spec.component as never, { title: spec.title, limits: spec.limits }));
      expect(html.length, slug).toBeGreaterThan(300);
      expect(html, slug).not.toMatch(/[\u2013\u2014]/);
    }
  });
});
