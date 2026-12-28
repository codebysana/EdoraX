"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { TeachIcon } from "@/components/teach/teach-icons";
import { teachActionClass } from "@/components/teach/course-page-header";
import type { MenteeEvaluation } from "@/shared/api/teach";
import { cn } from "@/lib/utils";
import { ActivitySummary } from "./activity-summary";
import { CourseProgressMap } from "./course-progress-map";
import { EvaluationSummary } from "./evaluation-summary";
import { FeedbackTimeline } from "./feedback-timeline";
import { LearnerReflections } from "./learner-reflections";
import { NeedsAttentionDrawer } from "./needs-attention";
import { ProjectEvidence } from "./project-evidence";
import { LiveQuizIntegrity } from "./live-quiz-integrity";
import { SubmissionFilters } from "./submission-filters";
import { useRouter } from "next/navigation";

type Section = "progress" | "reviews" | "activity" | "work" | "integrity";

function sectionForHash(hash: string): Section {
  if (hash === "#submissions" || hash === "#timeline" || hash === "#reviews")
    return "reviews";
  if (hash === "#activity") return "activity";
  if (hash === "#reflections" || hash === "#evidence" || hash === "#work")
    return "work";
  if (hash === "#quiz-integrity" || hash === "#integrity") return "integrity";
  return "progress";
}

export function EvaluationWorkspace({
  evaluation,
}: {
  evaluation: MenteeEvaluation;
}) {
  const [section, setSection] = useState<Section>("progress");
  const [selectedAttention, setSelectedAttention] = useState<number | null>(
    null,
  );
  const router = useRouter();

  useEffect(() => {
    if (section !== "integrity") return;
    const timer = window.setInterval(() => router.refresh(), 10000);
    return () => window.clearInterval(timer);
  }, [section, router]);

  useEffect(() => {
    const syncHash = () => setSection(sectionForHash(window.location.hash));
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  const selectSection = (next: Section) => {
    setSection(next);
    window.history.replaceState(null, "", `#${next}`);
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  };

  const tabs: Array<{ id: Section; label: string; count?: number }> = [
    { id: "progress", label: "Progress", count: evaluation.modules.length },
    {
      id: "reviews",
      label: "Submissions",
      count: evaluation.submissions.length,
    },
    {
      id: "activity",
      label: "Questions & activity",
      count: evaluation.enrollment.openHelpCount,
    },
    { id: "work", label: "Work & learning log" },
    {
      id: "integrity",
      label: "Quiz integrity",
      count: evaluation.integrity.length,
    },
  ];

  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 border-b border-border pb-3 lg:flex-row lg:items-center lg:justify-between lg:pb-0">
          <div
            role="tablist"
            aria-label="Learner evaluation sections"
            className="flex min-w-0 gap-5 overflow-x-auto [scrollbar-width:none]"
          >
            {tabs.map((tab) => {
              const active = section === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`evaluation-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`evaluation-panel-${tab.id}`}
                  onClick={() => selectSection(tab.id)}
                  className={cn(
                    "relative -mb-px inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 text-sm outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "border-primary font-semibold text-primary"
                      : "border-transparent font-medium text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span>{tab.label}</span>
                  {tab.count !== undefined && tab.count > 0 ? (
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[11px] leading-none tabular-nums",
                        active
                          ? "bg-primary/12 font-semibold text-primary"
                          : tab.id === "integrity"
                            ? "bg-amber-500/15 font-semibold text-amber-800 dark:text-amber-300"
                            : "bg-muted font-medium text-muted-foreground",
                      )}
                    >
                      {tab.count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() =>
              evaluation.attention.length && setSelectedAttention(0)
            }
            disabled={!evaluation.attention.length}
            className={cn(
              "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors disabled:cursor-default lg:mb-2",
              evaluation.attention.length
                ? "border-amber-500/35 bg-amber-500/10 text-amber-900 hover:bg-amber-500/18 dark:text-amber-200"
                : "border-border bg-card text-muted-foreground",
            )}
          >
            <TeachIcon name="warning" className="size-3.5" />
            {evaluation.attention.length ? (
              <>
                Needs attention{" "}
                <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[11px] leading-none tabular-nums">
                  {evaluation.attention.length}
                </span>
              </>
            ) : (
              "Nothing needs attention"
            )}
          </button>
        </div>

        <EvaluationSummary evaluation={evaluation} />

        {tabs.map((tab) => (
          <div
            key={tab.id}
            id={`evaluation-panel-${tab.id}`}
            role="tabpanel"
            aria-labelledby={`evaluation-tab-${tab.id}`}
            tabIndex={0}
            hidden={section !== tab.id}
            className="space-y-5 outline-none"
          >
            {section === tab.id && tab.id === "progress" ? <CourseProgressMap modules={evaluation.modules} integrity={evaluation.integrity} currentChapterTitle={evaluation.enrollment.currentChapter} submissions={evaluation.submissions} courseSlug={evaluation.course.slug} /> : null}
            {section === tab.id && tab.id === "reviews" ? <>
              {evaluation.reviewNextHref ? <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4"><div><p className="text-sm font-semibold">A submission is ready for review</p><p className="mt-0.5 text-xs text-muted-foreground">Open the full review when you are ready to score and respond.</p></div><Link href={evaluation.reviewNextHref} className={teachActionClass("primary")}>Review next <TeachIcon name="arrowRight" className="size-3.5" /></Link></div> : null}
              <SubmissionFilters items={evaluation.submissions} />
              <FeedbackTimeline items={evaluation.timeline} />
            </> : null}
            {section === tab.id && tab.id === "activity" ? <ActivitySummary help={evaluation.help} sessions={evaluation.sessions} /> : null}
            {section === tab.id && tab.id === "work" ? <><ProjectEvidence items={evaluation.evidence} /><LearnerReflections items={evaluation.reflections} /></> : null}
            {section === tab.id && tab.id === "integrity" ? <LiveQuizIntegrity attempts={evaluation.integrity} courseSlug={evaluation.course.slug} enrollmentId={evaluation.enrollment.id} /> : null}
          </div>
        ))}
      </div>

      <NeedsAttentionDrawer
        evaluation={evaluation}
        selectedIndex={selectedAttention}
        onSelect={setSelectedAttention}
        onClose={() => setSelectedAttention(null)}
        onNavigate={(hash) => {
          setSelectedAttention(null);
          selectSection(sectionForHash(hash));
        }}
      />
    </>
  );
}
