import { isEnrollmentCompleted } from "../enrollment/lifecycle.js";

type Enrollment = {
  status: string;
  lifecycle: string;
  completedAt: Date | null;
  percentComplete: number;
};

export function summarizeProgress(rows: readonly Enrollment[]) {
  const counts = { notStarted: 0, q1: 0, q2: 0, q3: 0, q4: 0, pending: 0, completed: 0 };
  for (const row of rows) {
    if (isEnrollmentCompleted(row)) counts.completed++;
    else if (row.percentComplete <= 0) counts.notStarted++;
    else if (row.percentComplete <= 25) counts.q1++;
    else if (row.percentComplete <= 50) counts.q2++;
    else if (row.percentComplete <= 75) counts.q3++;
    else if (row.percentComplete < 100) counts.q4++;
    else counts.pending++;
  }
  return {
    counts,
    inProgress: rows.length - counts.completed - counts.notStarted,
    rate: rows.length ? Math.round((counts.completed / rows.length) * 100) : 0,
  };
}
