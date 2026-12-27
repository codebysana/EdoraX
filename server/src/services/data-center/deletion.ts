import type { Prisma } from "../../generated/prisma/index.js";
import { prisma } from "../../db/prisma.js";
import { AppError, ConflictError, NotFoundError } from "../../utils/errors.js";
import type { AccountDeletionItem, AdminDeletionRequestItem } from "../../shared/api/data-center.js";
import { ADMIN_AUDIT_ACTIONS, recordAdminAction, type AdminActor } from "../admin/audit.js";
import { checkCurrentPassword } from "../auth/change-password.js";
import { appBaseUrl } from "../email/send.js";
import { dispatchNotification, notify } from "../notifications/service.js";
import { eraseAccount } from "./erase.js";

// A request only records intent. Nothing is erased until a platform admin completes it after the
// grace period; erase.ts then anonymises the account and holds the retention policy.

export const DELETION_GRACE_DAYS = 14;

const withEvents = { events: { orderBy: { createdAt: "asc" } } } satisfies Prisma.AccountDeletionRequestInclude;
type Row = Prisma.AccountDeletionRequestGetPayload<{ include: typeof withEvents }>;

function toItem(row: Row): AccountDeletionItem {
  return {
    id: row.id,
    status: row.status,
    reason: row.reason,
    requestedAt: row.requestedAt.toISOString(),
    scheduledFor: row.scheduledFor.toISOString(),
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
    history: row.events.map((e) => ({ status: e.status, note: e.note, at: e.createdAt.toISOString() })),
  };
}

export async function latestDeletionRequest(userId: string): Promise<AccountDeletionItem | null> {
  const row = await prisma.accountDeletionRequest.findFirst({
    where: { userId },
    orderBy: { requestedAt: "desc" },
    include: withEvents,
  });
  return row ? toItem(row) : null;
}

export async function requestDeletion(
  userId: string,
  input: { password?: string; confirmEmail?: string; reason?: string }
): Promise<AccountDeletionItem> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true, passwordHash: true } });
  // Ask again, so an unattended signed-in browser is not enough.
  if (user.passwordHash) {
    checkCurrentPassword(input.password, user.passwordHash);
  } else if (input.confirmEmail?.trim().toLowerCase() !== user.email.toLowerCase()) {
    throw new AppError("Type your account email to confirm.", 400, "CONFIRMATION_MISMATCH");
  }

  let row: Row;
  try {
    row = await prisma.accountDeletionRequest.create({
      data: {
        userId,
        email: user.email,
        reason: input.reason?.trim() || null,
        activeKey: userId,
        scheduledFor: new Date(Date.now() + DELETION_GRACE_DAYS * 24 * 60 * 60_000),
        events: { create: { status: "PENDING", actorId: userId } },
      },
      include: withEvents,
    });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      throw new ConflictError("You already have a pending deletion request.", "DELETION_PENDING");
    }
    throw error;
  }

  const link = `${appBaseUrl()}/settings/data`;
  const body = `We received your request. You can cancel it until it is processed, not before ${row.scheduledFor.toDateString()}.`;
  await dispatchNotification(() =>
    notify({
      type: "account.deletion_requested",
      recipients: [{ userId }],
      dedupeKey: `deletion-requested:${row.id}`,
      title: "Account deletion requested",
      body,
      url: "/settings/data",
      email: () => ({
        subject: "Account deletion requested · Edorax",
        html: `<p>${body}</p><p>If this was not you, <a href="${link}">cancel it</a> and change your password.</p>`,
        text: `${body} If this was not you, cancel it and change your password: ${link}`,
      }),
    })
  );
  return toItem(row);
}

export async function cancelDeletion(userId: string): Promise<AccountDeletionItem> {
  return prisma.$transaction(async (tx) => {
    const open = await tx.accountDeletionRequest.findUnique({ where: { activeKey: userId } });
    if (!open) throw new NotFoundError("There is no pending deletion request.");
    // The status condition loses cleanly if an admin resolved it in the meantime.
    const { count } = await tx.accountDeletionRequest.updateMany({
      where: { id: open.id, status: "PENDING" },
      data: { status: "CANCELLED", activeKey: null, resolvedAt: new Date() },
    });
    if (!count) throw new ConflictError("This request has already been processed.");
    await tx.accountDeletionEvent.create({ data: { requestId: open.id, status: "CANCELLED", actorId: userId } });
    return toItem(await tx.accountDeletionRequest.findUniqueOrThrow({ where: { id: open.id }, include: withEvents }));
  });
}

export async function listPendingDeletions(): Promise<AdminDeletionRequestItem[]> {
  const rows = await prisma.accountDeletionRequest.findMany({
    where: { status: "PENDING" },
    orderBy: { scheduledFor: "asc" },
    take: 200,
    include: withEvents,
  });
  return rows.map((row) => ({ ...toItem(row), userId: row.userId, email: row.email }));
}

export async function resolveDeletion(
  actor: AdminActor,
  requestId: string,
  input: { status: "COMPLETED" | "REJECTED"; note: string }
): Promise<AccountDeletionItem> {
  let erasedEmail: string | null = null;
  const item = await prisma.$transaction(async (tx) => {
    const current = await tx.accountDeletionRequest.findUnique({ where: { id: requestId } });
    if (!current) throw new NotFoundError("Request not found");
    if (input.status === "COMPLETED" && current.scheduledFor > new Date()) {
      throw new ConflictError("The cancellation period has not ended yet.", "GRACE_PERIOD_ACTIVE");
    }
    const { count } = await tx.accountDeletionRequest.updateMany({
      where: { id: requestId, status: "PENDING" },
      data: { status: input.status, activeKey: null, resolvedAt: new Date() },
    });
    if (!count) throw new ConflictError("This request has already been processed.");
    await tx.accountDeletionEvent.create({ data: { requestId, status: input.status, actorId: actor.id, note: input.note } });
    if (input.status === "COMPLETED") {
      // Throws when something has to be handed over first, which rolls everything back.
      await eraseAccount(tx, current.userId);
      erasedEmail = current.email;
      // The history stays; who it was about does not.
      await tx.accountDeletionRequest.updateMany({
        where: { userId: current.userId },
        data: { email: `deleted-${current.userId}@deleted.invalid`, reason: null },
      });
    }
    await recordAdminAction(tx, {
      actor,
      action: ADMIN_AUDIT_ACTIONS.ACCOUNT_DELETION_RESOLVE,
      targetType: "User",
      targetId: current.userId,
      summary: `Marked account deletion request ${input.status.toLowerCase()}`,
    });
    return toItem(await tx.accountDeletionRequest.findUniqueOrThrow({ where: { id: requestId }, include: withEvents }));
  }, { timeout: 60_000 });

  // Sent after the commit, to the address the account had; the erase clears the mail queue.
  if (erasedEmail) {
    const to: string = erasedEmail;
    const body = "Your account has been deleted. Records we have to keep no longer identify you.";
    await dispatchNotification(() =>
      notify({
        type: "account.deleted",
        recipients: [{ email: to }],
        dedupeKey: `account-deleted:${requestId}`,
        title: "Account deleted",
        body,
        email: () => ({ subject: "Your account was deleted · Edorax", html: `<p>${body}</p>`, text: body }),
      })
    );
  }
  return item;
}
