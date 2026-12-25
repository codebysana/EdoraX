"use client";

import { createContext, useContext } from "react";

export type VideoFeedbackTarget = {
  src: string;
  title?: string;
  /** Where the learner stopped, in seconds. Null when the player does not tell us (YouTube, Vimeo and so on). */
  seconds: number | null;
};

/** Set by pages that can send feedback about a lesson. Without it a video shows no feedback button. */
export const VideoFeedbackContext = createContext<((video: VideoFeedbackTarget) => void) | null>(null);

export function useVideoFeedback() {
  return useContext(VideoFeedbackContext);
}
