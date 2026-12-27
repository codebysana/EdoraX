import { z } from "zod";
import { DATA_EXPORT_CATEGORIES } from "../shared/api/data-center.js";

export const dataExportBody = z.object({
  categories: z.array(z.enum(DATA_EXPORT_CATEGORIES)).min(1, "Choose at least one category."),
});
export const dataExportParams = z.object({ exportId: z.string().min(1).max(64) });
export const accountDeletionBody = z.object({
  password: z.string().max(200).optional(),
  confirmEmail: z.string().max(320).optional(),
  reason: z.string().max(500).optional(),
});
export const resolveDeletionParams = z.object({ requestId: z.string().min(1).max(64) });
export const resolveDeletionBody = z.object({
  status: z.enum(["COMPLETED", "REJECTED"]),
  /** What was erased or retained, or why it was rejected. Shown to the user. */
  note: z.string().trim().min(1, "Add a note.").max(500),
});
