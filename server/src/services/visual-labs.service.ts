import { prisma } from "../db/prisma.js";
import { Prisma } from "../generated/prisma/index.js";
import type {
  SaveVisualLabProgressBody,
  SaveVisualLabProgressResponse,
  VisualLabProgressDetail,
  VisualLabProgressSummary,
  VisualLabXpReason,
} from "../shared/api/visual-labs.js";
import { VISUAL_LAB_SNAPSHOT_MAX_BYTES } from "../shared/api/visual-labs.js";
import { xpKeys } from "../shared/gamification/xp.js";
import { isLabSlug, labCheckCount } from "../shared/lab/slugs.js";
import { BadRequestError, NotFoundError } from "../utils/errors.js";
import { gamificationFeatures } from "./gamification/flags.js";
import { awardXp } from "./gamification/xp.js";

type SummaryRow = {
  labSlug: string;
  passed: boolean;
  checksPassed: number;
  checksTotal: number;
  passedAt: Date | null;
  updatedAt: Date;
};

type DetailRow = SummaryRow & {
  designSnapshot: Prisma.JsonValue | null;
};

function toSummary(row: SummaryRow): VisualLabProgressSummary {
  return {
    labSlug: row.labSlug,
    passed: row.passed,
    checksPassed: row.checksPassed,
    checksTotal: row.checksTotal,
    passedAt: row.passedAt ? row.passedAt.toISOString() : null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toDetail(row: DetailRow): VisualLabProgressDetail {
  return {
    ...toSummary(row),
    designSnapshot: row.designSnapshot ?? null,
  };
}

/** Progress summary for every visual lab the learner has attempted, keyed by slug. */
export async function listVisualLabProgress(userId: string): Promise<Record<string, VisualLabProgressSummary>> {
  const rows = await prisma.visualLabProgress.findMany({
    where: { userId },
    select: {
      labSlug: true,
      passed: true,
      checksPassed: true,
      checksTotal: true,
      passedAt: true,
      updatedAt: true,
    },
  });
  return Object.fromEntries(rows.map((row) => [row.labSlug, toSummary(row)]));
}

/** Saved progress and design snapshot for one visual lab, or null when never attempted. */
export async function getVisualLabProgress(userId: string, slug: string): Promise<VisualLabProgressDetail | null> {
  if (!isLabSlug(slug)) {
    throw new NotFoundError("Unknown visual lab");
  }
  const row = await prisma.visualLabProgress.findUnique({
    where: { userId_labSlug: { userId, labSlug: slug } },
    select: {
      labSlug: true,
      passed: true,
      checksPassed: true,
      checksTotal: true,
      designSnapshot: true,
      passedAt: true,
      updatedAt: true,
    },
  });
  return row ? toDetail(row) : null;
}

/**
 * Records a visual lab check run and optional design snapshot.
 *
 * The check total is validated against the lab's real check count and the
 * pass is derived server-side (every check passed), never taken from the
 * client's `passed` flag — a made-up 1/1 cannot mint a badge or XP. The
 * checks themselves still run in the browser, so this bounds the claim to
 * the lab's real shape rather than re-verifying the design.
 *
 * Passing status and the best checksPassed are sticky once earned so later
 * experiments never wipe a completed badge or best progress, and a worse
 * rerun does not replace the snapshot that passed. First pass awards XP
 * once through the existing XP ledger; xpReason says why when it does not.
 */
export async function saveVisualLabProgress(
  userId: string,
  slug: string,
  input: SaveVisualLabProgressBody
): Promise<SaveVisualLabProgressResponse> {
  if (!isLabSlug(slug)) {
    throw new BadRequestError("Unknown visual lab");
  }
  const checksTotal = labCheckCount(slug);
  if (input.checksTotal !== checksTotal) {
    throw new BadRequestError(`This lab has ${checksTotal} checks, not ${input.checksTotal}.`);
  }
  if (input.designSnapshot !== undefined && input.designSnapshot !== null) {
    const encoded = JSON.stringify(input.designSnapshot);
    if (encoded === undefined || Buffer.byteLength(encoded, "utf8") > VISUAL_LAB_SNAPSHOT_MAX_BYTES) {
      throw new BadRequestError("Design snapshot is too large");
    }
  }

  const nowPassed = checksTotal > 0 && input.checksPassed >= checksTotal;
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const existing = await tx.visualLabProgress.findUnique({
      where: { userId_labSlug: { userId, labSlug: slug } },
      select: {
        passed: true,
        checksPassed: true,
        checksTotal: true,
        designSnapshot: true,
        passedAt: true,
      },
    });

    const passed = Boolean(existing?.passed || nowPassed);
    const passedAt = existing?.passedAt ?? (nowPassed ? now : null);
    // Best progress wins: a worse rerun never lowers the recorded checks.
    const checksPassed = Math.max(existing?.checksPassed ?? 0, Math.min(input.checksPassed, checksTotal));

    // Keep the design that passed: only a passing run (or a lab not yet
    // passed) replaces the snapshot.
    const keepPassedSnapshot = Boolean(existing?.passed && !nowPassed && existing.designSnapshot !== null);
    const snapshotCreate: Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput | undefined =
      keepPassedSnapshot || input.designSnapshot === undefined
        ? undefined
        : input.designSnapshot === null
          ? Prisma.DbNull
          : (input.designSnapshot as Prisma.InputJsonValue);

    const row = await tx.visualLabProgress.upsert({
      where: { userId_labSlug: { userId, labSlug: slug } },
      create: {
        userId,
        labSlug: slug,
        passed,
        checksPassed,
        checksTotal,
        passedAt,
        ...(snapshotCreate !== undefined ? { designSnapshot: snapshotCreate } : {}),
      },
      update: {
        passed,
        checksPassed,
        checksTotal,
        passedAt,
        ...(snapshotCreate !== undefined ? { designSnapshot: snapshotCreate } : {}),
      },
      select: {
        labSlug: true,
        passed: true,
        checksPassed: true,
        checksTotal: true,
        designSnapshot: true,
        passedAt: true,
        updatedAt: true,
      },
    });

    const xpAwarded = nowPassed
      ? await awardXp(tx, {
          userId,
          enrollmentId: null,
          courseId: null,
          source: "visual_lab_passed",
          sourceKey: xpKeys.visualLab(slug),
          at: now,
        })
      : 0;

    let xpReason: VisualLabXpReason;
    if (xpAwarded > 0) {
      xpReason = "awarded";
    } else if (!nowPassed) {
      xpReason = "not_passed";
    } else if (!gamificationFeatures().xp) {
      xpReason = "xp_disabled";
    } else {
      // Passed but no XP landed: either the ledger already has this lab, or
      // the enrollment gate withheld it. Say which, never stay silent.
      const [alreadyAwarded, liveEnrollment] = await Promise.all([
        tx.xpEntry.findFirst({
          where: { userId, sourceKey: xpKeys.visualLab(slug) },
          select: { id: true },
        }),
        tx.enrollment.findFirst({
          where: {
            userId,
            status: { not: "DROPPED" },
            lifecycle: { in: ["ACTIVE", "COMPLETED"] },
          },
          select: { id: true },
        }),
      ]);
      xpReason = alreadyAwarded ? "already_awarded" : !liveEnrollment ? "not_enrolled" : "already_awarded";
    }

    return { progress: toDetail(row), xpAwarded, xpReason };
  });
}
