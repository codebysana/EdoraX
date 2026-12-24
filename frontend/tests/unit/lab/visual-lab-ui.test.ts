import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NodeCard, TOUCH_CSS, loadPercent, loadState } from "@buildment/learning-ui/lab-ui";
import { Lab } from "@buildment/learning-ui/labs/Lab";
import { SettingsDrawer } from "@buildment/learning-ui/labs/SettingsDrawer";
import { labRegistry } from "@buildment/learning-ui/labs/registry";
import type { TierLoad } from "@buildment/learning-ui/labs/tiered-architecture";
import Loading from "@/app/(learn)/(catalog)/labs/visual/[slug]/loading";

const slugs = Object.keys(labRegistry);
const page = (slug: string) => renderToStaticMarkup(createElement(Lab, { slug, pageTitle: true }));
const noop = () => undefined;

describe("how a load is put into words", () => {
  it.each([
    [0.5, "ok", ""],
    [0.7, "warm", "GETTING BUSY"],
    [0.9, "hot", "NEARLY FULL"],
    [1, "hot", "NEARLY FULL"],
    [1.004, "over", "OVERLOADED"],
    [1.25, "over", "OVERLOADED"],
    [1.88, "over", "OVERLOADED"],
  ])("%s is %s", (load, key, tag) => {
    expect(loadState(load)).toMatchObject({ key, tag });
  });

  it("never shows 100% for a part that is over its limit, nor more than 100% for one that is not", () => {
    expect(loadPercent(1.004)).toBe(101);
    expect(loadPercent(0.999)).toBe(100);
    expect(loadPercent(1 + 1e-12)).toBe(100);
    expect(loadPercent(1.88)).toBe(188);
  });

  it("labels the part on the board", () => {
    const card = (load: number, lost = false) =>
      renderToStaticMarkup(createElement(NodeCard, { name: "Database", subtitle: "", role: "database", color: "red", load, lost }));
    expect(card(1.88)).toContain("OVERLOADED");
    expect(card(1.88)).toContain("188%");
    expect(card(1.88)).not.toMatch(/nearly full/i);
    expect(card(0.96)).toContain("NEARLY FULL");
    // The machines that are left do not cover for the lost one when they are overloaded.
    expect(card(1.25, true)).not.toContain("OTHERS COVER");
    expect(card(0.95, true)).toContain("OTHERS COVER");
  });

  it("says the same in the settings", () => {
    const drawer = (utilisation: number, managed = false) => {
      const tier = { id: "db", kind: "database", capacity: 100, utilisation, reachable: true, managed, units: 1, cost: 1, waitMs: 0 } as unknown as TierLoad;
      return renderToStaticMarkup(createElement(SettingsDrawer, { id: "db", kind: "database", cfg: {}, tier, onChange: noop, onToggleDown: noop, onRemove: noop }));
    };
    expect(drawer(1.26)).toContain("Overloaded:");
    expect(drawer(1.26)).toContain("126%");
    expect(drawer(0.95)).toContain("Nearly full:");
    expect(drawer(1.26, true)).not.toContain("Overloaded:");
  });
});

describe("instructions for touch", () => {
  it("splits the devices with no gap and no overlap", () => {
    expect(TOUCH_CSS).toContain("@media (pointer: coarse), (max-width: 639.98px)");
    expect(TOUCH_CSS).toContain("@media (min-width: 640px) and (pointer: fine), (min-width: 640px) and (pointer: none)");
  });

  it.each(slugs)("%s never asks a touch device to hover or press Delete", (slug) => {
    const text = page(slug)
      .replace(/<style>[\s\S]*?<\/style>/g, "")
      // React Flow's own hidden key help: the board replaces it (ariaLabelConfig) once it runs.
      .replace(/<div id="react-flow__(node|edge)-desc-[^>]*>[^<]*<\/div>/g, "")
      .replace(/<(span|p) class="lab-mouse-only[^"]*"[^>]*>[\s\S]*?<\/\1>/g, "")
      .replace(/<[^>]+>/g, " ");
    expect(text).not.toMatch(/\bhover\b|\bpress(ing)? (Delete|Escape|Esc)\b/i);
  });

  it("tells each device how to remove a part", () => {
    const html = page("hld-m4-three-tiers");
    expect(html).toContain('<span class="lab-mouse-only">click a part or link, then press Delete or the Remove button</span>');
    expect(html).toContain('<span class="lab-touch-only">tap a part or link, then tap Remove</span>');
  });
});

describe("headings of a visual lab page", () => {
  it.each(slugs)("%s has one h1, its title, and skips no level", (slug) => {
    const html = page(slug);
    const levels = [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
    expect(levels[0]).toBe(1);
    expect(levels.filter((l) => l === 1)).toHaveLength(1);
    levels.forEach((level, i) => expect(level - (levels[i - 1] ?? 0)).toBeLessThanOrEqual(1));
    const title = renderToStaticMarkup(createElement("i", null, labRegistry[slug as keyof typeof labRegistry]!.title)).slice(3, -4);
    expect(html).toMatch(/<h1[^>]*>/);
    expect(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)![1]).toBe(title);
  });

  it("adds no h1 inside a chapter", () => {
    expect(renderToStaticMarkup(createElement(Lab, { slug: "hld-m4-three-tiers" }))).not.toContain("<h1");
  });
});

describe("the placeholder of a visual lab page", () => {
  it("has the back link and the columns of the board", () => {
    const html = renderToStaticMarkup(createElement(Loading));
    expect(html).toContain('href="/labs/visual"');
    expect(html).toContain("Loading the lab");
    const columns = "@6xl:grid-cols-[224px_minmax(420px,1fr)_370px]";
    expect(html).toContain(columns);
    expect(page("hld-m4-three-tiers")).toContain(columns);
  });
});
