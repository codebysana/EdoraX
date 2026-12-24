import "server-only";
import { cache } from "react";
import type { BlockState } from "@/shared/api/blocks";
import { ApiError } from "@/lib/api-client";
import { serverApiFetch } from "@/lib/api-server";
import { getSessionUser } from "@/server/auth/session";

// One value per page request. The blocks are rendered from compiled MDX, so the page has no props of
// its own to hand them.
const previewRequest = cache(() => ({ on: false }));

/** The instructor course preview calls this before it renders a lesson: see `preview` in the API's loadBlockState. */
export function showNewestBlocks() {
  previewRequest().on = true;
}

/**
 * Block server components render inside compiled MDX and fetch their own
 * client-safe config plus the visitor's latest answer from the API. Returns null
 * when the block is unknown, archived or of another type so the caller can show
 * its pending card — the same behaviour the old direct database lookup had.
 */
export async function fetchBlockState<K extends BlockState["type"]>(
  blockId: string,
  type: K
): Promise<Extract<BlockState, { type: K }> | null> {
  try {
    // Every visitor without a session gets the same answer, so it is kept for a few minutes.
    const visitor = !(await getSessionUser());
    const query = !visitor && previewRequest().on ? "?preview=true" : "";
    const state = await serverApiFetch<BlockState>(`/api/v1/blocks/${encodeURIComponent(blockId)}/state${query}`, visitor ? { token: null, revalidate: 300 } : {});
    return state.type === type ? (state as Extract<BlockState, { type: K }>) : null;
  } catch (error) {
    if (error instanceof ApiError && error.status < 500) return null;
    throw error;
  }
}
