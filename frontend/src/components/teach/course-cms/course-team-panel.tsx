"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { TeachIcon } from "@/components/teach/teach-icons";
import type { CourseTeamView } from "@/shared/api/teach";
import { Input } from "@/components/ui/input";
import { teachActionClass } from "@/components/teach/course-page-header";
import { inviteCourseInstructor, removeCourseInstructor, revokeCourseInstructorInvite } from "@/server/actions/course-team";

export function CourseTeamPanel({ courseId, courseSlug, team }: { courseId: string; courseSlug: string; team: CourseTeamView }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"COURSE_CREATOR" | "SUBMISSION_EVALUATOR">("SUBMISSION_EVALUATOR");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [inviteUrl, setInviteUrl] = useState("");

  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-5" aria-label="Course team">
      <form
        className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_12.5rem_auto]"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setMessage("");
          const result = await inviteCourseInstructor({ courseId, courseSlug, email, role });
          setBusy(false);
          if (!result.ok) {
            setMessage(result.errors.join(" "));
            return;
          }
          setInviteUrl(result.url);
          setMessage(result.emailSent ? "Invitation sent. You can also copy the link below." : "Email is not configured. Copy and share this invitation link directly.");
          setEmail("");
          router.refresh();
        }}
      >
        <Input type="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="instructor@example.com" aria-label="Instructor email" className="h-9 bg-background text-sm" />
        <select className="h-9 rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring" value={role} onChange={(event) => setRole(event.target.value as typeof role)} aria-label="Course team role">
          <option value="SUBMISSION_EVALUATOR">Submission evaluator</option>
          <option value="COURSE_CREATOR">Course creator</option>
        </select>
        <button type="submit" disabled={busy} className={teachActionClass("primary")}>
          {busy ? <Loader2 className="animate-spin" aria-hidden /> : <TeachIcon name="userPlus" />}
          Invite
        </button>
      </form>
      {message ? <p role="status" className="text-xs text-muted-foreground">{message}</p> : null}
      {inviteUrl ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input readOnly value={inviteUrl} aria-label="Invitation link" className="h-9 bg-background text-xs" />
          <button
            type="button"
            className={teachActionClass("secondary")}
            onClick={async () => {
              await navigator.clipboard.writeText(inviteUrl);
              setMessage("Invitation link copied.");
            }}
          >
            <TeachIcon name="copy" /> Copy link
          </button>
        </div>
      ) : null}
      <div className="divide-y divide-border rounded-lg border border-border">
        <div className="flex items-center justify-between gap-3 px-3.5 py-3 text-sm">
          <div className="min-w-0">
            <p className="truncate font-medium text-foreground">{team.owner.name || team.owner.email}</p>
            <p className="truncate text-xs text-muted-foreground">{team.owner.email}</p>
          </div>
          <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">Owner</span>
        </div>
        {team.instructors.map((member) => (
          <div key={member.id} className="flex items-center justify-between gap-3 px-3.5 py-3 text-sm">
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">{member.name || member.email}</p>
              <p className="truncate text-xs text-muted-foreground">
                {member.email} · {member.role === "COURSE_CREATOR" ? "Course creator" : "Submission evaluator"}
              </p>
            </div>
            <button
              type="button"
              aria-label={`Remove ${member.email}`}
              className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              onClick={async () => {
                const result = await removeCourseInstructor({ courseId, courseSlug, userId: member.id });
                setMessage(result.ok ? "Instructor removed from course." : result.errors.join(" "));
                if (result.ok) router.refresh();
              }}
            >
              <TeachIcon name="close" />
            </button>
          </div>
        ))}
        {team.invites.map((invite) => (
          <div key={invite.id} className="flex items-center justify-between gap-3 px-3.5 py-3 text-sm">
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">{invite.email}</p>
              <p className="text-xs text-muted-foreground">
                Pending · {invite.role === "COURSE_CREATOR" ? "Course creator" : "Submission evaluator"}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                className={teachActionClass("secondary", "h-8 px-2.5 text-xs")}
                onClick={async () => {
                  await navigator.clipboard.writeText(invite.url);
                  setMessage("Invitation link copied.");
                }}
              >
                <TeachIcon name="copy" className="size-3.5" /> Copy link
              </button>
              <button
                type="button"
                aria-label={`Revoke invitation for ${invite.email}`}
                className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                onClick={async () => {
                  const result = await revokeCourseInstructorInvite({ courseId, courseSlug, inviteId: invite.id });
                  setMessage(result.ok ? "Invitation revoked." : result.errors.join(" "));
                  if (result.ok) router.refresh();
                }}
              >
                <TeachIcon name="close" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
