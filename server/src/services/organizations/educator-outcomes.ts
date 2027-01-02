import type { EducatorDistributionBucket } from "../../shared/api/org-educator-dashboard.js";
import { isEnrollmentCompleted } from "../enrollment/lifecycle.js";

export function scorePercentFor(enrollment: { totalScore: number; maxScore: number }): number | null {
  if (enrollment.maxScore <= 0) return null;
  return Math.max(0, Math.min(100, Math.round((enrollment.totalScore / enrollment.maxScore) * 100)));
}

type OutcomeRow = {
  status: string;
  lifecycle: string;
  completedAt: Date | null;
  percentComplete: number;
  totalScore: number;
  maxScore: number;
};

export function summarizeOutcomes(rows: readonly OutcomeRow[]) {
  const progressCounts = { notStarted: 0, q1: 0, q2: 0, q3: 0, q4: 0, pending: 0, completed: 0 };
  const scoreCounts = {
    s90: 0,
    s80: 0,
    s60: 0,
    below60: 0,
  };
  let scoreSum = 0;
  let graded = 0;
  for (const row of rows) {
    if (isEnrollmentCompleted(row)) progressCounts.completed++;
    else if (row.percentComplete <= 0) progressCounts.notStarted++;
    else if (row.percentComplete <= 25) progressCounts.q1++;
    else if (row.percentComplete <= 50) progressCounts.q2++;
    else if (row.percentComplete <= 75) progressCounts.q3++;
    else if (row.percentComplete < 100) progressCounts.q4++;
    else progressCounts.pending++;

    const scorePct = scorePercentFor(row);
    if (scorePct === null) continue;
    graded++;
    scoreSum += scorePct;
    if (scorePct >= 90) scoreCounts.s90 += 1;
    else if (scorePct >= 80) scoreCounts.s80 += 1;
    else if (scorePct >= 60) scoreCounts.s60 += 1;
    else scoreCounts.below60 += 1;
  }

  const progressDistribution: EducatorDistributionBucket[] = [
    { label: "Not started", count: progressCounts.notStarted },
    { label: "1–25%", count: progressCounts.q1 },
    { label: "26–50%", count: progressCounts.q2 },
    { label: "51–75%", count: progressCounts.q3 },
    { label: "76–99%", count: progressCounts.q4 },
    { label: "100% without completion", count: progressCounts.pending },
    { label: "Completed", count: progressCounts.completed },
  ];

  const scoreDistribution: EducatorDistributionBucket[] = [
    { label: "90–100%", count: scoreCounts.s90 },
    { label: "80–89%", count: scoreCounts.s80 },
    { label: "60–79%", count: scoreCounts.s60 },
    { label: "Below 60%", count: scoreCounts.below60 },
  ];

  return {
    totalEnrollments: rows.length,
    completedEnrollments: progressCounts.completed,
    completionRatePercent: rows.length ? Math.round((progressCounts.completed / rows.length) * 100) : null,
    avgScorePercent: graded ? Math.round(scoreSum / graded) : null,
    gradedEnrollments: graded,
    progressDistribution,
    scoreDistribution,
  };
}
