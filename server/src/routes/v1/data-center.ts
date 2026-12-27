import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { userRateLimit } from "../../middlewares/rate-limit.js";
import { requireAdmin } from "../../middlewares/require-admin.js";
import { requireVerified } from "../../middlewares/require-verified.js";
import { validate, validateBody, validateParams } from "../../middlewares/validate.js";
import {
  cancelDeletion,
  DELETION_GRACE_DAYS,
  latestDeletionRequest,
  listPendingDeletions,
  requestDeletion,
  resolveDeletion,
} from "../../services/data-center/deletion.js";
import { EXPORT_LINK_DAYS, listExports, readExportFile, requestExport } from "../../services/data-center/exports.js";
import { prisma } from "../../db/prisma.js";
import type { DataCenterOverview } from "../../shared/api/data-center.js";
import { created, ok } from "../../utils/responses.js";
import {
  accountDeletionBody,
  dataExportBody,
  dataExportParams,
  resolveDeletionBody,
  resolveDeletionParams,
} from "../../validations/data-center.js";

// The Personal Data Center. Every learner route acts on `req.user.id` only; no user id is ever
// read from the request.
const router = Router();

router.use(authenticate, requireVerified);

router.get("/", async (req, res) => {
  const userId = req.user!.id;
  const [user, exports, deletion] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true, passwordHash: true } }),
    listExports(userId),
    latestDeletionRequest(userId),
  ]);
  const overview: DataCenterOverview = {
    exports,
    deletion,
    hasPassword: user.passwordHash !== null,
    email: user.email,
    exportLinkDays: EXPORT_LINK_DAYS,
    deletionGraceDays: DELETION_GRACE_DAYS,
  };
  ok(res, overview);
});

router.post("/exports", validateBody(dataExportBody), async (req, res) => {
  created(res, await requestExport(req.user!.id, req.body.categories));
});

router.get(
  "/exports/:exportId/download",
  userRateLimit({ scope: "data-export-download", max: 10 }),
  validateParams(dataExportParams),
  async (req, res) => {
    const file = await readExportFile(req.user!.id, req.params.exportId as string);
    res.set({
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${file.filename}"`,
      "Cache-Control": "private, no-store",
    });
    res.send(file.bytes);
  }
);

// Limits password guessing through this route.
const deletionLimit = userRateLimit({ scope: "account-deletion", max: 5, windowMs: 15 * 60_000 });
router.post("/deletion", deletionLimit, validateBody(accountDeletionBody), async (req, res) => {
  created(res, await requestDeletion(req.user!.id, req.body));
});
router.post("/deletion/cancel", async (req, res) => {
  ok(res, await cancelDeletion(req.user!.id));
});

router.get("/admin/deletions", requireAdmin, async (_req, res) => {
  ok(res, await listPendingDeletions());
});
router.post(
  "/admin/deletions/:requestId/resolve",
  requireAdmin,
  validate({ params: resolveDeletionParams, body: resolveDeletionBody }),
  async (req, res) => {
    ok(res, await resolveDeletion(req.user!, req.params.requestId as string, req.body));
  }
);

export default router;
