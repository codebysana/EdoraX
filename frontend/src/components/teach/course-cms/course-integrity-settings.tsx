"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { TeachIcon } from "@/components/teach/teach-icons";
import { cn } from "@/lib/utils";
import { updateCourseIntegrity } from "@/server/actions/modules";
import {
  INTEGRITY_LIMITS,
  INTEGRITY_MODE_LABELS,
  INTEGRITY_MODES,
  type IntegrityMode,
} from "@/shared/api/integrity";

// Quiz integrity signals are always on in quiz chapters. Camera photos are opt-in per course.

export function CourseIntegritySettings({
  courseId,
  courseSlug,
  integritySnapshots,
  integrityMode = "STANDARD",
}: {
  courseId: string;
  courseSlug?: string;
  integritySnapshots: boolean;
  integrityMode?: IntegrityMode;
}) {
  const [mode, setMode] = useState<IntegrityMode>(integrityMode);
  const [enabled, setEnabled] = useState(integritySnapshots);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  const change = (next: boolean) => {
    const previous = enabled;
    setEnabled(next);
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await updateCourseIntegrity({
        courseId,
        integritySnapshots: next,
      });
      if (result.ok) {
        setSaved(true);
      } else {
        setEnabled(previous);
        setError(result.errors[0] ?? "Could not save. Try again.");
      }
    });
  };

  const changeMode = (next: IntegrityMode) => {
    const previous = mode;
    setMode(next);
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await updateCourseIntegrity({
        courseId,
        integrityMode: next,
      });
      if (result.ok) {
        setSaved(true);
      } else {
        setMode(previous);
        setError(result.errors[0] ?? "Could not save. Try again.");
      }
    });
  };

  return (
    <section
      id="quiz-integrity"
      aria-labelledby="quiz-integrity-title"
      className="scroll-mt-24 grid items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8"
    >
      <div className="min-w-0 space-y-1.5">
        <h2 id="quiz-integrity-title" className="text-[15px] font-semibold tracking-tight text-foreground">
          Quiz integrity
        </h2>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          Control browser lockdown rules and optional webcam checks during graded quizzes. Signals
          are flagged for mentors and never fail a quiz automatically.
        </p>
        {courseSlug ? (
          <Link
            href={`/courses/${encodeURIComponent(courseSlug)}/mentees`}
            className="inline-flex items-center gap-1 pt-1 text-[13px] font-medium text-primary hover:underline"
          >
            <span>Review in learner progress</span>
            <TeachIcon name="arrowRight" className="size-3.5" />
          </Link>
        ) : null}
      </div>

      <div className="space-y-2">
        <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          <fieldset disabled={pending}>
            <legend className="sr-only">Exam mode</legend>
            <div className="divide-y divide-border">
              {INTEGRITY_MODES.map((option) => {
                const selected = mode === option;
                return (
                  <label
                    key={option}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 px-5 py-4 transition-colors",
                      selected ? "bg-primary/[0.04]" : "hover:bg-muted/25"
                    )}
                  >
                    <input
                      type="radio"
                      name="integrity-mode"
                      checked={selected}
                      onChange={() => changeMode(option)}
                      className="mt-1 size-4 accent-primary"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-foreground">
                        {INTEGRITY_MODE_LABELS[option]}
                      </span>
                      <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                        {option === "STANDARD"
                          ? "Quick quizzes in the browser: full screen, tab-switch notes, blocked copy and paste."
                          : "Final exams in the Edorax desktop app: pre-check for restricted apps, extra screens and virtual machines, full lockdown, and a heartbeat. Browser answers are refused."}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="flex items-start justify-between gap-4 px-5 py-4">
            <div className="min-w-0">
              <label
                htmlFor="quiz-camera-toggle"
                className="block cursor-pointer text-sm font-medium text-foreground"
              >
                Camera photos during quizzes
              </label>
              <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                Learners consent before each quiz. One {INTEGRITY_LIMITS.snapshotWidth} x{" "}
                {INTEGRITY_LIMITS.snapshotHeight} still per minute (~10 KB), deleted after{" "}
                {INTEGRITY_LIMITS.retentionDays} days. Declining never blocks the quiz.
              </p>
            </div>
            <button
              id="quiz-camera-toggle"
              type="button"
              role="switch"
              aria-checked={enabled}
              disabled={pending}
              onClick={() => change(!enabled)}
              className={cn(
                "relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-transparent transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50",
                enabled ? "bg-primary" : "bg-border"
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "pointer-events-none block size-4.5 rounded-full bg-white shadow-xs transition-transform duration-150",
                  enabled ? "translate-x-5.5" : "translate-x-0.5"
                )}
              />
            </button>
          </div>
        </div>

        <p role="status" aria-live="polite" className="min-h-4 px-1 text-xs">
          {pending ? (
            <span className="text-muted-foreground">Saving…</span>
          ) : error ? (
            <span className="font-medium text-destructive">{error}</span>
          ) : saved ? (
            <span className="font-medium text-ok">Saved.</span>
          ) : null}
        </p>
      </div>
    </section>
  );
}
