import type { VideoFeedbackTarget } from "@buildment/learning-ui/components/learn/video-feedback-context";

/** A report can quote up to 500 characters. */
const MAX_TITLE = 300;

/** One line that tells the instructor which video a report is about, and where the learner stopped. */
export function videoReference({ src, title, seconds }: VideoFeedbackTarget): string {
  const fileName = src.split(/[?#]/)[0].split("/").filter(Boolean).at(-1) ?? src;
  const name = (title?.trim() || fileName).slice(0, MAX_TITLE);
  const whole = Math.floor(seconds ?? 0);
  if (whole < 1) return `Video "${name}"`;
  return `Video "${name}" at ${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
