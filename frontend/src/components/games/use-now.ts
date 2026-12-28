"use client";

import { useSyncExternalStore } from "react";

const STEP_MS = 15_000;

function subscribe(onChange: () => void) {
  const timer = window.setInterval(onChange, STEP_MS);
  return () => window.clearInterval(timer);
}

/** The time to the nearest 15 seconds. Null on the server, where the reader's clock is unknown. */
export function useNow(): number | null {
  return useSyncExternalStore(subscribe, () => Math.floor(Date.now() / STEP_MS) * STEP_MS, () => null);
}
