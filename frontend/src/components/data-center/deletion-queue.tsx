"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, ApiError } from "@/lib/api-client";
import type { AdminDeletionRequestItem } from "@/shared/api/data-center";

const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" });

export function DeletionQueue({ initial }: { initial: AdminDeletionRequestItem[] }) {
  const [requests, setRequests] = useState(initial);
  if (!requests.length) return <p className="text-sm text-muted-foreground">No pending deletion requests.</p>;
  return (
    <ul className="space-y-4">
      {requests.map((request) => (
        <DeletionRow
          key={request.id}
          request={request}
          onResolved={() => setRequests((current) => current.filter((r) => r.id !== request.id))}
        />
      ))}
    </ul>
  );
}

function DeletionRow({ request, onResolved }: { request: AdminDeletionRequestItem; onResolved: () => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The API enforces the grace period; this only explains a disabled button.
  const [due] = useState(() => new Date(request.scheduledFor) <= new Date());

  async function resolve(status: "COMPLETED" | "REJECTED") {
    if (status === "COMPLETED" && !window.confirm(`Permanently erase the data of ${request.email}?`)) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/data-center/admin/deletions/${request.id}/resolve`, { method: "POST", json: { status, note } });
      onResolved();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="space-y-3 rounded-2xl border bg-card p-5">
      <div>
        <p className="font-semibold">{request.email}</p>
        <p className="text-sm text-muted-foreground">
          Requested {date(request.requestedAt)}. {due ? "Ready to process." : `Can be completed from ${date(request.scheduledFor)}.`}
        </p>
        {request.reason ? <p className="mt-1 text-sm">{request.reason}</p> : null}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`note-${request.id}`}>Note (the user sees it if you reject)</Label>
        <Input id={`note-${request.id}`} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="destructive" disabled={busy || !due || !note.trim()} onClick={() => void resolve("COMPLETED")}>
          Erase account
        </Button>
        <Button variant="outline" disabled={busy || !note.trim()} onClick={() => void resolve("REJECTED")}>
          Reject request
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </li>
  );
}
