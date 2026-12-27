import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Lab } from "@buildment/learning-ui/labs/Lab";
import { hldM4ThreeTiers } from "@buildment/learning-ui/labs/hld-m4-three-tiers/data";

describe("course lab launcher", () => {
  it("renders a task checklist card and keeps the large board unmounted until started", () => {
    const html = renderToStaticMarkup(createElement(Lab, { spec: hldM4ThreeTiers, courseMode: true }));

    expect(html).toContain("Lab task");
    expect(html).toContain("Checks to pass");
    expect(html).toContain("Start task");
    expect(html).toContain("0 / 4 checks");
    expect(html).toContain("10,000 req/s");
    expect(html).toContain("p99 ≤ 200 ms");
    expect(html).not.toContain('data-testid="run-button"');
    expect(html).not.toContain('data-testid="fullscreen-button"');
  });
});
