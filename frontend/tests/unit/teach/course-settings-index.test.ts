import { describe, expect, it } from "vitest";
import {
  SETTINGS_GROUPS,
  resolveSettingsGroup,
  searchSettingsIndex,
} from "@/lib/course-settings-index";

describe("course-settings-index", () => {
  it("exposes all 5 fixed intent-led groups", () => {
    expect(SETTINGS_GROUPS.map((g) => g.id)).toEqual([
      "details",
      "experience",
      "assessment",
      "pricing",
      "people",
    ]);
  });

  it("maps current and legacy hash anchors cleanly", () => {
    expect(resolveSettingsGroup("")).toBe("details");
    expect(resolveSettingsGroup("#course-details")).toBe("details");
    expect(resolveSettingsGroup("learning")).toBe("experience");
    expect(resolveSettingsGroup("#certificate")).toBe("experience");
    expect(resolveSettingsGroup("integrity")).toBe("assessment");
    expect(resolveSettingsGroup("#quiz-integrity")).toBe("assessment");
    expect(resolveSettingsGroup("#ai-grading")).toBe("assessment");
    expect(resolveSettingsGroup("#course-coupons")).toBe("pricing");
    expect(resolveSettingsGroup("#course-team")).toBe("people");
    expect(resolveSettingsGroup("#unknown-hash")).toBe("details");
  });

  it("finds every key control by plain name or synonym", () => {
    expect(searchSettingsIndex("coupon").map((e) => e.id)).toContain("discount-coupons");
    expect(searchSettingsIndex("camera").map((e) => e.id)).toContain("quiz-integrity");
    expect(searchSettingsIndex("certificate").map((e) => e.id)).toContain("certificate-design");
    expect(searchSettingsIndex("transfer").map((e) => e.id)).toContain("transfer-ownership");
    expect(searchSettingsIndex("delete").map((e) => e.id)).toContain("archive-delete");
    expect(searchSettingsIndex("zip").map((e) => e.id)).toContain("zip-update");
    expect(searchSettingsIndex("   ")).toEqual([]);
  });
});
