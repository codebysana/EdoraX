import { z } from "zod";
import { params } from "./common.js";

export const respondParams = params("blockId");

// preview=true: the instructor course preview, which shows the newest lessons.
export const blockStateQuery = z.object({ preview: z.enum(["true", "false"]).optional() });

// The payload shape depends on the block type; the service parses it with the
// block's own schema in src/shared. Here we only insist on an object.
export const respondBody = z.record(z.string(), z.unknown());
