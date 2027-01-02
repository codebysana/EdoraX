"use client";

import { Fragment, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Link2, MailPlus, Search, Trash2, Upload, X } from "lucide-react";
import { ReducedMotionConfig } from "@animate-ui/react/utils/motion";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";
import { copyToClipboard } from "@/lib/clipboard";
import {
  APPROVAL_SENT_MESSAGE,
  isHeldForApproval,
  organizationErrorText,
  organizationRoleLabel,
} from "@/lib/organizations";
import { LocalDate } from "@/components/classes/local-date";
import { cn } from "@/lib/utils";
import type { OrganizationDetail, OrganizationInviteRow, OrganizationRole } from "@/shared/api/organizations";
import type { ApprovalPendingResult } from "@/shared/api/approvals";
import { FilterDropdown, StatusSwatch } from "./company-dashboard-primitives";

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

function extractEmails(raw: string): string[] {
  const matches = raw.match(EMAIL_RE) ?? [];
  return [...new Set(matches.map((e) => e.toLowerCase()))].slice(0, 500);
}

function CopyLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    const ok = await copyToClipboard(url);
    setCopied(ok);
    window.setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      type="button"
      onClick={() => void copy()}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors",
        copied
          ? "border-ok/30 bg-ok-soft text-ok"
          : "border-border bg-background text-foreground hover:bg-muted/60",
      )}
    >
      {copied ? <Check className="size-3" aria-hidden /> : <Link2 className="size-3 text-muted-foreground" aria-hidden />}
      <span>{copied ? "Copied" : "Copy link"}</span>
    </button>
  );
}

export function OrganizationInvites({ detail }: { detail: OrganizationDetail }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [emailsInput, setEmailsInput] = useState("");
  const [role, setRole] = useState<OrganizationRole>("LEARNER");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<"send" | "csv" | "link" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);

  const base = `/api/v1/organizations/${encodeURIComponent(detail.id)}/invites`;
  const learnerLabel = organizationRoleLabel("LEARNER", detail.type);
  const mentorLabel = organizationRoleLabel("MENTOR", detail.type);
  const adminLabel = organizationRoleLabel("ADMIN", detail.type);

  const emailInviteCount = detail.invites.filter((i) => i.email !== null).length;
  const linkInviteCount = detail.invites.length - emailInviteCount;

  const filteredInvites = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return detail.invites;
    return detail.invites.filter(
      (invite) =>
        (invite.email ?? "one-time invite link").toLowerCase().includes(q) ||
        organizationRoleLabel(invite.role, detail.type).toLowerCase().includes(q),
    );
  }, [detail.invites, detail.type, search]);

  const sendInvites = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const parsed = extractEmails(emailsInput);
    if (parsed.length === 0) {
      setError("Enter at least one valid email address.");
      return;
    }

    setBusy("send");
    try {
      let held = 0;
      if (parsed.length === 1 || role === "ADMIN") {
        for (const addr of parsed) {
          const row = await apiFetch<OrganizationInviteRow | ApprovalPendingResult>(base, {
            method: "POST",
            json: { role, email: addr },
          });
          if (isHeldForApproval(row)) held += 1;
        }
      } else {
        await apiFetch<OrganizationInviteRow[]>(`${base}/bulk`, {
          method: "POST",
          json: { role, emails: parsed },
        });
      }
      setEmailsInput("");
      setNotice(
        held > 0 ? APPROVAL_SENT_MESSAGE : `Sent ${parsed.length} ${parsed.length === 1 ? "invite" : "invites"}.`,
      );
      router.refresh();
    } catch (err) {
      setError(organizationErrorText(err));
    } finally {
      setBusy(null);
    }
  };

  const handleCsvFile = async (file: File) => {
    setError(null);
    setNotice(null);
    const text = await file.text();
    const parsed = extractEmails(text);
    if (parsed.length === 0) {
      setError("No valid email addresses found in that file.");
      return;
    }

    const bulkRole: "LEARNER" | "MENTOR" = role === "MENTOR" ? "MENTOR" : "LEARNER";
    setBusy("csv");
    try {
      const rows = await apiFetch<OrganizationInviteRow[]>(`${base}/bulk`, {
        method: "POST",
        json: { role: bulkRole, emails: parsed },
      });
      setNotice(`Imported ${rows.length} ${rows.length === 1 ? "invite" : "invites"} from ${file.name}.`);
      router.refresh();
    } catch (err) {
      setError(organizationErrorText(err));
    } finally {
      setBusy(null);
    }
  };

  const copyNewLink = async () => {
    setError(null);
    setNotice(null);
    setBusy("link");
    try {
      const row = await apiFetch<OrganizationInviteRow | ApprovalPendingResult>(base, {
        method: "POST",
        json: { role, email: null },
      });
      if (isHeldForApproval(row)) {
        setNotice(APPROVAL_SENT_MESSAGE);
      } else {
        await copyToClipboard(row.url);
        setNotice("One-time invite link created and copied.");
      }
      router.refresh();
    } catch (err) {
      setError(organizationErrorText(err));
    } finally {
      setBusy(null);
    }
  };

  const revoke = async (invite: OrganizationInviteRow) => {
    setCancelling(invite.id);
    setError(null);
    try {
      await apiFetch<void>(`${base}/${encodeURIComponent(invite.id)}`, { method: "DELETE" });
      setConfirming(null);
      router.refresh();
    } catch (err) {
      setError(organizationErrorText(err));
    } finally {
      setCancelling(null);
    }
  };

  return (
    <ReducedMotionConfig>
      <section aria-label="Invites" className="space-y-6">
        {/* Compact utility header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">Invites</h2>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground tabular-nums">
              <StatusSwatch tone={detail.invites.length > 0 ? "cobalt" : "ok"} />
              {detail.invites.length > 0
                ? `${detail.invites.length} pending ${detail.invites.length === 1 ? "invite" : "invites"}`
                : "No pending invites"}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Invite people by email, bulk CSV upload, or one-time link.
          </p>
        </div>

        {/* 4-column hairline summary strip */}
        <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-4">
          <div className="border-b border-r border-border px-5 py-4 lg:border-b-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <StatusSwatch tone={detail.invites.length > 0 ? "cobalt" : "neutral"} className="size-1.5" /> Pending
              invites
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {detail.invites.length}
            </p>
          </div>
          <div className="border-b border-border px-5 py-4 lg:border-b-0 lg:border-r">
            <span className="text-xs font-medium text-muted-foreground">Email invites</span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {emailInviteCount}
            </p>
          </div>
          <div className="border-r border-border px-5 py-4">
            <span className="text-xs font-medium text-muted-foreground">One-time links</span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {linkInviteCount}
            </p>
          </div>
          <div className="px-5 py-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <StatusSwatch tone="ok" className="size-1.5" /> Active members
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {detail.members.length}
            </p>
          </div>
        </div>

        {/* Send invitations card */}
        <section aria-label="Send invitations" className="rounded-xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Invite people</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Enter comma-separated emails, import a CSV list, or generate a single-use link.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt,text/csv,text/plain"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleCsvFile(f);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted/60 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Upload className="size-3.5 text-muted-foreground" aria-hidden />
                <span>{busy === "csv" ? "Importing..." : "Upload CSV"}</span>
              </button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void copyNewLink()}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted/60 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Link2 className="size-3.5 text-muted-foreground" aria-hidden />
                <span>{busy === "link" ? "Creating..." : "Copy invite link"}</span>
              </button>
            </div>
          </div>

          <form onSubmit={(e) => void sendInvites(e)} className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <input
              type="text"
              value={emailsInput}
              onChange={(e) => setEmailsInput(e.target.value)}
              placeholder="name@company.com, teammate@company.com"
              aria-label="Email addresses"
              className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30"
            />
            <FilterDropdown
              ariaLabel="Invite role"
              value={role}
              onChange={setRole}
              options={[
                { value: "LEARNER", label: learnerLabel },
                { value: "MENTOR", label: mentorLabel },
                { value: "ADMIN", label: adminLabel },
              ]}
            />
            <Button
              type="submit"
              size="sm"
              loading={busy === "send"}
              disabled={busy !== null || !emailsInput.trim()}
              className="h-9 shrink-0 px-4 text-xs"
            >
              Send invite
            </Button>
          </form>

          {error ? (
            <div role="alert" className="mt-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive">
              {error}
            </div>
          ) : null}
          {notice ? (
            <div role="status" className="mt-3 rounded-lg border border-ok/30 bg-ok-soft/60 px-3.5 py-2.5 text-xs font-medium text-ok">
              {notice}
            </div>
          ) : null}
        </section>

        {/* Pending invites card */}
        <section aria-label="Pending invites" className="rounded-xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Pending invites</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Copy active links or revoke invitations before they are accepted.
              </p>
            </div>
            {detail.invites.length > 0 ? (
              <div className="relative w-full sm:w-56">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <input
                  type="text"
                  role="searchbox"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter pending invites..."
                  aria-label="Filter pending invites"
                  className="h-8 w-full rounded-md border border-input bg-background pr-7 pl-8 text-xs text-foreground placeholder:text-muted-foreground outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30"
                />
                {search ? (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear filter"
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3" aria-hidden />
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          {detail.invites.length === 0 ? (
            <div className="mt-4 flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-10 text-center">
              <MailPlus className="size-7 text-muted-foreground/70" aria-hidden />
              <p className="mt-2.5 text-sm font-semibold text-foreground">No pending invites</p>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                Send an email invitation or create a one-time link above. Active invitations appear here until accepted or expired.
              </p>
            </div>
          ) : filteredInvites.length === 0 ? (
            <div className="mt-4 flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-8 text-center">
              <p className="text-sm font-semibold text-foreground">No matching invites</p>
              <button
                type="button"
                onClick={() => setSearch("")}
                className="mt-2.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted/60"
              >
                Clear filter
              </button>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/35 text-[11px] font-medium text-muted-foreground">
                    <th className="px-4 py-2.5 font-medium">Recipient</th>
                    <th className="px-4 py-2.5 font-medium">Role</th>
                    <th className="px-4 py-2.5 font-medium">Expires</th>
                    <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-card">
                  {filteredInvites.map((invite) => (
                    <Fragment key={invite.id}>
                      <tr className="transition-colors hover:bg-muted/25">
                        <td className="px-4 py-3 font-medium text-foreground">
                          {invite.email ?? "One-time invite link"}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium",
                              invite.role === "ADMIN"
                                ? "bg-secondary text-primary"
                                : "bg-muted/70 text-foreground",
                            )}
                          >
                            <StatusSwatch
                              tone={invite.role === "ADMIN" ? "cobalt" : "neutral"}
                              className="size-1.5"
                            />
                            {organizationRoleLabel(invite.role, detail.type)}
                          </span>
                        </td>
                        <td className="px-4 py-3 tabular-nums text-muted-foreground">
                          <LocalDate iso={invite.expiresAt} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <CopyLinkButton url={invite.url} />
                            <button
                              type="button"
                              aria-label="Revoke invite"
                              onClick={() => setConfirming(invite.id)}
                              className="inline-flex size-7 items-center justify-center rounded-md border border-transparent text-muted-foreground transition-colors hover:border-destructive/30 hover:bg-destructive/5 hover:text-destructive"
                            >
                              <Trash2 className="size-3.5" aria-hidden />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {confirming === invite.id ? (
                        <tr>
                          <td colSpan={4} className="bg-destructive/5 px-4 py-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-medium text-destructive">Revoke this invitation?</span>
                              <div className="flex gap-2">
                                <Button
                                  type="button"
                                  variant="destructive"
                                  size="xs"
                                  loading={cancelling === invite.id}
                                  disabled={cancelling !== null}
                                  onClick={() => void revoke(invite)}
                                >
                                  Revoke
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="xs"
                                  disabled={cancelling !== null}
                                  onClick={() => setConfirming(null)}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </section>
    </ReducedMotionConfig>
  );
}
