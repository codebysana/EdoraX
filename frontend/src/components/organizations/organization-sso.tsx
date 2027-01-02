"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api-client";
import { copyToClipboard } from "@/lib/clipboard";
import { StatusSwatch } from "./company-dashboard-primitives";

type Role = "ADMIN" | "MENTOR" | "LEARNER";
type Connection = {
  provider: "GOOGLE" | "ENTRA";
  clientId: string;
  tenantId: string | null;
  domain: string;
  domainRecord: string;
  domainVerifiedAt: string | null;
  enabled: boolean;
  defaultRole: Role;
  roleMappings: Record<string, Role>;
  lastSuccessAt: string | null;
  lastError: string | null;
  hasScimToken: boolean;
  required: boolean;
};
type View = { connection: Connection | null; redirectUri: string };

const EMPTY = {
  provider: "GOOGLE",
  clientId: "",
  clientSecret: "",
  tenantId: "",
  domain: "",
  defaultRole: "LEARNER",
  mappings: "",
};

const SELECT_CLASS =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30";

/** "value=ROLE" lines to the API's role mapping object. */
function parseMappings(text: string) {
  return Object.fromEntries(
    text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const at = line.lastIndexOf("=");
        return [line.slice(0, at).trim(), line.slice(at + 1).trim().toUpperCase()];
      }),
  );
}

export function OrganizationSso({ organizationId }: { organizationId: string }) {
  const base = `/api/v1/organizations/${encodeURIComponent(organizationId)}/sso`;
  const [view, setView] = useState<View | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [scim, setScim] = useState<{ token: string; baseUrl: string } | null>(null);

  const copyValue = async (key: string, text: string) => {
    await copyToClipboard(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1800);
  };

  const createScimToken = async () => {
    if (view?.connection?.hasScimToken && !window.confirm("Replace the SCIM token? The old one stops working.")) return;
    setBusy(true);
    setError(null);
    try {
      setScim(await apiFetch<{ token: string; baseUrl: string }>(`${base}/scim-token`, { method: "POST" }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const apply = (next: View) => {
    setView(next);
    const c = next.connection;
    if (c) {
      setForm({
        provider: c.provider,
        clientId: c.clientId,
        clientSecret: "",
        tenantId: c.tenantId ?? "",
        domain: c.domain,
        defaultRole: c.defaultRole,
        mappings: Object.entries(c.roleMappings)
          .map(([value, role]) => `${value}=${role}`)
          .join("\n"),
      });
    }
  };

  useEffect(() => {
    apiFetch<View>(base)
      .then(apply)
      .catch((e: Error) => setError(e.message));
  }, [base]);

  const run = async (path: string, method: string, json?: unknown, note?: string) => {
    setBusy(true);
    setError(null);
    setSavedNote(null);
    try {
      apply(await apiFetch<View>(`${base}${path}`, { method, json }));
      if (note) setSavedNote(note);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    void run(
      "",
      "PUT",
      {
        provider: form.provider,
        clientId: form.clientId,
        clientSecret: form.clientSecret || undefined,
        tenantId: form.provider === "ENTRA" ? form.tenantId : undefined,
        domain: form.domain,
        defaultRole: form.defaultRole,
        roleMappings: parseMappings(form.mappings),
      },
      "SSO configuration saved.",
    );
  };

  const connection = view?.connection;
  const statusBadge = !connection
    ? { label: "Not configured", tone: "neutral" as const }
    : connection.required
      ? { label: "Mandatory", tone: "ok" as const }
      : connection.enabled
        ? { label: "Active", tone: "ok" as const }
        : { label: "Configured (off)", tone: "cobalt" as const };

  return (
    <div className="space-y-6">
      {/* Main SSO configuration card */}
      <section aria-label="Single sign-on" className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Shield className="size-4 text-primary" aria-hidden />
              <h3 className="text-sm font-semibold text-foreground">Single sign-on (SSO)</h3>
            </div>
            <p className="text-xs text-muted-foreground">
              Connect Google Workspace or Microsoft Entra ID for verified domain sign-in and SCIM provisioning.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/35 px-2.5 py-1 text-xs font-medium text-foreground">
            <StatusSwatch tone={statusBadge.tone} className="size-1.5" />
            {statusBadge.label}
          </span>
        </div>

        {/* Copyable Redirect URI bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/20 px-5 py-3">
          <div className="min-w-0">
            <span className="block text-[11px] font-medium text-muted-foreground">Callback / Redirect URI</span>
            <code className="mt-0.5 block break-all font-mono text-xs text-foreground">
              {view?.redirectUri ?? "Loading…"}
            </code>
          </div>
          {view?.redirectUri ? (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => void copyValue("redirect", view.redirectUri)}
            >
              {copiedKey === "redirect" ? (
                <>
                  <Check className="mr-1 size-3 text-ok" aria-hidden /> Copied
                </>
              ) : (
                <>
                  <Copy className="mr-1 size-3" aria-hidden /> Copy URI
                </>
              )}
            </Button>
          ) : null}
        </div>

        <form onSubmit={save} className="space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sso-provider" className="text-xs font-medium text-muted-foreground">
                Identity provider
              </Label>
              <select
                id="sso-provider"
                className={SELECT_CLASS}
                value={form.provider}
                onChange={(e) => setForm({ ...form, provider: e.target.value })}
              >
                <option value="GOOGLE">Google Workspace</option>
                <option value="ENTRA">Microsoft Entra ID</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sso-domain" className="text-xs font-medium text-muted-foreground">
                Company email domain
              </Label>
              <Input
                id="sso-domain"
                required
                placeholder="acme.com"
                value={form.domain}
                onChange={(e) => setForm({ ...form, domain: e.target.value })}
                autoComplete="off"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sso-clientId" className="text-xs font-medium text-muted-foreground">
                Client ID
              </Label>
              <Input
                id="sso-clientId"
                required
                value={form.clientId}
                onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                autoComplete="off"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sso-clientSecret" className="text-xs font-medium text-muted-foreground">
                {connection ? "Client secret (leave blank to keep current)" : "Client secret"}
              </Label>
              <Input
                id="sso-clientSecret"
                type="password"
                required={!connection}
                value={form.clientSecret}
                onChange={(e) => setForm({ ...form, clientSecret: e.target.value })}
                autoComplete="off"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sso-role" className="text-xs font-medium text-muted-foreground">
                Default role for new SSO users
              </Label>
              <select
                id="sso-role"
                className={SELECT_CLASS}
                value={form.defaultRole}
                onChange={(e) => setForm({ ...form, defaultRole: e.target.value })}
              >
                <option value="LEARNER">Learner</option>
                <option value="MENTOR">Mentor</option>
              </select>
            </div>

            {form.provider === "ENTRA" ? (
              <div className="space-y-1.5">
                <Label htmlFor="sso-tenantId" className="text-xs font-medium text-muted-foreground">
                  Microsoft Entra Tenant ID
                </Label>
                <Input
                  id="sso-tenantId"
                  required
                  value={form.tenantId}
                  onChange={(e) => setForm({ ...form, tenantId: e.target.value })}
                  autoComplete="off"
                />
              </div>
            ) : null}
          </div>

          {form.provider === "ENTRA" ? (
            <div className="space-y-1.5">
              <Label htmlFor="sso-mappings" className="text-xs font-medium text-muted-foreground">
                Role mappings (one per line: groupId=ADMIN, MENTOR, or LEARNER)
              </Label>
              <textarea
                id="sso-mappings"
                rows={3}
                className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                value={form.mappings}
                onChange={(e) => setForm({ ...form, mappings: e.target.value })}
              />
            </div>
          ) : null}

          {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
          {savedNote ? (
            <p role="status" className="inline-flex items-center gap-1.5 text-xs font-medium text-ok">
              <Check className="size-3.5" aria-hidden /> {savedNote}
            </p>
          ) : null}

          <div>
            <Button type="submit" size="sm" loading={busy} disabled={busy}>
              Save SSO configuration
            </Button>
          </div>
        </form>
      </section>

      {/* Verification, enforcement & SCIM controls (shown once a connection is saved) */}
      {connection ? (
        <section aria-label="Domain verification and enforcement" className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {/* Step 1: Domain verification */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <StatusSwatch tone={connection.domainVerifiedAt ? "ok" : "cobalt"} />
                <p className="text-sm font-semibold text-foreground">
                  Domain verification ({connection.domain})
                </p>
              </div>
              {connection.domainVerifiedAt ? (
                <p className="pl-4 text-xs text-muted-foreground">Domain ownership verified.</p>
              ) : (
                <div className="space-y-1.5 pl-4">
                  <p className="text-xs text-muted-foreground">
                    Add this DNS TXT record on <span className="font-medium text-foreground">{connection.domain}</span>:
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="break-all rounded border border-border bg-muted/35 px-2 py-1 font-mono text-xs text-foreground">
                      {connection.domainRecord}
                    </code>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => void copyValue("dns", connection.domainRecord)}
                    >
                      {copiedKey === "dns" ? "Copied" : "Copy TXT"}
                    </Button>
                  </div>
                </div>
              )}
            </div>
            {!connection.domainVerifiedAt ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void run("/verify-domain", "POST", undefined, "Domain verification checked.")}
              >
                Verify domain
              </Button>
            ) : null}
          </div>

          {/* Step 2: Enable / disable SSO */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-foreground">SSO sign-in</p>
              <p className="text-xs text-muted-foreground">
                Status: {connection.enabled ? "On" : "Off"}
                {connection.lastSuccessAt
                  ? ` · Last sign-in ${new Date(connection.lastSuccessAt).toLocaleString()}`
                  : ""}
              </p>
              {connection.lastError ? (
                <p className="text-xs font-medium text-destructive">Last error: {connection.lastError}</p>
              ) : null}
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy || !connection.domainVerifiedAt}
              onClick={() =>
                void run(
                  "/enabled",
                  "PATCH",
                  { enabled: !connection.enabled },
                  connection.enabled ? "SSO turned off." : "SSO turned on.",
                )
              }
            >
              {connection.enabled ? "Turn off SSO" : "Turn on SSO"}
            </Button>
          </div>

          {/* Step 3: Mandatory SSO enforcement */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
            <div className="max-w-xl space-y-0.5">
              <p className="text-sm font-medium text-foreground">Mandatory SSO enforcement</p>
              <p className="text-xs leading-5 text-muted-foreground">
                {connection.required
                  ? "SSO is mandatory. Password, magic link, and standard Google sign-in are blocked for your domain (except org admins and 2FA accounts)."
                  : "Other sign-in methods still work. Sign in once with SSO before making it mandatory."}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy || (!connection.required && (!connection.enabled || !connection.lastSuccessAt))}
              onClick={() => {
                if (
                  !connection.required &&
                  !window.confirm("Make SSO mandatory? People on your domain will be signed out and must use SSO.")
                ) {
                  return;
                }
                void run(
                  "/required",
                  "PATCH",
                  { required: !connection.required },
                  connection.required ? "SSO is now optional." : "SSO is now mandatory.",
                );
              }}
            >
              {connection.required ? "Make SSO optional" : "Make SSO mandatory"}
            </Button>
          </div>

          {/* Step 4: SCIM provisioning */}
          {connection.domainVerifiedAt ? (
            <div className="space-y-3 px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-foreground">SCIM user provisioning</p>
                  <p className="text-xs text-muted-foreground">
                    Automatically create and deactivate users from your identity provider.
                  </p>
                </div>
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void createScimToken()}>
                  {connection.hasScimToken ? "Rotate SCIM token" : "Create SCIM token"}
                </Button>
              </div>
              {scim ? (
                <div role="status" className="space-y-2 rounded-lg border border-ok/30 bg-ok-soft/40 p-3.5 text-xs">
                  <p className="font-medium text-ok">Copy now — this token is only shown once.</p>
                  <p className="break-all text-foreground">
                    <span className="font-medium text-muted-foreground">Tenant URL:</span>{" "}
                    <code className="font-mono">{scim.baseUrl}</code>
                  </p>
                  <p className="break-all text-foreground">
                    <span className="font-medium text-muted-foreground">Secret token:</span>{" "}
                    <code className="font-mono">{scim.token}</code>
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
