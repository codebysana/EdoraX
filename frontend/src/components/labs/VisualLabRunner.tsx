"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { Lab, type VisualLabResult } from "@buildment/learning-ui/labs/Lab";
import { ApiError, apiFetch } from "@/lib/api-client";
import type { LabSlug } from "@/shared/lab/slugs";
import type {
  SaveVisualLabProgressResponse,
  VisualLabAccess,
  VisualLabProgressDetail,
  VisualLabXpReason,
} from "@/shared/api/visual-labs";

interface VisualLabRunnerProps {
  slug: LabSlug;
  access: VisualLabAccess;
  initialProgress: VisualLabProgressDetail | null;
}

const PARTIAL_SAVE_DEBOUNCE_MS = 600;
/** Repeat passes (PlanBoard reports on every keystroke) save at most this often. */
const REPEAT_PASS_SAVE_DEBOUNCE_MS = 600;

/**
 * Standalone visual lab board with server-backed progress and XP saving. The board's own
 * frame carries the page title and purpose; this adds a quiet status line above it.
 */
export function VisualLabRunner({ slug, access: initialAccess, initialProgress }: VisualLabRunnerProps) {
  const [access, setAccess] = useState<VisualLabAccess>(initialAccess);
  const [progress, setProgress] = useState<VisualLabProgressDetail | null>(initialProgress);
  const [xpAwarded, setXpAwarded] = useState<number>(0);
  const [xpReason, setXpReason] = useState<VisualLabXpReason | null>(null);
  const [saving, setSaving] = useState(false);
  const [failedResult, setFailedResult] = useState<VisualLabResult | null>(null);
  const [guestPassed, setGuestPassed] = useState(false);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestRequestId = useRef(0);
  /** A pass has already been sent this visit, so later passes can debounce. */
  const passSentRef = useRef(Boolean(initialProgress?.passed));
  const signedIn = access === "signed-in" || access === "unavailable";

  useEffect(() => {
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, []);

  const persist = useCallback(
    async (result: VisualLabResult) => {
      const requestId = ++latestRequestId.current;
      setSaving(true);
      setFailedResult(null);
      try {
        const response = await apiFetch<SaveVisualLabProgressResponse>(
          `/api/v1/visual-labs/progress/${encodeURIComponent(slug)}`,
          {
            method: "PUT",
            json: {
              passed: result.allPass,
              checksPassed: result.passed,
              checksTotal: result.total,
              designSnapshot: result.designSnapshot ?? undefined,
            },
          }
        );
        if (requestId !== latestRequestId.current) return;
        setAccess("signed-in");
        setProgress(response.progress);
        setXpReason(response.xpReason);
        if (response.xpAwarded > 0) {
          setXpAwarded((prev) => prev + response.xpAwarded);
        }
      } catch (err) {
        if (requestId !== latestRequestId.current) return;
        if (err instanceof ApiError && err.status === 401) {
          setAccess("guest");
          if (result.allPass) setGuestPassed(true);
          return;
        }
        if (err instanceof ApiError && err.status === 403) {
          setAccess("unverified");
          return;
        }
        setFailedResult(result);
      } finally {
        if (requestId === latestRequestId.current) {
          setSaving(false);
        }
      }
    },
    [slug]
  );

  const handleResult = useCallback(
    (result: VisualLabResult) => {
      if (result.total <= 0) return;
      if (!signedIn) {
        if (result.allPass) setGuestPassed(true);
        return;
      }
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
        debounceTimer.current = null;
      }
      // The first pass saves at once so XP lands with the moment. Boards
      // that report on every keystroke (PlanBoard) debounce after that.
      if (result.allPass && !passSentRef.current) {
        passSentRef.current = true;
        void persist(result);
        return;
      }
      if (result.allPass) passSentRef.current = true;
      debounceTimer.current = setTimeout(
        () => {
          debounceTimer.current = null;
          void persist(result);
        },
        result.allPass ? REPEAT_PASS_SAVE_DEBOUNCE_MS : PARTIAL_SAVE_DEBOUNCE_MS
      );
    },
    [signedIn, persist]
  );

  const hasStatus =
    access === "unverified" ||
    access === "unavailable" ||
    (signedIn && (progress !== null || saving || failedResult !== null || xpAwarded > 0 || xpReason === "not_enrolled")) ||
    (!signedIn && guestPassed);

  return (
    <div>
      {/* Reserved height so the board does not jump when saving status appears. */}
      <div className="mt-3 flex min-h-6 flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        {hasStatus ? (
          <div role="status" aria-live="polite" className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {signedIn ? (
              <>
                {progress?.passed ? (
                  <span className="inline-flex items-center gap-1 font-bold text-ok">
                    <Check className="size-4 shrink-0" aria-hidden />
                    Passed
                  </span>
                ) : progress && progress.checksTotal > 0 ? (
                  <span className="font-semibold text-foreground tabular-nums">
                    {progress.checksPassed}/{progress.checksTotal} checks
                  </span>
                ) : null}
                {xpAwarded > 0 ? (
                  <span className="rounded-sm bg-secondary px-2 py-0.5 text-xs font-bold text-primary tabular-nums">
                    +{xpAwarded} XP
                  </span>
                ) : xpReason === "not_enrolled" && progress?.passed ? (
                  <span className="text-xs text-muted-foreground">
                    Enroll in a course to earn XP for labs. Pass it again after enrolling and the XP is yours.
                  </span>
                ) : null}
                {saving ? (
                  <span className="text-xs text-muted-foreground">Saving…</span>
                ) : failedResult ? (
                  <span className="inline-flex items-center gap-2 text-xs text-destructive">
                    Save failed
                    <button
                      type="button"
                      onClick={() => void persist(failedResult)}
                      className="font-bold text-primary outline-none underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow"
                    >
                      Retry
                    </button>
                  </span>
                ) : progress ? (
                  <span className="text-xs text-muted-foreground">Saved</span>
                ) : access === "unavailable" ? (
                  <span className="text-xs text-muted-foreground">
                    We could not load your saved progress. The lab still works, and saving will retry when you run it.
                  </span>
                ) : null}
              </>
            ) : access === "unverified" ? (
              <span className="text-muted-foreground">
                {guestPassed ? "Passed · " : ""}
                <Link
                  href="/verify-email"
                  className="font-bold text-primary outline-none underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow"
                >
                  Verify your email
                </Link>{" "}
                to save progress and earn XP.
              </span>
            ) : (
              <span className="text-muted-foreground">
                Passed ·{" "}
                <Link
                  href={`/login?next=${encodeURIComponent(`/labs/visual/${slug}`)}`}
                  className="font-bold text-primary outline-none underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow"
                >
                  Sign in to save & earn XP
                </Link>
              </span>
            )}
          </div>
        ) : null}
      </div>

      <Lab
        key={slug}
        slug={slug}
        pageTitle
        initialSnapshot={initialProgress?.designSnapshot}
        onResult={handleResult}
      />
    </div>
  );
}
