import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-client";

const fetchOrNotFound = vi.fn();
vi.mock("@/lib/api-server", () => ({ serverApiFetchOrNotFound: fetchOrNotFound }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));

const { serverApiFetchCourse } = await import("@/lib/course-fetch");

describe("serverApiFetchCourse", () => {
  it("sends someone who does not teach the course to the no-access page", async () => {
    fetchOrNotFound.mockRejectedValueOnce(new ApiError("You do not mentor this course.", 403, "NOT_COURSE_MENTOR"));
    await expect(serverApiFetchCourse("/x")).rejects.toThrow("redirect:/no-course-access");
  });

  it("leaves every other error to the error screen", async () => {
    const error = new ApiError("Boom", 500, "INTERNAL");
    fetchOrNotFound.mockRejectedValueOnce(error);
    await expect(serverApiFetchCourse("/x")).rejects.toBe(error);
  });
});
