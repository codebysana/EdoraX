"use client";

import { useEffect, useState } from "react";
import { Timer } from "lucide-react";
import { clockText } from "@/lib/games/format";

/**
 * Shows the running time, starting from what the server says has passed. It is only a display:
 * the time that counts is measured on the server. Remount it (with a key) to set it again.
 */
export function GameClock({ startSeconds, finalSeconds }: { startSeconds: number; finalSeconds: number | null }) {
  const [seconds, setSeconds] = useState(startSeconds);
  useEffect(() => {
    if (finalSeconds !== null) return;
    const zero = Date.now() - startSeconds * 1000;
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - zero) / 1000)), 250);
    return () => window.clearInterval(timer);
  }, [startSeconds, finalSeconds]);
  return (
    <span role="timer" aria-label="Your time" className="inline-flex items-center gap-2 font-heading text-xl tabular-nums">
      <Timer aria-hidden className="size-5 text-primary" />
      {clockText(finalSeconds ?? seconds)}
    </span>
  );
}
