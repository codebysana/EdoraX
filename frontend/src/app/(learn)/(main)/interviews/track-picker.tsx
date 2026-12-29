"use client";

import { useEffect, useState } from "react";
import { Clock3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";
import { VoiceRoom } from "./voice-room";
import { interviewCatalog, type AttemptView, type InterviewTrackView } from "@/shared/api/interviews";

export function TrackPicker() {
  const [tracks, setTracks] = useState<InterviewTrackView[]>();
  const [selected, select] = useState<InterviewTrackView>();
  const [resumed, resume] = useState<AttemptView | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, refresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal, cache: "no-store" } as const;
    Promise.all([
      apiFetch<unknown>("/api/v1/interviews/tracks", options),
      apiFetch<{ attempt: AttemptView | null }>("/api/v1/interviews/attempts/active", options),
    ]).then(([data, { attempt }]) => {
      if (controller.signal.aborted) return;
      const catalog = interviewCatalog.parse(data);
      setTracks(catalog.tracks);
      resume(attempt);
      if (attempt) {
        const track = catalog.tracks.find((item) => item.id === attempt.trackId);
        select({
          id: attempt.trackId, name: track?.name ?? "Current", slug: track?.slug ?? "",
          topics: track?.topics ?? [], description: track?.description ?? "",
          durationSeconds: attempt.durationSeconds, inactivityTimeoutSeconds: attempt.inactivitySeconds,
        });
      }
    })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [retry]);

  if (failed) return <div role="alert">Could not load tracks. <Button onClick={() => { setFailed(false); refresh(retry + 1); }}>Try again</Button></div>;
  if (!tracks) return <p role="status">Loading interview tracks…</p>;
  if (!tracks.length && !selected) return <p role="status">No interview tracks are available right now.</p>;

  return (
    <div className="space-y-6">
      {!selected && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tracks.map((track) => (
          <button key={track.id} type="button"
            onClick={() => select(track)}
            className="flex flex-col gap-3 rounded-xl border bg-card p-5 text-left transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-primary">
            <span className="flex w-full items-center justify-between text-lg font-semibold">
              {track.name}
            </span>
            <span className="grow text-sm leading-6 text-muted-foreground">{track.description}</span>
            <span className="flex items-center gap-2 text-sm"><Clock3 aria-hidden size={15} />{Math.floor(track.durationSeconds / 60)} min {track.durationSeconds % 60 || ""}{track.durationSeconds % 60 ? " sec" : ""}</span>
          </button>
        ))}
      </div>}
      {selected && <section className="space-y-3 rounded-xl border p-5" aria-live="polite">
        <h2 className="text-xl font-semibold">{selected.name} interview</h2>
        <ul className="flex flex-wrap gap-2">{selected.topics.map((name) => <li key={name} className="rounded-md bg-muted px-2 py-1 text-sm">{name}</li>)}</ul>
        <p className="text-sm text-muted-foreground">Once the interviewer finishes speaking, {selected.inactivityTimeoutSeconds} seconds of silence will end your session.</p>
      </section>}
      {selected && <VoiceRoom key={selected.id} track={selected} resumed={resumed} leave={() => { resume(null); select(undefined); }} />}
    </div>
  );
}
