"use client";

import { useEffect, useEffectEvent } from "react";

/**
 * Keys for the whole game page, so nobody has to click the board first. Typing in a field, an open
 * dialog and browser shortcuts are left alone. Return true when the key was used.
 */
export function useGameKeys(active: boolean, onKey: (key: string) => boolean) {
  const handle = useEffectEvent((event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null;
    if (event.ctrlKey || event.metaKey || event.altKey || target?.closest("input, textarea, select, [contenteditable=true], [role=dialog]")) return;
    // Used keys must not scroll the page or open the browser's quick find.
    if (onKey(event.key)) event.preventDefault();
  });
  useEffect(() => {
    if (!active) return;
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [active]);
}
