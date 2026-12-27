import "server-only";
import { ApiError } from "@/lib/api-client";
import { serverApiFetch } from "@/lib/api-server";
import type { VisualLabAccess, VisualLabProgressDetail, VisualLabProgressSummary } from "@/shared/api/visual-labs";

function accessFromError(error: unknown): VisualLabAccess {
  if (error instanceof ApiError && error.status === 401) return "guest";
  if (error instanceof ApiError && error.status === 403) return "unverified";
  return "unavailable";
}

/** Saved visual lab progress per slug for the signed-in learner. Empty for visitors or when the API is unreachable. */
export async function loadVisualLabProgress(): Promise<Record<string, VisualLabProgressSummary>> {
  try {
    return (await serverApiFetch<{ progress: Record<string, VisualLabProgressSummary> }>("/api/v1/visual-labs/progress")).progress;
  } catch {
    return {};
  }
}

/**
 * Saved progress and design snapshot for one visual lab, plus whether this
 * visitor can save at all. The lab stays playable in every state.
 */
export async function loadVisualLabDetail(
  slug: string
): Promise<{ access: VisualLabAccess; progress: VisualLabProgressDetail | null }> {
  try {
    const data = await serverApiFetch<{ progress: VisualLabProgressDetail | null }>(
      `/api/v1/visual-labs/progress/${encodeURIComponent(slug)}`
    );
    return { access: "signed-in", progress: data.progress };
  } catch (error) {
    return { access: accessFromError(error), progress: null };
  }
}
