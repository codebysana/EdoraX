"use client";

import { createContext, useContext, type ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

// The open first chapter, read without an enrollment. The chapter's blocks ask this context who is
// reading: a visitor's quiz is checked but not saved, and what needs a learner says how to join.

type Visitor = { enrollHref: string; enrollLabel: string };

const VisitorContext = createContext<Visitor | null>(null);

export function VisitorChapterProvider({ enrollHref, enrollLabel, children }: Visitor & { children: ReactNode }) {
  return <VisitorContext.Provider value={{ enrollHref, enrollLabel }}>{children}</VisitorContext.Provider>;
}

/** Null for a learner in the course reader. */
export function useVisitorChapter() {
  return useContext(VisitorContext);
}

/** Where an answer goes: saved for a learner, only checked for a visitor. */
export function answerPath(blockId: string, visitor: Visitor | null) {
  return `/api/v1/blocks/${encodeURIComponent(blockId)}/${visitor ? "try" : "respond"}`;
}

/** Stands in for an exercise that needs a learner, such as a written answer a mentor reads. */
export function VisitorExerciseCard({ kind, prompt, className }: { kind: string; prompt?: string; className?: string }) {
  const visitor = useVisitorChapter();
  if (!visitor) return null;
  return (
    <div className={cn("not-prose my-6 rounded-xl border-2 border-dashed border-border bg-card p-5", className)} data-testid="visitor-exercise">
      <p className="text-sm font-bold uppercase tracking-wide text-primary">{kind}</p>
      {prompt ? <p className="mt-2 whitespace-pre-line text-lg font-bold leading-snug">{prompt}</p> : null}
      <p className="mt-2 text-base text-muted-foreground">Think about it here. Inside the course you do this one and get feedback.</p>
      <Link
        href={visitor.enrollHref}
        className="mt-3 inline-flex min-h-11 items-center text-base font-bold text-primary underline underline-offset-4 outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        {visitor.enrollLabel}
      </Link>
    </div>
  );
}

/** For a block whose own client is large: the block for a learner, the card for a visitor. */
export function LearnerOnly({ kind, children }: { kind: string; children: ReactNode }) {
  return useVisitorChapter() ? <VisitorExerciseCard kind={kind} /> : <>{children}</>;
}
