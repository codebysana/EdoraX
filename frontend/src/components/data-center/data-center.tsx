"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, ApiError } from "@/lib/api-client";
import {
  DATA_EXPORT_CATEGORIES,
  DATA_EXPORT_CATEGORY_INFO,
  type DataCenterOverview,
  type DataExportCategory,
  type DataExportStatus,
} from "@/shared/api/data-center";

const STATUS_LABEL: Record<DataExportStatus, string> = {
  QUEUED: "Waiting to start",
  PROCESSING: "Preparing",
  READY: "Ready to download",
  FAILED: "Failed. Request it again.",
  EXPIRED: "Expired",
};

const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" });
const size = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
const errorText = (error: unknown) => (error instanceof ApiError ? error.message : "Something went wrong. Try again.");

export function DataCenter({ initial }: { initial: DataCenterOverview }) {
  const [data, setData] = useState(initial);
  const [selected, setSelected] = useState<DataExportCategory[]>([...DATA_EXPORT_CATEGORIES]);
  const [secret, setSecret] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ section: "export" | "deletion"; message: string } | null>(null);

  const refresh = useCallback(async () => setData(await apiFetch<DataCenterOverview>("/api/v1/data-center")), []);
  const working = data.exports.some((e) => e.status === "QUEUED" || e.status === "PROCESSING");

  useEffect(() => {
    if (!working) return;
    const timer = setInterval(() => void refresh().catch(() => undefined), 5000);
    return () => clearInterval(timer);
  }, [working, refresh]);

  async function run(section: "export" | "deletion", action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await refresh();
    } catch (caught) {
      setError({ section, message: errorText(caught) });
    } finally {
      setBusy(false);
    }
  }

  const deletion = data.deletion;
  const pending = deletion?.status === "PENDING";
  const errorFor = (section: "export" | "deletion") =>
    error?.section === section ? (
      <p role="alert" className="text-sm text-destructive">
        {error.message}
      </p>
    ) : null;

  return (
    <div className="mt-6 space-y-6">
      <section aria-labelledby="export-title" className="space-y-4 rounded-2xl border bg-card p-6">
        <h2 id="export-title" className="text-lg font-semibold">
          Export your data
        </h2>
        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="sr-only">What to include</legend>
          {DATA_EXPORT_CATEGORIES.map((category) => (
            <label key={category} className="flex gap-3 text-sm">
              <input
                type="checkbox"
                className="mt-1 size-4 shrink-0 accent-primary"
                checked={selected.includes(category)}
                onChange={(event) =>
                  setSelected((current) =>
                    event.target.checked ? [...current, category] : current.filter((c) => c !== category),
                  )
                }
              />
              <span>
                <span className="font-medium">{DATA_EXPORT_CATEGORY_INFO[category].label}</span>
                <span className="block text-muted-foreground">{DATA_EXPORT_CATEGORY_INFO[category].description}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <Button
          disabled={busy || working || selected.length === 0}
          onClick={() =>
            void run("export", () => apiFetch("/api/v1/data-center/exports", { method: "POST", json: { categories: selected } }))
          }
        >
          {working ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {working ? "Preparing your export" : "Request export"}
        </Button>
        {errorFor("export")}

        {data.exports.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No exports yet. Each download stays available for {data.exportLinkDays} days.
          </p>
        ) : (
          <ul aria-live="polite" className="divide-y border-t">
            {data.exports.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <p className="font-medium">{STATUS_LABEL[item.status]}</p>
                  <p className="text-muted-foreground">
                    Requested {date(item.createdAt)}
                    {item.status === "READY" && item.expiresAt ? `, available until ${date(item.expiresAt)}` : ""}
                  </p>
                </div>
                {item.downloadPath ? (
                  <a href={item.downloadPath} download className={buttonVariants({ variant: "outline" })}>
                    <Download aria-hidden /> Download{item.sizeBytes ? ` (${size(item.sizeBytes)})` : ""}
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="deletion-title" className="space-y-4 rounded-2xl border border-destructive/30 bg-card p-6">
        <h2 id="deletion-title" className="text-lg font-semibold">
          Delete your account
        </h2>
        {pending ? (
          <>
            <p className="text-sm leading-6">
              Your deletion request from {date(deletion.requestedAt)} is pending. It will not be processed before{" "}
              {date(deletion.scheduledFor)}.
            </p>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => void run("deletion", () => apiFetch("/api/v1/data-center/deletion/cancel", { method: "POST" }))}
            >
              Cancel deletion request
            </Button>
          </>
        ) : (
          <>
            <p className="text-sm leading-6 text-muted-foreground">
              You can cancel for at least {data.deletionGraceDays} days after asking. Some records, such as payments, may be
              kept where the law requires it. Download your data first if you want a copy.
            </p>
            {deletion?.status === "REJECTED" ? (
              <p className="text-sm">Your last request was rejected: {deletion.history.at(-1)?.note}</p>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="deletion-secret">{data.hasPassword ? "Your password" : `Type ${data.email} to confirm`}</Label>
              <Input
                id="deletion-secret"
                type={data.hasPassword ? "password" : "email"}
                autoComplete={data.hasPassword ? "current-password" : "off"}
                value={secret}
                onChange={(event) => setSecret(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="deletion-reason">Reason (optional)</Label>
              <Input id="deletion-reason" maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
            </div>
            <Button
              variant="destructive"
              disabled={busy || !secret}
              onClick={() =>
                void run("deletion", async () => {
                  await apiFetch("/api/v1/data-center/deletion", {
                    method: "POST",
                    json: { [data.hasPassword ? "password" : "confirmEmail"]: secret, reason },
                  });
                  setSecret("");
                })
              }
            >
              Request account deletion
            </Button>
          </>
        )}
        {errorFor("deletion")}
      </section>
    </div>
  );
}
