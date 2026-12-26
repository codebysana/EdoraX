import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LEARN_AREAS } from "@/lib/learn-areas";
import { LEARN_TABS, PHONE_LEARN_HREF, activeLearnTab, showLearnTabs } from "@/lib/learn-tabs";
import { LearnerBreadcrumb } from "../../../../packages/learning-ui/src/components/learn/learner-breadcrumb";

describe("the Learn tabs on a phone", () => {
  it("opens the learner's own courses from the Learn button", () => {
    expect(PHONE_LEARN_HREF).toBe("/my-courses");
    expect(LEARN_TABS[0]).toMatchObject({ label: "My learning", href: PHONE_LEARN_HREF });
  });

  it("puts all courses and labs next, and leaves out no open area", () => {
    expect(LEARN_TABS.slice(1, 3).map((tab) => tab.href)).toEqual(["/catalog", "/labs"]);
    const openAreas = LEARN_AREAS.filter((area) => area.status !== "coming-soon").map((area) => area.href);
    expect(LEARN_TABS.map((tab) => tab.href).sort()).toEqual(["/my-courses", ...openAreas].sort());
  });

  it("marks one tab as current", () => {
    expect(activeLearnTab("/my-courses")?.label).toBe("My learning");
    expect(activeLearnTab("/catalog")?.label).toBe("All courses");
    expect(activeLearnTab("/labs")?.label).toBe("Labs");
    expect(activeLearnTab("/learn")).toBeNull();
  });

  it("shows on the main page of each area and on the hub", () => {
    for (const path of ["/learn", ...LEARN_TABS.map((tab) => tab.href)]) expect(showLearnTabs(path), path).toBe(true);
  });

  it("stays away from labs, course pages and the rest of the workspace", () => {
    for (const path of ["/labs/visual/hld-visual-chat", "/labs/linux", "/catalog/networking", "/audiobooks/a-book", "/dashboard", "/progress"])
      expect(showLearnTabs(path), path).toBe(false);
  });
});

describe("the link back from a course", () => {
  it("goes to the learner's courses, not the dashboard", () => {
    const html = renderToStaticMarkup(createElement(LearnerBreadcrumb, { courseSlug: "networking", courseTitle: "Networking" }));
    expect(html).toContain('href="/my-courses"');
    expect(html).toContain("My learning");
    expect(html).not.toContain("/dashboard");
  });
});
