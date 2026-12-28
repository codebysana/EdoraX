"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { TeachIcon } from "@/components/teach/teach-icons";
import type { CourseTransferOptions } from "@/shared/api/teach";
import { Input } from "@/components/ui/input";
import { teachActionClass } from "@/components/teach/course-page-header";
import { inviteCourseTransfer, revokeCourseTransfer, transferCourseToOrganization } from "@/server/actions/course-transfer";

/** Hand an individual course to an organization the owner belongs to, or to another mentor by email. */
export function CourseTransferPanel({ courseId, courseSlug, options }: { courseId: string; courseSlug: string; options: CourseTransferOptions }) {
  const router = useRouter();
  const [organizationId, setOrganizationId] = useState(options.organizations[0]?.id ?? "");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<"org" | "email" | null>(null);
  const [message, setMessage] = useState("");
  const [confirmOrg, setConfirmOrg] = useState(false);
  const disabled = !options.canTransfer;

  return (
    <section className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card" aria-label="Hand over this course">
      {options.blockedReason ? (
        <div className="bg-amber-500/12 px-5 py-3 text-xs leading-relaxed text-amber-900 dark:text-amber-200" role="status">
          {options.blockedReason}
        </div>
      ) : null}

      {message ? (
        <p role="status" className="px-5 py-3 text-xs text-muted-foreground">
          {message}
        </p>
      ) : null}

      <div className="space-y-3 p-5">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          <TeachIcon name="organizations" className="size-4 text-muted-foreground" />
          Move into an organization
        </div>
        {options.organizations.length === 0 ? (
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            You are not an admin or mentor of any organization yet. Ask an organization admin to invite you as a mentor.
          </p>
        ) : (
          <>
            <select
              className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={organizationId}
              onChange={(event) => {
                setOrganizationId(event.target.value);
                setConfirmOrg(false);
              }}
              disabled={disabled}
              aria-label="Organization"
            >
              {options.organizations.map((organization) => (
                <option key={organization.id} value={organization.id}>
                  {organization.name}
                </option>
              ))}
            </select>
            <label className="flex items-start gap-2.5 text-[13px] text-muted-foreground">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-primary"
                checked={confirmOrg}
                onChange={(event) => setConfirmOrg(event.target.checked)}
                disabled={disabled}
              />
              I understand the organization will own this course and only its admins can move it back.
            </label>
            <button
              type="button"
              className={teachActionClass("primary")}
              disabled={disabled || !confirmOrg || !organizationId || busy !== null}
              onClick={async () => {
                setBusy("org");
                setMessage("");
                const result = await transferCourseToOrganization({ courseId, courseSlug, organizationId });
                setBusy(null);
                if (!result.ok) {
                  setMessage(result.errors.join(" "));
                  return;
                }
                router.refresh();
              }}
            >
              {busy === "org" ? <Loader2 className="animate-spin" aria-hidden /> : <TeachIcon name="organizations" />}
              Move course
            </button>
          </>
        )}
      </div>

      <form
        className="space-y-3 p-5"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy("email");
          setMessage("");
          const result = await inviteCourseTransfer({ courseId, courseSlug, email });
          setBusy(null);
          if (!result.ok) {
            setMessage(result.errors.join(" "));
            return;
          }
          setMessage(result.emailSent ? "Offer sent. The course moves when they accept." : `Email is not configured. Share this link with them: ${result.url}`);
          setEmail("");
          router.refresh();
        }}
      >
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          <TeachIcon name="mail" className="size-4 text-muted-foreground" />
          Give to another mentor
        </div>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Input
            type="email"
            required
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="mentor@example.com"
            aria-label="New owner email"
            disabled={disabled}
            className="h-9 bg-background text-sm"
          />
          <button type="submit" className={teachActionClass("secondary")} disabled={disabled || busy !== null}>
            {busy === "email" ? <Loader2 className="animate-spin" aria-hidden /> : <TeachIcon name="mail" />}
            Send offer
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          They must sign in with this email and accept within 7 days. Learners keep their progress and access.
        </p>
      </form>

      {options.pending.length ? (
        <div className="divide-y divide-border">
          {options.pending.map((offer) => (
            <div key={offer.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">Waiting for {offer.email}</p>
                <p className="text-xs text-muted-foreground">Expires {new Date(offer.expiresAt).toLocaleDateString()}</p>
              </div>
              <button
                type="button"
                className={teachActionClass("secondary", "h-8 px-2.5 text-xs")}
                onClick={async () => {
                  const result = await revokeCourseTransfer({ courseId, courseSlug, transferId: offer.id });
                  if (!result.ok) {
                    setMessage(result.errors.join(" "));
                    return;
                  }
                  router.refresh();
                }}
              >
                <TeachIcon name="close" className="size-3.5" /> Cancel
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
