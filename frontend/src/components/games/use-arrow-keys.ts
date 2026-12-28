"use client";

import { useCallback, type KeyboardEvent } from "react";

const DIRECTIONS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** Arrow keys move focus to the nearest button in that direction, whatever the board's layout. */
export function useArrowKeys() {
  return useCallback((event: KeyboardEvent<HTMLElement>) => {
    const direction = DIRECTIONS[event.key];
    const from = document.activeElement;
    if (!direction || !(from instanceof HTMLButtonElement) || !event.currentTarget.contains(from)) return;
    const [dx, dy] = direction;
    const a = from.getBoundingClientRect();
    let best: HTMLButtonElement | null = null;
    let bestScore = Infinity;
    for (const button of event.currentTarget.querySelectorAll("button")) {
      if (button === from || button.disabled) continue;
      const b = button.getBoundingClientRect();
      const x = b.left + b.width / 2 - (a.left + a.width / 2);
      const y = b.top + b.height / 2 - (a.top + a.height / 2);
      const ahead = x * dx + y * dy;
      if (ahead < 4) continue;
      // Distance sideways counts double, so the button straight ahead wins.
      const score = ahead + 2 * Math.abs(x * dy + y * dx);
      if (score < bestScore) [best, bestScore] = [button, score];
    }
    if (!best) return;
    event.preventDefault();
    best.focus();
  }, []);
}
