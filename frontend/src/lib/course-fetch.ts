import "server-only";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api-client";
import { serverApiFetchOrNotFound, type ServerApiRequestInit } from "@/lib/api-server";

/**
 * For the teaching pages of one course. The API refuses someone who does not
 * teach it, and a thrown refusal would reach the "server unavailable" screen.
 */
export async function serverApiFetchCourse<T>(path: string, init: ServerApiRequestInit = {}): Promise<T> {
  try {
    return await serverApiFetchOrNotFound<T>(path, init);
  } catch (error) {
    if (error instanceof ApiError && error.code === "NOT_COURSE_MENTOR") redirect("/no-course-access");
    throw error;
  }
}
