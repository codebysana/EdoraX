"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { createInviteLink, revokeInvite } from "@/server/actions/invites";
import { CopyField } from "@/components/teach/copy-field";
import { TeachIcon } from "@/components/teach/teach-icons";
import { teachActionClass } from "@/components/teach/course-page-header";

type ExistingLink = {
  id: string;
  url: string;
};

export function InviteLinkManager({
  courseId,
  existing,
}: {
  courseId: string;
  existing: ExistingLink | null;
}) {
  const router = useRouter();
  const [created, create, isCreating] = useActionState(
    () => createInviteLink({ courseId }),
    undefined
  );
  const [revoking, setRevoking] = useState(false);

  const link = created?.ok ? { id: null, url: created.url } : existing;
  const createError = created && !created.ok ? created.errors.join(" ") : null;

  const handleRevoke = async () => {
    if (!existing) return;
    setRevoking(true);
    try {
      await revokeInvite({ inviteId: existing.id, courseId });
      router.refresh();
    } finally {
      setRevoking(false);
    }
  };

  if (!link) {
    return (
      <div>
        <form action={create}>
          <button
            type="submit"
            disabled={isCreating}
            className={teachActionClass("secondary", "w-full")}
          >
            <TeachIcon name="copy" />
            <span>{isCreating ? "Creating link..." : "Create invite link"}</span>
          </button>
        </form>
        {createError && <p className="mt-2 text-xs text-destructive">{createError}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <CopyField value={link.url} />
      {existing && (
        <div>
          <button
            type="button"
            onClick={handleRevoke}
            disabled={revoking}
            className="text-xs font-medium text-muted-foreground transition-colors hover:text-destructive disabled:opacity-50"
          >
            {revoking ? "Revoking..." : "Revoke this link"}
          </button>
        </div>
      )}
      {createError && <p className="text-xs text-destructive">{createError}</p>}
    </div>
  );
}
