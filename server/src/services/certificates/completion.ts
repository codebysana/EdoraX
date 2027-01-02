export function hasFullCompletion(enrollment: {
  completedAt: Date | null;
  percentComplete: number;
}): boolean {
  return enrollment.completedAt != null && enrollment.percentComplete === 100;
}
