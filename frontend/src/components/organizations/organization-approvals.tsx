"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, ShieldCheck } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ReducedMotionConfig, useMotionTokens } from "@animate-ui/react/utils/motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LocalDate } from "@/components/classes/local-date";
import { apiFetch } from "@/lib/api-client";
import { countLabel, organizationErrorText } from "@/lib/organizations";
import { cn } from "@/lib/utils";
import {
  CONFIGURABLE_APPROVAL_ACTIONS,
  type ApprovalRequestRow,
  type ApprovalStatusName,
  type ApprovalWorkflowRow,
  type ConfigurableApprovalAction,
  type SaveApprovalWorkflowResult,
} from "@/shared/api/approvals";
import type { OrganizationDetail } from "@/shared/api/organizations";
import { SettingsSwitch, StatusSwatch, UnderlineTabBar } from "./company-dashboard-primitives";

const ACTION_META: Record<ConfigurableApprovalAction, { title: string; description: string }> = {
  MEMBER_ROLE_CHANGE: {
    title: "Change a member's role",
    description: "Require peer approval before promoting or demoting organization members.",
  },
  MEMBER_REMOVE: {
    title: "Remove a member",
    description: "Hold member removal requests until designated admins approve.",
  },
  ADMIN_INVITE: {
    title: "Invite an admin",
    description: "Protect admin access by requiring sign-off on new admin invitations.",
  },
  EMAIL_DOMAIN_CHANGE: {
    title: "Change the email domain",
    description: "Guard verified domain changes that affect auto-join and SSO routing.",
  },
};

const STATUS_META: Record<ApprovalStatusName, { label: string; tone: "ok" | "danger" | "cobalt" | "neutral" }> = {
  PENDING: { label: "Pending", tone: "cobalt" },
  APPROVED: { label: "Approved", tone: "ok" },
  EXECUTING: { label: "Applying", tone: "cobalt" },
  EXECUTED: { label: "Applied", tone: "ok" },
  REJECTED: { label: "Rejected", tone: "danger" },
  EXPIRED: { label: "Expired", tone: "neutral" },
  CANCELLED: { label: "Withdrawn", tone: "neutral" },
  FAILED: { label: "Failed", tone: "danger" },
};

type FilterKey = "pending" | "approved" | "rejected" | "expired" | "all";

const FILTERS: Array<{ key: FilterKey; label: string; statuses: ApprovalStatusName[] | null }> = [
  { key: "pending", label: "Pending", statuses: ["PENDING"] },
  { key: "approved", label: "Approved", statuses: ["APPROVED", "EXECUTING", "EXECUTED", "FAILED"] },
  { key: "rejected", label: "Rejected", statuses: ["REJECTED"] },
  { key: "expired", label: "Expired", statuses: ["EXPIRED"] },
  { key: "all", label: "All", statuses: null },
];

type Admin = { userId: string; name: string };

export function OrganizationApprovals({ detail, viewerId }: { detail: OrganizationDetail; viewerId: string }) {
  const router = useRouter();
  const { transition } = useMotionTokens();
  const base = `/api/v1/organizations/${encodeURIComponent(detail.id)}`;
  const [requests, setRequests] = useState<ApprovalRequestRow[] | null>(null);
  const [workflows, setWorkflows] = useState<ApprovalWorkflowRow[] | null>(null);
  const [filter, setFilter] = useState<FilterKey>("pending");
  const [expandedAction, setExpandedAction] = useState<ConfigurableApprovalAction | null>(null);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const admins = detail.members.filter((member) => member.role === "ADMIN");
  const nameOf = (userId: string) => detail.members.find((member) => member.userId === userId)?.name ?? "Former member";

  const load = useCallback(async () => {
    try {
      const [requestRows, workflowRows] = await Promise.all([
        apiFetch<ApprovalRequestRow[]>(`${base}/approvals`),
        apiFetch<ApprovalWorkflowRow[]>(`${base}/approval-workflows`),
      ]);
      setRequests(requestRows);
      setWorkflows(workflowRows);
    } catch (e) {
      setError(organizationErrorText(e));
    }
  }, [base]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the requests resolve
    void load();
  }, [load]);

  const run = async (key: string, work: () => Promise<string>) => {
    setBusy(key);
    setError(null);
    setMessage(null);
    try {
      setMessage(await work());
    } catch (e) {
      setError(organizationErrorText(e));
    } finally {
      await load();
      router.refresh();
      setBusy(null);
    }
  };

  const decide = (request: ApprovalRequestRow, verdict: "APPROVE" | "REJECT") =>
    run(request.id, async () => {
      const row = await apiFetch<ApprovalRequestRow>(`${base}/approvals/${encodeURIComponent(request.id)}/decision`, {
        method: "POST",
        json: { verdict, comment: comments[request.id]?.trim() || undefined },
      });
      if (row.status === "FAILED") return `Approved, but the change could not be applied. ${row.failureReason ?? ""}`;
      if (row.status === "EXECUTED") return "Approved and applied.";
      if (row.status === "REJECTED") return "Request rejected.";
      return "Approval recorded. Waiting for more approvals.";
    });

  const withdraw = (request: ApprovalRequestRow) =>
    run(request.id, async () => {
      await apiFetch<ApprovalRequestRow>(`${base}/approvals/${encodeURIComponent(request.id)}/cancel`, { method: "POST" });
      return "Request withdrawn.";
    });

  const save = (workflow: ApprovalWorkflowRow) =>
    run(workflow.action, async () => {
      const { action, ...settings } = workflow;
      const result = await apiFetch<SaveApprovalWorkflowResult>(`${base}/approval-workflows/${action}`, {
        method: "PUT",
        json: settings,
      });
      return result.request ? "This change needs approval. It was sent to the approvers." : "Approval rule saved.";
    });

  const allRequests = requests ?? [];
  const pendingCount = allRequests.filter((r) => r.status === "PENDING").length;
  const decidedCount = allRequests.filter((r) => r.status !== "PENDING").length;
  const activeRuleCount = (workflows ?? []).filter((w) => w.enabled).length;

  const statuses = FILTERS.find((item) => item.key === filter)?.statuses;
  const visible = allRequests.filter((request) => !statuses || statuses.includes(request.status));

  return (
    <ReducedMotionConfig>
      <section aria-label="Approvals" className="space-y-6">
        {/* Compact utility header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">Approvals</h2>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground tabular-nums">
              <StatusSwatch tone={activeRuleCount > 0 ? "ok" : "neutral"} />
              {activeRuleCount} of {CONFIGURABLE_APPROVAL_ACTIONS.length} rules active
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Peer sign-off before sensitive organization changes take effect.
          </p>
        </div>

        {/* Unified 4-column hairline KPI strip */}
        <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-4">
          <div className="border-b border-r border-border px-5 py-4 lg:border-b-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <StatusSwatch tone={pendingCount > 0 ? "cobalt" : "ok"} className="size-1.5" /> Pending review
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {requests === null ? "—" : pendingCount}
            </p>
          </div>
          <div className="border-b border-border px-5 py-4 lg:border-b-0 lg:border-r">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <StatusSwatch tone={activeRuleCount > 0 ? "ok" : "neutral"} className="size-1.5" /> Active rules
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {workflows === null ? "—" : `${activeRuleCount} / ${CONFIGURABLE_APPROVAL_ACTIONS.length}`}
            </p>
          </div>
          <div className="border-r border-border px-5 py-4">
            <span className="text-xs font-medium text-muted-foreground">Eligible approvers</span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {admins.length}
            </p>
          </div>
          <div className="px-5 py-4">
            <span className="text-xs font-medium text-muted-foreground">Decided requests</span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {requests === null ? "—" : decidedCount}
            </p>
          </div>
        </div>

        {error ? (
          <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        ) : null}
        {message ? (
          <div role="status" className="rounded-lg border border-ok/30 bg-ok-soft/60 px-4 py-2.5 text-xs font-medium text-ok">
            {message}
          </div>
        ) : null}

        {/* Approval queue card */}
        <section aria-label="Approval queue" className="rounded-xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Request queue</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Approve, reject, or inspect past decisions across your organization.
              </p>
            </div>
          </div>

          <div className="mt-3">
            <UnderlineTabBar
              id="approvals-status-filter"
              label="Filter approval requests"
              value={filter}
              onChange={setFilter}
              options={FILTERS.map((item) => ({
                value: item.key,
                label: item.label,
                count: requests === null
                  ? undefined
                  : allRequests.filter((r) => !item.statuses || item.statuses.includes(r.status)).length,
              }))}
            />
          </div>

          {requests === null ? (
            <div className="mt-4 space-y-2.5" aria-busy="true">
              <div className="h-16 rounded-lg bg-muted/50" />
              <div className="h-16 rounded-lg bg-muted/50" />
            </div>
          ) : visible.length === 0 ? (
            <div className="mt-4 flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-10 text-center">
              <ShieldCheck className="size-7 text-muted-foreground/70" aria-hidden />
              <p className="mt-2.5 text-sm font-semibold text-foreground">
                {filter === "pending" ? "No pending approval requests" : "No matching requests"}
              </p>
              <p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">
                {activeRuleCount === 0
                  ? "Turn on an approval rule below to hold sensitive actions for admin review."
                  : "When a protected action is requested, it will appear here for review."}
              </p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-border rounded-lg border border-border">
              {visible.map((request) => {
                const status = STATUS_META[request.status];
                return (
                  <li key={request.id} className="space-y-3 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <p className="break-words text-sm font-semibold text-foreground">{request.summary}</p>
                        <p className="text-xs text-muted-foreground">
                          Requested by <span className="font-medium text-foreground">{nameOf(request.requestedById)}</span> on{" "}
                          <LocalDate iso={request.createdAt} /> · Needs {countLabel(request.requiredApprovals, "approval", "approvals")}
                          {request.status === "PENDING" ? <> · Expires <LocalDate iso={request.expiresAt} /></> : null}
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border bg-muted/35 px-2 py-0.5 text-xs font-medium text-foreground">
                        <StatusSwatch tone={status.tone} className="size-1.5" />
                        {status.label}
                      </span>
                    </div>

                    {request.decisions.length > 0 ? (
                      <ul className="space-y-1 rounded-md border border-border bg-muted/25 px-3 py-2 text-xs text-muted-foreground">
                        {request.decisions.map((decision) => (
                          <li key={decision.approverId} className="flex items-center gap-2">
                            <StatusSwatch tone={decision.verdict === "APPROVE" ? "ok" : "danger"} className="size-1.5" />
                            <span>
                              <span className="font-medium text-foreground">{nameOf(decision.approverId)}</span>{" "}
                              {decision.verdict === "APPROVE" ? "approved" : "rejected"}
                              {decision.comment ? ` — "${decision.comment}"` : ""}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : null}

                    {request.failureReason ? (
                      <p className="text-xs font-medium text-destructive">{request.failureReason}</p>
                    ) : null}

                    {request.canDecide || (request.status === "PENDING" && request.requestedById === viewerId) ? (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {request.canDecide ? (
                          <>
                            <Input
                              className="h-9 min-w-52 flex-1 text-xs"
                              aria-label={`Comment on: ${request.summary}`}
                              placeholder="Add a review note (optional)"
                              maxLength={500}
                              value={comments[request.id] ?? ""}
                              onChange={(event) =>
                                setComments((current) => ({ ...current, [request.id]: event.target.value }))
                              }
                            />
                            <Button
                              type="button"
                              size="sm"
                              loading={busy === request.id}
                              disabled={busy !== null}
                              onClick={() => void decide(request, "APPROVE")}
                            >
                              Approve
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busy !== null}
                              onClick={() => void decide(request, "REJECT")}
                            >
                              Reject
                            </Button>
                          </>
                        ) : null}
                        {request.status === "PENDING" && request.requestedById === viewerId ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            disabled={busy !== null}
                            onClick={() => void withdraw(request)}
                          >
                            Withdraw
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Compact collapsible approval rules table (replaces 4 giant expanded forms) */}
        <section aria-label="Approval rules" className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="border-b border-border px-5 py-4">
            <h3 className="text-sm font-semibold text-foreground">Approval rules</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Choose which sensitive actions require sign-off, who can approve them, and how long requests stay open.
            </p>
          </div>

          {workflows === null ? (
            <div className="divide-y divide-border p-5" aria-busy="true">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-12 py-2">
                  <div className="h-full rounded bg-muted/40" />
                </div>
              ))}
            </div>
          ) : (
            <div className="divide-y divide-border">
              {CONFIGURABLE_APPROVAL_ACTIONS.map((action) => {
                const saved = workflows.find((item) => item.action === action) ?? {
                  action,
                  enabled: false,
                  requiredApprovals: 1,
                  approverIds: [],
                  expiresInHours: 72,
                };
                const open = expandedAction === action;
                return (
                  <WorkflowRow
                    key={`${action}:${JSON.stringify(saved)}`}
                    initial={saved}
                    admins={admins}
                    open={open}
                    onToggleOpen={() => setExpandedAction((curr) => (curr === action ? null : action))}
                    busy={busy === action}
                    disabled={busy !== null}
                    onSave={(workflow) => void save(workflow)}
                    disclosureTransition={transition.disclosure}
                  />
                );
              })}
            </div>
          )}
        </section>
      </section>
    </ReducedMotionConfig>
  );
}

function WorkflowRow({
  initial,
  admins,
  open,
  onToggleOpen,
  busy,
  disabled,
  onSave,
  disclosureTransition,
}: {
  initial: ApprovalWorkflowRow;
  admins: Admin[];
  open: boolean;
  onToggleOpen: () => void;
  busy: boolean;
  disabled: boolean;
  onSave: (workflow: ApprovalWorkflowRow) => void;
  disclosureTransition: { duration: number; ease: readonly [number, number, number, number] };
}) {
  const [draft, setDraft] = useState<ApprovalWorkflowRow>(() => ({
    ...initial,
    approverIds: initial.approverIds.filter((id) => admins.some((admin) => admin.userId === id)),
  }));

  const toggleApprover = (userId: string) =>
    setDraft((current) => ({
      ...current,
      approverIds: current.approverIds.includes(userId)
        ? current.approverIds.filter((id) => id !== userId)
        : [...current.approverIds, userId],
    }));

  const valid =
    !draft.enabled ||
    (draft.requiredApprovals >= 1 &&
      draft.approverIds.length >= draft.requiredApprovals &&
      draft.expiresInHours >= 1 &&
      draft.expiresInHours <= 720);

  const meta = ACTION_META[draft.action];

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggleOpen}
        className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-muted/25 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <StatusSwatch tone={initial.enabled ? "ok" : "neutral"} />
            <span className="text-sm font-medium text-foreground">{meta.title}</span>
          </div>
          <p className="mt-0.5 pl-4.5 text-xs text-muted-foreground">{meta.description}</p>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <span
            className={cn(
              "hidden rounded-md border px-2 py-0.5 text-xs font-medium tabular-nums sm:inline-flex",
              initial.enabled
                ? "border-ok/30 bg-ok-soft text-ok"
                : "border-border bg-muted/40 text-muted-foreground",
            )}
          >
            {initial.enabled
              ? `${countLabel(initial.requiredApprovals, "approval", "approvals")} · ${initial.expiresInHours}h`
              : "Off"}
          </span>
          <ChevronDown
            className={cn(
              "size-4 text-muted-foreground transition-transform duration-200",
              open && "rotate-180 text-foreground",
            )}
            aria-hidden
          />
        </div>
      </button>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={disclosureTransition}
            className="overflow-hidden border-t border-border bg-muted/20"
          >
            <form
              className="space-y-4 px-5 py-4"
              onSubmit={(event) => {
                event.preventDefault();
                onSave(draft);
              }}
            >
              <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-card px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-foreground">Require approval for this action</p>
                  <p className="text-xs text-muted-foreground">
                    When enabled, requests wait until enough selected admins approve.
                  </p>
                </div>
                <SettingsSwitch
                  checked={draft.enabled}
                  disabled={disabled}
                  onCheckedChange={(enabled) => setDraft({ ...draft, enabled })}
                  ariaLabel={`Enable approval rule for ${meta.title}`}
                />
              </div>

              <fieldset className="space-y-2">
                <legend className="text-xs font-medium text-muted-foreground">Designated approvers</legend>
                <div className="flex flex-wrap gap-2">
                  {admins.map((admin) => {
                    const selected = draft.approverIds.includes(admin.userId);
                    return (
                      <button
                        key={admin.userId}
                        type="button"
                        aria-pressed={selected}
                        disabled={disabled}
                        onClick={() => toggleApprover(admin.userId)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          selected
                            ? "border-primary bg-secondary text-primary"
                            : "border-border bg-card text-foreground hover:bg-muted/40",
                        )}
                      >
                        {selected ? <Check className="size-3.5" aria-hidden /> : null}
                        {admin.name}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="grid max-w-md grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor={`approvals-needed-${draft.action}`} className="text-xs font-medium text-muted-foreground">
                    Approvals needed
                  </Label>
                  <Input
                    id={`approvals-needed-${draft.action}`}
                    type="number"
                    min={1}
                    max={10}
                    value={draft.requiredApprovals}
                    onChange={(event) => setDraft({ ...draft, requiredApprovals: Number(event.target.value) })}
                    className="h-9 tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`approvals-expiry-${draft.action}`} className="text-xs font-medium text-muted-foreground">
                    Expires after (hours)
                  </Label>
                  <Input
                    id={`approvals-expiry-${draft.action}`}
                    type="number"
                    min={1}
                    max={720}
                    value={draft.expiresInHours}
                    onChange={(event) => setDraft({ ...draft, expiresInHours: Number(event.target.value) })}
                    className="h-9 tabular-nums"
                  />
                </div>
              </div>

              {!valid ? (
                <p className="text-xs font-medium text-destructive">
                  Select at least {draft.requiredApprovals} approver{draft.requiredApprovals === 1 ? "" : "s"} before enabling this rule.
                </p>
              ) : null}

              <div className="flex items-center gap-2 pt-1">
                <Button type="submit" size="sm" loading={busy} disabled={disabled || !valid}>
                  Save rule
                </Button>
                <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={onToggleOpen}>
                  Close
                </Button>
              </div>
            </form>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
