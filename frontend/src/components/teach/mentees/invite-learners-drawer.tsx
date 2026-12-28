"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Textarea } from "@/components/ui/textarea";
import { assignByEmails, revokeInvite } from "@/server/actions/invites";
import { InviteLinkManager } from "@/components/teach/invite-link-manager";
import { TeachIcon } from "@/components/teach/teach-icons";
import { teachActionClass } from "@/components/teach/course-page-header";
import { cn } from "@/lib/utils";
import type { CourseMenteesView } from "@/shared/api/teach";

export function InviteLearnersDrawer({
  view,
  initialOpen = false,
}: {
  view: CourseMenteesView;
  initialOpen?: boolean;
}) {
  const { course } = view;
  const router = useRouter();
  const [open, setOpen] = useState(initialOpen);
  const [mounted, setMounted] = useState(initialOpen);
  const [emailsRaw, setEmailsRaw] = useState("");
  const [feedback, setFeedback] = useState<{ tone: "ok" | "error"; text: string; sub?: string } | null>(null);
  const [pendingAssign, startAssign] = useTransition();
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function openDrawer() {
    setMounted(true);
    requestAnimationFrame(() => setOpen(true));
  }

  function closeDrawer() {
    setOpen(false);
    window.setTimeout(() => {
      setMounted(false);
      triggerRef.current?.focus();
    }, 180);
  }

  useEffect(() => {
    if (!mounted) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        window.setTimeout(() => {
          setMounted(false);
          triggerRef.current?.focus();
        }, 180);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    const focusTimer = window.setTimeout(() => textareaRef.current?.focus(), 120);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [mounted]);

  function handleAssign(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!emailsRaw.trim() || pendingAssign) return;
    setFeedback(null);
    startAssign(async () => {
      const result = await assignByEmails({ courseId: course.id, emailsRaw });
      if (!result.ok) {
        setFeedback({ tone: "error", text: result.errors.join(" ") });
        return;
      }
      const enrolled = result.enrolledEmails.length;
      const invited = result.invitedEmails.length;
      const parts: string[] = [];
      if (enrolled > 0) parts.push(`${enrolled} ${enrolled === 1 ? "account" : "accounts"} enrolled`);
      if (invited > 0) parts.push(`${invited} ${invited === 1 ? "invitation" : "invitations"} created`);
      setFeedback({
        tone: "ok",
        text: parts.length > 0 ? `${parts.join(" · ")}.` : "Done.",
        sub: result.emailFailed
          ? "Email delivery is not configured, but the invitations were saved."
          : undefined,
      });
      setEmailsRaw("");
      router.refresh();
    });
  }

  async function handleRevokeEmailInvite(inviteId: string) {
    setRevokingId(inviteId);
    try {
      await revokeInvite({ inviteId, courseId: course.id });
      router.refresh();
    } finally {
      setRevokingId(null);
    }
  }

  const pendingCount = view.pendingEmailInvites.length;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={openDrawer}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={teachActionClass("primary")}
      >
        <TeachIcon name="userPlus" />
        <span>Invite learners</span>
        {pendingCount > 0 ? (
          <span className="rounded-full bg-primary-foreground/20 px-1.5 py-0.5 text-[11px] font-semibold leading-none tabular-nums">
            {pendingCount}
          </span>
        ) : null}
      </button>

      {mounted ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-drawer-title"
          className="fixed inset-0 z-50 flex justify-end"
        >
          {/* Smooth backdrop fade (Animate UI exit/enter rhythm) */}
          <div
            onClick={closeDrawer}
            aria-hidden
            className={cn(
              "fixed inset-0 bg-foreground/25 backdrop-blur-[1px] transition-opacity duration-200 ease-out motion-reduce:transition-none",
              open ? "opacity-100" : "opacity-0"
            )}
          />

          {/* Slide-over panel */}
          <div
            className={cn(
              "relative z-10 flex h-full w-full max-w-md flex-col border-l border-border bg-card shadow-xl transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
              open ? "translate-x-0" : "translate-x-full"
            )}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
              <div className="min-w-0">
                <h2
                  id="invite-drawer-title"
                  className="text-base font-semibold tracking-tight text-foreground"
                >
                  Invite learners
                </h2>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">{course.title}</p>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close invite drawer"
                className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <TeachIcon name="close" className="size-4" />
              </button>
            </div>

            {/* Body */}
            <div className="min-h-0 flex-1 divide-y divide-border overflow-y-auto">
              {course.status !== "PUBLISHED" ? (
                <div className="p-5">
                  <div className="rounded-xl border border-border bg-muted/40 p-4 text-[13px] leading-relaxed text-muted-foreground">
                    <p className="font-medium text-foreground">
                      Invites are paused while this course is a draft.
                    </p>
                    <p className="mt-1">
                      Publish this course before inviting or assigning learners.
                    </p>
                    <Link
                      href={`/courses/${encodeURIComponent(course.slug)}/edit`}
                      onClick={closeDrawer}
                      className="mt-2.5 inline-flex items-center gap-1 font-medium text-primary hover:underline"
                    >
                      <span>Go to Curriculum</span>
                      <TeachIcon name="arrowRight" className="size-3.5" />
                    </Link>
                  </div>
                </div>
              ) : (
                <>
                  {/* Section 1: Assign by email */}
                  <section className="space-y-3 p-5" aria-labelledby="drawer-assign-heading">
                    <div>
                      <h3
                        id="drawer-assign-heading"
                        className="text-sm font-semibold text-foreground"
                      >
                        Assign by email
                      </h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        Existing accounts enroll immediately. New addresses receive an email
                        invitation.
                      </p>
                    </div>

                    {feedback ? (
                      <div
                        role="status"
                        className={cn(
                          "rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed",
                          feedback.tone === "error"
                            ? "border-destructive/30 bg-destructive/10 text-destructive"
                            : "border-ok/30 bg-ok-soft text-ok"
                        )}
                      >
                        <p className="font-medium">{feedback.text}</p>
                        {feedback.sub ? (
                          <p className="mt-0.5 opacity-85">{feedback.sub}</p>
                        ) : null}
                      </div>
                    ) : null}

                    <form onSubmit={handleAssign} className="space-y-3">
                      <Textarea
                        ref={textareaRef}
                        name="emails"
                        required
                        rows={4}
                        value={emailsRaw}
                        onChange={(event) => setEmailsRaw(event.target.value)}
                        aria-label="Learner email addresses"
                        placeholder={"One email per line\nada@example.com\nben@example.com"}
                        className="bg-background text-sm"
                      />
                      <button
                        type="submit"
                        disabled={pendingAssign || !emailsRaw.trim()}
                        className={teachActionClass("primary", "w-full")}
                      >
                        <TeachIcon name="mail" />
                        <span>{pendingAssign ? "Assigning..." : "Assign learners"}</span>
                      </button>
                    </form>
                  </section>

                  {/* Section 2: Shareable invite link */}
                  <section className="space-y-3 p-5" aria-labelledby="drawer-link-heading">
                    <div>
                      <h3
                        id="drawer-link-heading"
                        className="text-sm font-semibold text-foreground"
                      >
                        Share invite link
                      </h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        Anyone with this link can enroll while it stays active.
                      </p>
                    </div>
                    <InviteLinkManager
                      courseId={course.id}
                      existing={
                        view.linkInvite
                          ? { id: view.linkInvite.id, url: view.linkInvite.url }
                          : null
                      }
                    />
                  </section>

                  {/* Section 3: Pending email invitations */}
                  {pendingCount > 0 ? (
                    <section className="space-y-3 p-5" aria-labelledby="drawer-pending-heading">
                      <div className="flex items-center justify-between gap-2">
                        <h3
                          id="drawer-pending-heading"
                          className="text-sm font-semibold text-foreground"
                        >
                          Pending invitations
                        </h3>
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                          {pendingCount}
                        </span>
                      </div>
                      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
                        {view.pendingEmailInvites.map((invite) => (
                          <li
                            key={invite.id}
                            className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-[13px] font-medium text-foreground">
                                {invite.email}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                Invited {new Date(invite.createdAt).toLocaleDateString()}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={revokingId === invite.id}
                              onClick={() => void handleRevokeEmailInvite(invite.id)}
                              className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
                            >
                              {revokingId === invite.id ? "Revoking..." : "Revoke"}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ) : null}
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
