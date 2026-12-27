import { promisify } from "node:util";
import { strToU8, zip, type Zippable } from "fflate";
import { prisma } from "../../db/prisma.js";
import { AppError, ConflictError, NotFoundError, TooManyRequestsError } from "../../utils/errors.js";
import { logger } from "../../utils/logger.js";
import {
  DATA_EXPORT_CATEGORY_INFO,
  type DataExportCategory,
  type DataExportItem,
} from "../../shared/api/data-center.js";
import { appBaseUrl } from "../email/send.js";
import { dispatchNotification, notify } from "../notifications/service.js";
import { COLLECTORS } from "./collect.js";

export const EXPORT_LINK_DAYS = 7;
const MAX_REQUESTS_PER_DAY = 3;
const MAX_ATTEMPTS = 3;
/** A PROCESSING row older than this belongs to a worker that died. */
const STALE_MS = 10 * 60_000;
const MAX_ZIP_BYTES = 50 * 1024 * 1024;
const DAY_MS = 24 * 60 * 60_000;

// The async form compresses off the main thread, so requests keep being served.
const zipAsync = promisify<Zippable, { level: 6 }, Uint8Array>(zip);

let onQueued: () => void = () => undefined;
/** The worker registers here so a new request starts without waiting for the next tick. */
export function setExportQueuedListener(listener: () => void): void {
  onQueued = listener;
}

type Row = {
  id: string;
  categories: string[];
  status: DataExportItem["status"];
  sizeBytes: number | null;
  createdAt: Date;
  completedAt: Date | null;
  expiresAt: Date | null;
};

export function toExportItem(row: Row, now = new Date()): DataExportItem {
  // Expiry is decided by the clock, not by whether the cleanup has run yet.
  const expired = row.status === "READY" && (!row.expiresAt || row.expiresAt <= now);
  const status = expired ? "EXPIRED" : row.status;
  return {
    id: row.id,
    categories: row.categories as DataExportCategory[],
    status,
    sizeBytes: row.sizeBytes,
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null,
    expiresAt: row.expiresAt?.toISOString() ?? null,
    downloadPath: status === "READY" ? `/api/v1/data-center/exports/${row.id}/download` : null,
  };
}

export async function listExports(userId: string): Promise<DataExportItem[]> {
  const rows = await prisma.dataExportRequest.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 10 });
  return rows.map((row) => toExportItem(row));
}

export async function requestExport(userId: string, categories: DataExportCategory[]): Promise<DataExportItem> {
  const recent = await prisma.dataExportRequest.count({
    where: { userId, status: { not: "FAILED" }, createdAt: { gte: new Date(Date.now() - DAY_MS) } },
  });
  if (recent >= MAX_REQUESTS_PER_DAY) {
    throw new TooManyRequestsError(`You can request ${MAX_REQUESTS_PER_DAY} exports a day. Try again tomorrow.`);
  }
  try {
    const row = await prisma.dataExportRequest.create({
      data: { userId, categories: [...new Set(categories)], activeKey: userId },
    });
    onQueued();
    return toExportItem(row);
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      throw new ConflictError("An export is already being prepared.", "EXPORT_IN_PROGRESS");
    }
    throw error;
  }
}

/** The file, only for its owner and only before it expires. Anyone else gets the same 404. */
export async function readExportFile(userId: string, requestId: string): Promise<{ filename: string; bytes: Buffer }> {
  const row = await prisma.dataExportRequest.findFirst({
    where: { id: requestId, userId },
    include: { file: true },
  });
  if (!row) throw new NotFoundError("Export not found");
  if (row.status !== "READY" || !row.file || !row.expiresAt || row.expiresAt <= new Date()) {
    throw new AppError("This download is no longer available. Request a new export.", 410, "EXPORT_UNAVAILABLE");
  }
  await prisma.dataExportRequest.update({ where: { id: row.id }, data: { downloadedAt: new Date() } });
  return { filename: `edorax-data-${row.createdAt.toISOString().slice(0, 10)}.zip`, bytes: Buffer.from(row.file.bytes) };
}

async function buildZip(userId: string, categories: DataExportCategory[]): Promise<Uint8Array> {
  const files: Zippable = {};
  // One category at a time, to keep the load on the database small.
  for (const category of categories) {
    files[`${category}.json`] = strToU8(JSON.stringify(await COLLECTORS[category](userId), null, 2));
  }
  if (categories.includes("support")) await addAttachments(files, userId);
  const contents = categories.map((c) => `${c}.json: ${DATA_EXPORT_CATEGORY_INFO[c].description}`);
  files["README.txt"] = strToU8(`Your Edorax data, generated ${new Date().toISOString()}.\n\n${contents.join("\n")}\n`);
  return zipAsync(files, { level: 6 });
}

/** Screenshots the user uploaded to help threads, one at a time and stopping at the size limit. */
async function addAttachments(files: Zippable, userId: string): Promise<void> {
  const rows = await prisma.helpAttachment.findMany({ where: { uploaderId: userId }, select: { id: true } });
  let total = 0;
  for (const { id } of rows) {
    const file = await prisma.helpAttachment.findUnique({ where: { id }, select: { contentType: true, bytes: true } });
    if (!file) continue;
    total += file.bytes.byteLength;
    if (total > MAX_ZIP_BYTES) throw new Error("attachments are over the export size limit");
    const extension = file.contentType.split("/")[1]?.replace(/[^a-z0-9]/gi, "") || "bin";
    files[`attachments/${id}.${extension}`] = new Uint8Array(file.bytes);
  }
}

/** Deletes expired files and gives up on requests whose worker died too many times. */
export async function sweepExports(now = new Date()): Promise<void> {
  await prisma.dataExportFile.deleteMany({ where: { request: { expiresAt: { lte: now } } } });
  await prisma.dataExportRequest.updateMany({
    where: { status: "READY", expiresAt: { lte: now } },
    data: { status: "EXPIRED" },
  });
  await prisma.dataExportRequest.updateMany({
    where: { status: "PROCESSING", attempts: { gte: MAX_ATTEMPTS }, startedAt: { lt: new Date(now.getTime() - STALE_MS) } },
    data: { status: "FAILED", activeKey: null, completedAt: now },
  });
}

/** Builds the oldest waiting export. Returns false when there is nothing to do. */
export async function processNextExport(now = new Date()): Promise<boolean> {
  const next = await prisma.dataExportRequest.findFirst({
    where: {
      attempts: { lt: MAX_ATTEMPTS },
      OR: [{ status: "QUEUED" }, { status: "PROCESSING", startedAt: { lt: new Date(now.getTime() - STALE_MS) } }],
    },
    orderBy: { createdAt: "asc" },
  });
  if (!next) return false;

  // Claim it: with several API processes, only one update matches.
  const claim = await prisma.dataExportRequest.updateMany({
    where: { id: next.id, status: next.status, attempts: next.attempts },
    data: { status: "PROCESSING", startedAt: now, attempts: { increment: 1 } },
  });
  if (claim.count === 0) return true;
  const attempt = next.attempts + 1;

  try {
    const bytes = await buildZip(next.userId, next.categories as DataExportCategory[]);
    if (bytes.byteLength > MAX_ZIP_BYTES) throw new Error(`export is ${bytes.byteLength} bytes, over the limit`);
    const completedAt = new Date();
    const expiresAt = new Date(completedAt.getTime() + EXPORT_LINK_DAYS * DAY_MS);
    await prisma.$transaction([
      prisma.dataExportFile.create({ data: { requestId: next.id, bytes: new Uint8Array(bytes) } }),
      prisma.dataExportRequest.update({
        where: { id: next.id },
        data: { status: "READY", activeKey: null, sizeBytes: bytes.byteLength, completedAt, expiresAt },
      }),
    ]);
    await dispatchNotification(() => notifyExport(next.userId, next.id, true));
  } catch (error) {
    logger.error({ err: error, exportId: next.id }, "[data-export] build failed");
    const final = attempt >= MAX_ATTEMPTS;
    await prisma.dataExportRequest.updateMany({
      where: { id: next.id, status: "PROCESSING" },
      data: final ? { status: "FAILED", activeKey: null, completedAt: new Date() } : { status: "QUEUED" },
    });
    if (final) await dispatchNotification(() => notifyExport(next.userId, next.id, false));
  }
  return true;
}

function notifyExport(userId: string, requestId: string, ready: boolean) {
  const title = ready ? "Your data export is ready" : "Your data export failed";
  const body = ready
    ? `Sign in and download it within ${EXPORT_LINK_DAYS} days.`
    : "We could not build your export. Please request it again.";
  const link = `${appBaseUrl()}/settings/data`;
  return notify({
    type: ready ? "data.export_ready" : "data.export_failed",
    recipients: [{ userId }],
    dedupeKey: `data-export:${requestId}`,
    title,
    body,
    url: "/settings/data",
    email: () => ({
      subject: `${title} · Edorax`,
      html: `<p>${body}</p><p><a href="${link}">Open your data center</a></p>`,
      text: `${title}. ${body} ${link}`,
    }),
  });
}
