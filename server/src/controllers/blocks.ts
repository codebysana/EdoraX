import type { Request, Response } from "express";
import { ok } from "../utils/responses.js";
import { submitBlockResponse } from "../services/blocks/respond.js";
import { tryBlock } from "../services/blocks/try.js";
import { loadBlockState } from "../services/blocks/state.js";

// POST /api/v1/blocks/:blockId/respond
export async function respond(req: Request, res: Response) {
  const result = await submitBlockResponse({
    blockId: req.params.blockId as string,
    user: req.user,
    payload: req.body as Record<string, unknown>,
  });
  ok(res, result);
}

// POST /api/v1/blocks/:blockId/try
export async function tryIt(req: Request, res: Response) {
  ok(res, await tryBlock(req.params.blockId as string, req.body as Record<string, unknown>));
}

// GET /api/v1/blocks/:blockId/state (?preview=true from the instructor course preview)
export async function state(req: Request, res: Response) {
  ok(res, await loadBlockState(req.params.blockId as string, req.user, { preview: req.query.preview === "true" }));
}
