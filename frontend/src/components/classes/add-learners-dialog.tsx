"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Mail, Search, UserPlus, Users, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  ReducedMotionConfig,
  useMotionTokens,
  useShouldReduceMotion,
} from "@animate-ui/react/utils/motion";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api-client";
import { errorText } from "@/lib/classes";
import { cn } from "@/lib/utils";
import type { AddClassLearnersResult, ClassLearnerCandidate, ClassLearnerCandidatesView } from "@/shared/api/classes";

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

type InputMode = "pick" | "paste";

/** Every distinct email in pasted text (a list, a CSV column, an email signature block...). */
export function emailsIn(raw: string): string[] {
  return [...new Set((raw.match(EMAIL_RE) ?? []).map((value) => value.toLowerCase()))].slice(0, 200);
}

/**
 * Counts unique learners queued across checkbox picks and pasted emails so picking Ada and also
 * pasting ada@school.edu counts once instead of twice.
 */
export function countUniqueLearners(selected: Iterable<ClassLearnerCandidate>, emails: string[]): number {
  const picked = [...selected];
  const pickedEmails = new Set(
    picked.map((row) => row.email?.trim().toLowerCase()).filter((value): value is string => Boolean(value)),
  );
  const extraEmails = emails.filter((value) => !pickedEmails.has(value.trim().toLowerCase()));
  return picked.length + extraEmails.length;
}

/** One line per outcome, for the result shown after adding. */
export function describeAddResult(result: AddClassLearnersResult): string[] {
  const names = (rows: ClassLearnerCandidate[]) => rows.map((row) => row.name).join(", ");
  const lines: string[] = [];
  if (result.added.length) lines.push(`Added ${result.added.length} ${result.added.length === 1 ? "learner" : "learners"}: ${names(result.added)}.`);
  if (result.alreadyInClass.length) lines.push(`Already in this class: ${names(result.alreadyInClass)}.`);
  if (result.noSeat.length) lines.push(`Not added, no organisation seat left: ${names(result.noSeat)}.`);
  if (result.notFound.length) {
    lines.push(`Not one of the organisation's learners: ${result.notFound.join(", ")}. Invite them to the organisation first, or share the join link.`);
  }
  if (result.skippedIds.length) lines.push(`${result.skippedIds.length} selected ${result.skippedIds.length === 1 ? "person is" : "people are"} no longer a learner in the organisation.`);
  return lines.length ? lines : ["No one was added."];
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

/** Opens the "Add learners" dialog. The dialog itself is rendered once by the page, see `AddLearnersDialog`. */
export function AddLearnersButton({ onClick }: { onClick: () => void }) {
  return (
    <Button type="button" size="sm" onClick={onClick}>
      <UserPlus className="size-4" aria-hidden />
      Add learners
    </Button>
  );
}

function OutcomeSummary({ result }: { result: AddClassLearnersResult }) {
  const names = (rows: ClassLearnerCandidate[]) => rows.map((row) => row.name).join(", ");
  const hasAny =
    result.added.length > 0 ||
    result.alreadyInClass.length > 0 ||
    result.noSeat.length > 0 ||
    result.notFound.length > 0 ||
    result.skippedIds.length > 0;

  if (!hasAny) {
    return (
      <div role="status" className="rounded-md border border-border bg-muted/50 px-3 py-2.5 text-sm text-foreground">
        No one was added.
      </div>
    );
  }

  return (
    <div role="status" className="space-y-2">
      {result.added.length > 0 ? (
        <div className="flex items-start gap-2.5 rounded-md border border-ok/25 bg-ok-soft px-3 py-2.5 text-sm text-ok">
          <Check className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p className="leading-snug">
            <span className="font-semibold tabular-nums">
              Added {result.added.length} {result.added.length === 1 ? "learner" : "learners"}:
            </span>{" "}
            {names(result.added)}.
          </p>
        </div>
      ) : null}

      {result.alreadyInClass.length > 0 ? (
        <div className="rounded-md border border-border bg-muted/50 px-3 py-2 text-sm text-foreground">
          <span className="font-medium">Already in this class:</span> {names(result.alreadyInClass)}.
        </div>
      ) : null}

      {result.noSeat.length > 0 ? (
        <div className="flex items-start gap-2.5 rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p className="leading-snug">
            <span className="font-medium">No organisation seat left:</span> {names(result.noSeat)}.
          </p>
        </div>
      ) : null}

      {result.notFound.length > 0 ? (
        <div className="flex items-start gap-2.5 rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p className="leading-snug">
            <span className="font-medium">Not one of the organisation&apos;s learners:</span>{" "}
            {result.notFound.join(", ")}. Invite them to the organisation first, or share the class join link.
          </p>
        </div>
      ) : null}

      {result.skippedIds.length > 0 ? (
        <div className="rounded-md border border-border bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
          <span className="tabular-nums">{result.skippedIds.length}</span> selected{" "}
          {result.skippedIds.length === 1 ? "person is" : "people are"} no longer a learner in the organisation.
        </div>
      ) : null}
    </div>
  );
}

function AddLearnersDialogInner({
  classId,
  organizationName,
  open,
  onOpenChange,
}: {
  classId: string;
  organizationName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const { spring, transition } = useMotionTokens();
  const reduce = useShouldReduceMotion();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const searchId = useId();
  const pasteId = useId();

  const [mode, setMode] = useState<InputMode>("pick");
  const [query, setQuery] = useState("");
  const [candidates, setCandidates] = useState<ClassLearnerCandidate[]>([]);
  const [canAddByEmail, setCanAddByEmail] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [selected, setSelected] = useState<Map<string, ClassLearnerCandidate>>(new Map());
  const [pasted, setPasted] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AddClassLearnersResult | null>(null);
  // Bumped after an add so the list drops the people just added.
  const [reloadKey, setReloadKey] = useState(0);
  // Guards against stale "Load more" responses after search/reload changes.
  const requestIdRef = useRef(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Fetch learners immediately on open or reload; debounce only while typing a query.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const reqId = ++requestIdRef.current;
    const delay = query.trim().length > 0 ? 220 : 0;

    const run = async () => {
      setLoading(true);
      try {
        const q = query.trim();
        const view = await apiFetch<ClassLearnerCandidatesView>(
          `/api/v1/teach/classes/${encodeURIComponent(classId)}/learner-candidates${q ? `?q=${encodeURIComponent(q)}` : ""}`,
        );
        if (!cancelled && requestIdRef.current === reqId) {
          setCandidates(view.candidates);
          setCanAddByEmail(view.canAddByEmail);
          setHasMore(view.hasMore);
          setNextOffset(view.nextOffset);
          if (!view.canAddByEmail) setMode("pick");
          setHasLoaded(true);
        }
      } catch (err) {
        if (!cancelled && requestIdRef.current === reqId) {
          setError(errorText(err));
          setHasLoaded(true);
        }
      } finally {
        if (!cancelled && requestIdRef.current === reqId) setLoading(false);
      }
    };

    const timer = window.setTimeout(() => void run(), delay);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query, classId, reloadKey]);

  const loadMore = async () => {
    if (!hasMore || nextOffset === null || loading || loadingMore) return;
    const reqId = requestIdRef.current;
    setLoadingMore(true);
    setError(null);
    try {
      const params = new URLSearchParams({ offset: String(nextOffset) });
      const q = query.trim();
      if (q) params.set("q", q);
      const view = await apiFetch<ClassLearnerCandidatesView>(
        `/api/v1/teach/classes/${encodeURIComponent(classId)}/learner-candidates?${params.toString()}`,
      );
      if (requestIdRef.current !== reqId) return;
      setCandidates((current) => {
        const seen = new Set(current.map((row) => row.userId));
        return [...current, ...view.candidates.filter((row) => !seen.has(row.userId))];
      });
      setCanAddByEmail(view.canAddByEmail);
      setHasMore(view.hasMore);
      setNextOffset(view.nextOffset);
    } catch (err) {
      if (requestIdRef.current === reqId) setError(errorText(err));
    } finally {
      if (requestIdRef.current === reqId) setLoadingMore(false);
    }
  };

  const reset = () => {
    requestIdRef.current += 1;
    setMode("pick");
    setQuery("");
    setHasMore(false);
    setNextOffset(null);
    setLoadingMore(false);
    setSelected(new Map());
    setPasted("");
    setError(null);
    setResult(null);
    setHasLoaded(false);
  };

  const close = () => {
    if (busy) return;
    onOpenChange(false);
    reset();
  };

  const toggle = (row: ClassLearnerCandidate) =>
    setSelected((current) => {
      const next = new Map(current);
      if (next.has(row.userId)) next.delete(row.userId);
      else next.set(row.userId, row);
      return next;
    });

  const removeSelected = (userId: string) =>
    setSelected((current) => {
      const next = new Map(current);
      next.delete(userId);
      return next;
    });

  const emails = useMemo(() => emailsIn(pasted), [pasted]);
  const effectiveEmails = useMemo(() => (canAddByEmail ? emails : []), [canAddByEmail, emails]);
  const selectedRows = useMemo(() => [...selected.values()], [selected]);
  const total = useMemo(() => countUniqueLearners(selectedRows, effectiveEmails), [selectedRows, effectiveEmails]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!total) {
      setError(canAddByEmail ? "Pick at least one learner or paste an email." : "Pick at least one learner.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const added = await apiFetch<AddClassLearnersResult>(`/api/v1/teach/classes/${encodeURIComponent(classId)}/members`, {
        method: "POST",
        json: { userIds: [...selected.keys()], emails: effectiveEmails },
      });
      setResult(added);
      setSelected(new Map());
      setPasted("");
      setQuery("");
      setReloadKey((key) => key + 1);
      router.refresh();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 m-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0 backdrop:bg-foreground/45 open:flex open:items-end open:justify-center sm:open:items-center sm:open:p-4"
    >
      <motion.form
        key={open ? "open" : "closed"}
        initial={reduce ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={transition.disclosure}
        onSubmit={(event) => void submit(event)}
        className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-xl border border-border bg-card text-card-foreground sm:max-h-[min(42rem,90dvh)] sm:max-w-lg sm:rounded-lg"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="font-heading text-sm font-bold tracking-[-0.02em] text-foreground">
              Add learners
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Add members from {organizationName}. People outside the organisation join with the class link or an organisation invite.
            </p>
          </div>
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Close dialog" onClick={close} disabled={busy}>
            <X className="size-4" aria-hidden />
          </Button>
        </div>

        {/* Mode switcher (shown only when pasting emails is allowed) */}
        {canAddByEmail ? (
          <div className="border-b border-border bg-background/70 px-5 py-2.5">
            <div role="tablist" aria-label="How to add learners" className="grid grid-cols-2 gap-1 rounded-md border border-border bg-muted/50 p-0.5">
              {(
                [
                  { key: "pick", label: "Pick from list", icon: Users, count: selected.size },
                  { key: "paste", label: "Paste emails", icon: Mail, count: effectiveEmails.length },
                ] as const
              ).map(({ key, label, icon: Icon, count }) => {
                const active = mode === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMode(key)}
                    className={cn(
                      "relative flex h-8 items-center justify-center gap-1.5 rounded-sm px-2.5 text-xs font-medium transition-colors outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus",
                      active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {active ? (
                      <motion.span
                        layoutId="add-learners-mode-indicator"
                        transition={spring.highlight}
                        className="absolute inset-0 rounded-sm border border-border bg-card"
                        aria-hidden
                      />
                    ) : null}
                    <span className="relative z-10 flex items-center gap-1.5">
                      <Icon className="size-3.5" aria-hidden />
                      {label}
                      {count > 0 ? (
                        <span className="rounded-sm bg-primary px-1.5 py-0.5 text-[10px] leading-none font-bold tabular-nums text-primary-foreground">
                          {count}
                        </span>
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <AnimatePresence initial={false}>
            {result ? (
              <motion.div
                key="outcome"
                initial={reduce ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0 }}
                transition={transition.disclosure}
              >
                <OutcomeSummary result={result} />
              </motion.div>
            ) : null}
          </AnimatePresence>

          {mode === "pick" || !canAddByEmail ? (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor={searchId} className="text-xs font-semibold text-foreground">
                  Find learners
                </Label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
                    aria-hidden
                  />
                  <input
                    id={searchId}
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={canAddByEmail ? "Search by name or email" : "Search by name"}
                    className="h-9 w-full rounded-md border border-input bg-card pr-3 pl-8 text-sm text-foreground transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                  />
                </div>
              </div>

              {/* Persistent selected chips so selections stay visible when changing search */}
              <AnimatePresence initial={false}>
                {selectedRows.length > 0 ? (
                  <motion.div
                    key="selected-strip"
                    initial={reduce ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduce ? undefined : { opacity: 0 }}
                    transition={transition.disclosure}
                    className="space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-muted-foreground tabular-nums">
                        Selected ({selectedRows.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelected(new Map())}
                        className="font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                      >
                        Clear
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <AnimatePresence initial={false}>
                        {selectedRows.map((row) => (
                          <motion.span
                            key={row.userId}
                            initial={reduce ? false : { opacity: 0, scale: 0.94 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={reduce ? undefined : { opacity: 0, scale: 0.94 }}
                            transition={spring.selection}
                            className="inline-flex max-w-full items-center gap-1 rounded-sm border border-primary/25 bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground"
                          >
                            <span className="truncate max-w-40">{row.name}</span>
                            <button
                              type="button"
                              onClick={() => removeSelected(row.userId)}
                              aria-label={`Remove ${row.name}`}
                              className="rounded-sm p-0.5 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-foreground focus-visible:outline-2 focus-visible:outline-focus"
                            >
                              <X className="size-3" aria-hidden />
                            </button>
                          </motion.span>
                        ))}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>

              <fieldset aria-busy={loading} className="max-h-72 overflow-y-auto rounded-md border border-border bg-card">
                <legend className="sr-only">Learners not in this class</legend>
                {!hasLoaded && loading ? (
                  <ul className="divide-y divide-border" aria-label="Loading learners">
                    {[0, 1, 2, 3].map((item) => (
                      <li key={item} className="flex items-center gap-3 px-3 py-2.5">
                        <Skeleton className="size-4 rounded-sm" />
                        <Skeleton className="size-7 rounded-full" />
                        <div className="flex-1 space-y-1.5">
                          <Skeleton className="h-3.5 w-32" />
                          <Skeleton className="h-3 w-44" />
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : candidates.length === 0 ? (
                  <div className="px-4 py-8 text-center">
                    <p className="text-sm font-medium text-foreground">
                      {loading
                        ? "Searching..."
                        : query.trim()
                          ? "No learner matches that search"
                          : "Everyone is already in this class"}
                    </p>
                    {!loading ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {query.trim()
                          ? "Try a different name or clear the search."
                          : "All current learners in this organisation are already enrolled in this class."}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <>
                    <ul className="divide-y divide-border">
                      {candidates.map((row) => {
                        const checked = selected.has(row.userId);
                        return (
                          <li key={row.userId}>
                            <label
                              className={cn(
                                "flex cursor-pointer items-center gap-3 px-3 py-2.5 transition-colors",
                                checked ? "bg-secondary/75" : "hover:bg-background",
                              )}
                            >
                              <Checkbox
                                checked={checked}
                                onCheckedChange={() => toggle(row)}
                              />
                              <Avatar size="sm">
                                {row.image ? <AvatarImage src={row.image} alt="" /> : null}
                                <AvatarFallback className="bg-muted text-[10px] font-bold text-foreground">
                                  {initialsFor(row.name)}
                                </AvatarFallback>
                              </Avatar>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-medium text-foreground">{row.name}</span>
                                {row.email ? (
                                  <span className="block truncate text-xs text-muted-foreground">{row.email}</span>
                                ) : null}
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                    {hasMore ? (
                      <div className="border-t border-border bg-background/50 p-2 text-center">
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          loading={loadingMore}
                          disabled={loadingMore || loading}
                          onClick={() => void loadMore()}
                        >
                          Load more learners
                        </Button>
                      </div>
                    ) : null}
                  </>
                )}
              </fieldset>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={pasteId} className="text-xs font-semibold text-foreground">
                  Paste learner emails
                </Label>
                {emails.length > 0 ? (
                  <span className="text-xs font-medium tabular-nums text-primary">
                    {emails.length} {emails.length === 1 ? "email" : "emails"} found
                  </span>
                ) : null}
              </div>
              <textarea
                id={pasteId}
                value={pasted}
                onChange={(event) => setPasted(event.target.value)}
                rows={6}
                placeholder={"ada@school.edu\nben@school.edu"}
                aria-describedby={`${pasteId}-hint`}
                className="w-full rounded-md border border-input bg-card px-3 py-2.5 font-mono text-xs leading-5 text-foreground transition-colors outline-none placeholder:font-sans placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
              />
              <p id={`${pasteId}-hint`} className="text-xs leading-5 text-muted-foreground">
                Paste from a list, spreadsheet column, or email thread (up to 200 addresses). Only current learners in{" "}
                {organizationName} are added.
              </p>
            </div>
          )}

          {error ? (
            <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{error}</span>
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-border bg-background/70 px-5 py-3">
          <p className="text-xs text-muted-foreground tabular-nums">
            {total > 0
              ? `${total} ${total === 1 ? "learner" : "learners"} ready to add`
              : canAddByEmail
                ? "Pick learners or paste emails"
                : "Pick learners to add"}
          </p>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={close} disabled={busy}>
              {result ? "Done" : "Cancel"}
            </Button>
            <Button type="submit" size="sm" loading={busy} disabled={busy || total === 0}>
              {total ? `Add ${total} ${total === 1 ? "learner" : "learners"}` : "Add learners"}
            </Button>
          </div>
        </div>
      </motion.form>
    </dialog>
  );
}

/**
 * "Add learners" for an organisation class: pick from the organisation's learners or paste their emails.
 * People outside the organisation are not offered; they join with the class link or an organisation invite.
 * The parent owns `open` and keeps this mounted in one place, so the result of an add stays on screen when
 * the page refreshes and the roster swaps its empty state for the student table.
 */
export function AddLearnersDialog(props: {
  classId: string;
  organizationName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <ReducedMotionConfig>
      <AddLearnersDialogInner {...props} />
    </ReducedMotionConfig>
  );
}
