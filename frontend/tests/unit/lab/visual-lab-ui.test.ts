import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CheckSlot, Glyph, KIND_BRAND_ICON, NodeCard, TOUCH_CSS, UiIcon, loadPercent, loadState } from "@buildment/learning-ui/lab-ui";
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

describe("offline Iconify icons and actionable Fix diagnostics", () => {
  it("renders offline SVG icons for generic roles and AWS emblems without external icon CDN URLs", () => {
    const iconHtml = renderToStaticMarkup(
      createElement(
        "div",
        null,
        createElement(Glyph, { role: "database", size: 22 }),
        createElement(Glyph, { role: "database", size: 22, brand: KIND_BRAND_ICON.database }),
        createElement(UiIcon, { name: "run", size: 16 }),
        createElement(UiIcon, { name: "compare", size: 16 }),
      ),
    );
    expect(iconHtml).toContain("<svg");
    expect(iconHtml).not.toContain("api.iconify.design");
    expect(iconHtml).not.toContain("cdn.jsdelivr");
  });

  it("renders Fix guidance and Show on board button for failed checks", () => {
    const checkHtml = renderToStaticMarkup(
      createElement(CheckSlot, {
        revealed: true,
        onShow: noop,
        check: {
          id: "p99",
          label: "Tail latency under 200 ms",
          pass: false,
          measured: "340 ms",
          target: "p99 < 200 ms",
          reason: "Add a cache ahead of the database to absorb read bursts.",
        },
      }),
    );
    expect(checkHtml).toContain("Fix:");
    expect(checkHtml).toContain("Show on board");
    expect(checkHtml).toContain("Tail latency under 200 ms");
  });

  it("tucks the board guide and link legend inside an info button by default", () => {
    const html = page("hld-m4-three-tiers");
    expect(html).toContain('aria-label="Board guide and link colours"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("≤ $4.50");
  });
});
