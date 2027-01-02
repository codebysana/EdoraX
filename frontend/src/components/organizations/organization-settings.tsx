"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, KeyRound, Lock, RotateCw } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ReducedMotionConfig, useMotionTokens } from "@animate-ui/react/utils/motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api-client";
import { APPROVAL_SENT_MESSAGE, isHeldForApproval, organizationErrorText } from "@/lib/organizations";
import type { OrganizationDetail, OrganizationPolicySettings } from "@/shared/api/organizations";
import type { IssuedCredential } from "@/shared/api/admin";
import { CredentialReveal } from "@/components/admin/credential-reveal";
import { OrganizationSso } from "@/components/organizations/organization-sso";
import { SettingsSwitch, StatusSwatch, UnderlineTabBar } from "./company-dashboard-primitives";

type SettingsTab = "general" | "policies" | "sso" | "api";

const SELECT_CLASS =
  "h-10 w-full max-w-md rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-60";

export function OrganizationSettings({ detail }: { detail: OrganizationDetail }) {
  const router = useRouter();
  const { transition } = useMotionTokens();
  const [tab, setTab] = useState<SettingsTab>("general");

  // Scoped state per form so saving name never mirrors messages inside the domain card
  const [name, setName] = useState(detail.name);
  const [nameBusy, setNameBusy] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameSaved, setNameSaved] = useState<string | null>(null);

  const [domain, setDomain] = useState(detail.emailDomain ?? "");
  const [domainBusy, setDomainBusy] = useState(false);
  const [domainError, setDomainError] = useState<string | null>(null);
  const [domainSaved, setDomainSaved] = useState<string | null>(null);

  const [credBusy, setCredBusy] = useState(false);
  const [credError, setCredError] = useState<string | null>(null);
  const [credMessage, setCredMessage] = useState<string | null>(null);
  const [credential, setCredential] = useState<IssuedCredential | null>(null);

  const saveName = async (event: React.FormEvent) => {
    event.preventDefault();
    setNameError(null);
    setNameSaved(null);
    if (!name.trim()) return setNameError("Give the organization a name.");
    setNameBusy(true);
    try {
      await apiFetch<OrganizationDetail>(`/api/v1/organizations/${encodeURIComponent(detail.id)}`, {
        method: "PATCH",
        json: { name: name.trim() },
      });
      setNameSaved("Organization name updated.");
      router.refresh();
    } catch (e) {
      setNameError(organizationErrorText(e));
    } finally {
      setNameBusy(false);
    }
  };

  const saveDomain = async (event: React.FormEvent) => {
    event.preventDefault();
    setDomainError(null);
    setDomainSaved(null);
    setDomainBusy(true);
    try {
      const result = await apiFetch<unknown>(`/api/v1/organizations/${encodeURIComponent(detail.id)}/email-domain`, {
        method: "PATCH",
        json: { emailDomain: domain.trim() || null },
      });
      setDomainSaved(isHeldForApproval(result) ? APPROVAL_SENT_MESSAGE : "Email domain updated.");
      router.refresh();
    } catch (e) {
      setDomainError(organizationErrorText(e));
    } finally {
      setDomainBusy(false);
    }
  };

  const rotateCredential = async () => {
    if (!window.confirm("Rotate organization API credentials? The current key will stop working immediately.")) return;
    setCredBusy(true);
    setCredError(null);
    setCredMessage(null);
    try {
      const result = await apiFetch<IssuedCredential>(
        `/api/v1/organizations/${encodeURIComponent(detail.id)}/credentials/rotate`,
        { method: "POST" },
      );
      setCredential(result);
      setCredMessage("Credentials rotated. Save the new secret now; it is only shown once.");
    } catch (e) {
      setCredError(organizationErrorText(e));
    } finally {
      setCredBusy(false);
    }
  };

  const joinModeSummary =
    detail.policy.effective.joinMode === "DOMAIN_AUTO_JOIN"
      ? `Verified ${detail.type === "COMPANY" ? "employee" : "learner"} auto-join`
      : detail.policy.effective.joinMode === "APPROVAL_REQUIRED"
        ? "Domain requests need admin approval"
        : "Invitation only";

  return (
    <ReducedMotionConfig>
      <section aria-label="Settings" className="space-y-6">
        {/* Compact utility header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">Workspace settings</h2>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground tabular-nums">
              <StatusSwatch tone="cobalt" />
              Policy v{detail.policy.version} · {joinModeSummary}
            </span>
          </div>
        </div>

        {/* Clean underline sub-navigation replacing 5 giant stacked cards */}
        <UnderlineTabBar
          id="organization-settings-tabs"
          label="Settings sections"
          value={tab}
          onChange={setTab}
          options={[
            { value: "general", label: "General" },
            { value: "policies", label: "Policies" },
            { value: "sso", label: "Single sign-on" },
            { value: "api", label: "API credentials" },
          ]}
        />

        <AnimatePresence mode="wait" initial={false}>
          {tab === "general" ? (
            <motion.div
              key="general"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={transition.fade}
              className="space-y-6"
            >
              {/* Workspace identity summary strip */}
              <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-4">
                <div className="border-b border-r border-border px-5 py-3.5 lg:border-b-0">
                  <span className="text-xs font-medium text-muted-foreground">Workspace type</span>
                  <p className="mt-1 text-sm font-semibold text-foreground">
                    {detail.type === "COMPANY" ? "Company" : "Education"}
                  </p>
                </div>
                <div className="border-b border-border px-5 py-3.5 lg:border-b-0 lg:border-r">
                  <span className="text-xs font-medium text-muted-foreground">Email domain</span>
                  <p className="mt-1 truncate text-sm font-semibold text-foreground">
                    {detail.emailDomain ?? "Not configured"}
                  </p>
                </div>
                <div className="border-r border-border px-5 py-3.5">
                  <span className="text-xs font-medium text-muted-foreground">Join mode</span>
                  <p className="mt-1 truncate text-sm font-semibold text-foreground">{joinModeSummary}</p>
                </div>
                <div className="px-5 py-3.5">
                  <span className="text-xs font-medium text-muted-foreground">Members</span>
                  <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">{detail.members.length}</p>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                {/* Organization name card */}
                <form
                  onSubmit={(event) => void saveName(event)}
                  className="flex flex-col rounded-xl border border-border bg-card p-5"
                >
                  <div className="border-b border-border pb-3.5">
                    <h3 className="text-sm font-semibold text-foreground">Organization name</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Displayed across your workspace header, invites, and certificates.
                    </p>
                  </div>
                  <div className="mt-4 flex-1 space-y-1.5">
                    <Label htmlFor="organization-rename" className="text-xs font-medium text-muted-foreground">
                      Display name
                    </Label>
                    <Input
                      id="organization-rename"
                      value={name}
                      onChange={(event) => {
                        setName(event.target.value);
                        setNameSaved(null);
                      }}
                      maxLength={120}
                    />
                  </div>
                  {nameError ? <p role="alert" className="mt-3 text-xs text-destructive">{nameError}</p> : null}
                  {nameSaved ? (
                    <p role="status" className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-ok">
                      <Check className="size-3.5" aria-hidden /> {nameSaved}
                    </p>
                  ) : null}
                  <div className="mt-4">
                    <Button type="submit" size="sm" loading={nameBusy} disabled={nameBusy || name.trim() === detail.name}>
                      Save name
                    </Button>
                  </div>
                </form>

                {/* Email domain card */}
                <form
                  onSubmit={(event) => void saveDomain(event)}
                  className="flex flex-col rounded-xl border border-border bg-card p-5"
                >
                  <div className="border-b border-border pb-3.5">
                    <h3 className="text-sm font-semibold text-foreground">Email domain</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Used for domain routing. Auto-join activates only after verifying the same domain under Single sign-on.
                    </p>
                  </div>
                  <div className="mt-4 flex-1 space-y-1.5">
                    <Label htmlFor="organization-email-domain" className="text-xs font-medium text-muted-foreground">
                      Company domain
                    </Label>
                    <Input
                      id="organization-email-domain"
                      value={domain}
                      onChange={(event) => {
                        setDomain(event.target.value);
                        setDomainSaved(null);
                      }}
                      maxLength={253}
                      placeholder="company.com"
                    />
                  </div>
                  {domainError ? <p role="alert" className="mt-3 text-xs text-destructive">{domainError}</p> : null}
                  {domainSaved ? (
                    <p role="status" className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-ok">
                      <Check className="size-3.5" aria-hidden /> {domainSaved}
                    </p>
                  ) : null}
                  <div className="mt-4">
                    <Button type="submit" size="sm" variant="outline" loading={domainBusy} disabled={domainBusy}>
                      Save domain
                    </Button>
                  </div>
                </form>
              </div>
            </motion.div>
          ) : tab === "policies" ? (
            <motion.div
              key="policies"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={transition.fade}
            >
              <OrganizationPolicySettingsPanel detail={detail} />
            </motion.div>
          ) : tab === "sso" ? (
            <motion.div
              key="sso"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={transition.fade}
            >
              <OrganizationSso organizationId={detail.id} />
            </motion.div>
          ) : (
            <motion.div
              key="api"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={transition.fade}
              className="space-y-4"
            >
              <section aria-label="Integration credentials" className="rounded-xl border border-border bg-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <KeyRound className="size-4 text-primary" aria-hidden />
                      <h3 className="text-sm font-semibold text-foreground">Integration credentials</h3>
                    </div>
                    <p className="max-w-xl text-xs leading-5 text-muted-foreground">
                      Authenticate server-to-server requests for {detail.name}. Rotating credentials immediately invalidates the old key and displays the new secret once.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    loading={credBusy}
                    disabled={credBusy}
                    onClick={() => void rotateCredential()}
                  >
                    <RotateCw className="mr-1.5 size-3.5" aria-hidden />
                    Rotate credentials
                  </Button>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/25 px-4 py-3">
                  <div>
                    <span className="block text-[11px] font-medium text-muted-foreground">Active access key</span>
                    <code className="mt-0.5 block font-mono text-xs text-foreground">
                      {detail.activeApiKey ?? "No active key issued"}
                    </code>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <StatusSwatch tone={detail.activeApiKey ? "ok" : "neutral"} className="size-1.5" />
                    {detail.activeApiKey ? "Active" : "Not issued"}
                  </span>
                </div>

                {credError ? <p role="alert" className="mt-3 text-xs text-destructive">{credError}</p> : null}
                {credMessage ? (
                  <p role="status" className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-ok">
                    <Check className="size-3.5" aria-hidden /> {credMessage}
                  </p>
                ) : null}
              </section>

              {credential ? (
                <CredentialReveal
                  key={credential.accessKey}
                  accessKey={credential.accessKey}
                  secret={credential.secret}
                />
              ) : null}
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </ReducedMotionConfig>
  );
}

function OrganizationPolicySettingsPanel({ detail }: { detail: OrganizationDetail }) {
  const router = useRouter();
  const [settings, setSettings] = useState<OrganizationPolicySettings>(detail.policy.settings);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const policy = detail.policy;

  const isCompany = detail.type === "COMPANY";
  const groupPlural = isCompany ? "teams" : "classes";
  const memberPlural = isCompany ? "employees" : "learners";
  const leadPlural = isCompany ? "managers and mentors" : "instructors";

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const updated = await apiFetch<OrganizationDetail["policy"]>(
        `/api/v1/organizations/${encodeURIComponent(detail.id)}/policy`,
        { method: "PUT", json: settings },
      );
      setSettings(updated.settings);
      setMessage(`Policy version ${updated.version} saved.`);
      router.refresh();
    } catch (e) {
      setError(organizationErrorText(e));
    } finally {
      setBusy(false);
    }
  }

  const locked = (key: keyof OrganizationPolicySettings) =>
    Object.prototype.hasOwnProperty.call(policy.platformOverrides, key);

  const effectiveBool = (key: "instructorsCanCreateClasses" | "learnersCanJoinClasses" | "reportsEnabled" | "csvExportsEnabled" | "certificatesEnabled") =>
    locked(key) ? policy.effective[key] : settings[key];

  const toggles: Array<{
    key: "instructorsCanCreateClasses" | "learnersCanJoinClasses" | "reportsEnabled" | "csvExportsEnabled" | "certificatesEnabled";
    title: string;
    description: string;
  }> = [
    {
      key: "instructorsCanCreateClasses",
      title: `Allow ${leadPlural} to create ${groupPlural}`,
      description: `Let non-admin staff create new ${groupPlural} and manage assigned courses.`,
    },
    {
      key: "learnersCanJoinClasses",
      title: `Allow ${memberPlural} to join with a code`,
      description: `Permit ${memberPlural} to enter a join code to enroll into an open ${isCompany ? "team" : "class"}.`,
    },
    {
      key: "reportsEnabled",
      title: "Organization reports & scheduled emails",
      description: "Enable analytics exports and automated weekly training digests.",
    },
    {
      key: "csvExportsEnabled",
      title: "CSV report downloads",
      description: "Allow admins and leads to export learner progress and compliance tables as CSV.",
    },
    {
      key: "certificatesEnabled",
      title: `Issue ${detail.name} certificates`,
      description: `Learners completing organization-owned courses receive a certificate in ${detail.name}'s name. Already-issued certificates keep their original name.`,
    },
  ];

  return (
    <form onSubmit={(event) => void save(event)} className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-5 py-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Workspace policies</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Control membership rules, seat limits, reporting, and certificates. Platform overrides take precedence.
          </p>
        </div>
        <span className="text-xs font-medium tabular-nums text-muted-foreground">Version {policy.version}</span>
      </div>

      {/* Membership & seat limit selects */}
      <div className="grid gap-4 border-b border-border p-5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="policy-join-mode" className="text-xs font-medium text-muted-foreground">
              Membership join mode
            </Label>
            {locked("joinMode") ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <Lock className="size-3" aria-hidden /> Managed by support
              </span>
            ) : null}
          </div>
          <select
            id="policy-join-mode"
            disabled={busy || locked("joinMode")}
            value={locked("joinMode") ? policy.effective.joinMode : settings.joinMode}
            onChange={(e) => {
              setSettings({ ...settings, joinMode: e.target.value as OrganizationPolicySettings["joinMode"] });
              setMessage(null);
            }}
            className={SELECT_CLASS}
          >
            <option value="DOMAIN_AUTO_JOIN">Verified email domain auto-join</option>
            <option value="APPROVAL_REQUIRED">Verified email domain requires admin approval</option>
            <option value="INVITE_ONLY">Invitation only</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="policy-seat-behavior" className="text-xs font-medium text-muted-foreground">
              When a course seat pool is full
            </Label>
            {locked("fullSeatBehavior") ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <Lock className="size-3" aria-hidden /> Managed by support
              </span>
            ) : null}
          </div>
          <select
            id="policy-seat-behavior"
            disabled={busy || locked("fullSeatBehavior")}
            value={locked("fullSeatBehavior") ? policy.effective.fullSeatBehavior : settings.fullSeatBehavior}
            onChange={(e) => {
              setSettings({
                ...settings,
                fullSeatBehavior: e.target.value as OrganizationPolicySettings["fullSeatBehavior"],
              });
              setMessage(null);
            }}
            className={SELECT_CLASS}
          >
            <option value="UNPAID_JOIN">Allow join without a funded seat</option>
            <option value="REJECT">Reject join when seats are full</option>
          </select>
        </div>
      </div>

      {/* Crisp toggle rows */}
      <div className="divide-y divide-border">
        {toggles.map((item) => {
          const isLocked = locked(item.key);
          const isChecked = effectiveBool(item.key);
          return (
            <div key={item.key} className="flex items-center justify-between gap-4 px-5 py-3.5">
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor={`policy-${item.key}`} className="text-sm font-medium text-foreground">
                    {item.title}
                  </label>
                  {isLocked ? (
                    <span className="inline-flex items-center gap-1 rounded border border-border bg-muted/50 px-1.5 py-0.5 text-[11px] text-muted-foreground">
                      <Lock className="size-2.5" aria-hidden /> Support managed
                    </span>
                  ) : null}
                </div>
                <p className="text-xs leading-5 text-muted-foreground">{item.description}</p>
              </div>
              <SettingsSwitch
                id={`policy-${item.key}`}
                checked={isChecked}
                disabled={busy || isLocked}
                ariaLabel={item.title}
                onCheckedChange={(checked) => {
                  setSettings({ ...settings, [item.key]: checked });
                  setMessage(null);
                }}
              />
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/20 px-5 py-3.5">
        <div className="min-h-5">
          {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
          {message ? (
            <p role="status" className="inline-flex items-center gap-1.5 text-xs font-medium text-ok">
              <Check className="size-3.5" aria-hidden /> {message}
            </p>
          ) : null}
        </div>
        <Button type="submit" size="sm" loading={busy} disabled={busy}>
          Save policies
        </Button>
      </div>
    </form>
  );
}
