import { describe, expect, it } from "vitest";
import { resolveCourseReturnTarget, withCourseReturn } from "@/lib/course-return-link";

describe("resolveCourseReturnTarget", () => {
  it("defaults to course All learners when origin is missing or unknown", () => {
    expect(resolveCourseReturnTarget("aws-course")).toEqual({
      origin: "mentees",
      href: "/courses/aws-course/mentees",
      label: "All learners",
      section: "Learners",
    });

    expect(resolveCourseReturnTarget("aws-course", "https://evil.example")).toEqual({
      origin: "mentees",
      href: "/courses/aws-course/mentees",
      label: "All learners",
      section: "Learners",
    });
  });

  it("maps each allowlisted section back to the exact origin page", () => {
    expect(resolveCourseReturnTarget("my-course", "reports")).toEqual({
      origin: "reports",
      href: "/courses/my-course/reports",
      label: "Overview",
      section: "Insights",
    });
    expect(resolveCourseReturnTarget("my-course", "activity")).toEqual({
      origin: "activity",
      href: "/courses/my-course/activity",
      label: "Daily activity",
      section: "Insights",
    });
    expect(resolveCourseReturnTarget("my-course", "diagnostics")).toEqual({
      origin: "diagnostics",
      href: "/courses/my-course/diagnostics",
      label: "Where learners struggle",
      section: "Insights",
    });
    expect(resolveCourseReturnTarget("my-course", "integrity")).toEqual({
      origin: "integrity",
      href: "/courses/my-course/mentees",
      label: "All learners",
      section: "Learners",
    });
    expect(resolveCourseReturnTarget("my-course", ["learners", "reports"])).toEqual({
      origin: "learners",
      href: "/learners",
      label: "All learners",
      section: "Workspace",
    });
  });

  it("encodes course slugs safely and appends from query params", () => {
    expect(resolveCourseReturnTarget("course with spaces", "reports").href).toBe(
      "/courses/course%20with%20spaces/reports"
    );
    expect(withCourseReturn("/courses/demo/mentees/e1", "reports")).toBe("/courses/demo/mentees/e1?from=reports");
    expect(withCourseReturn("/courses/demo/mentees/e1?tab=integrity", "integrity")).toBe(
      "/courses/demo/mentees/e1?tab=integrity&from=integrity"
    );
  });
});
