"use client";

import { Popover } from "@base-ui/react/popover";

/** Inline, keyboard- and touch-accessible explanation. It deliberately is not
 * a database block: a definition belongs next to the word it explains.
 *
 * A tap or click on the term toggles its definition, a tap outside or Escape
 * closes it, and a mouse pointer also opens it on hover. The definition is
 * portalled and positioned against the viewport: it opens above the term,
 * flips below when there is no room, and shifts sideways to stay on screen,
 * so a term near an edge never cuts it off or widens the page on a phone.
 * Read-aloud skips the open definition. */
export function GlossaryTerm({ term, definition }: { term: string; definition: string }) {
  return (
    <Popover.Root>
      <Popover.Trigger
        openOnHover
        delay={150}
        closeDelay={150}
        data-read-aloud-inline="true"
        className="inline cursor-help rounded-sm border-b border-dashed border-foreground/40 px-0.5 font-medium text-foreground outline-none transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring/40 data-[popup-open]:bg-muted"
      >
        {term}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="top" align="start" sideOffset={8} collisionPadding={16} className="z-50">
          <Popover.Popup
            aria-label={term}
            data-read-aloud-skip="true"
            className="w-64 max-w-[calc(100vw-2rem)] rounded-lg border border-border bg-popover px-3 py-2 text-left text-sm font-normal leading-relaxed text-popover-foreground outline-none"
          >
            {definition}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
