"use client";

import { useCallback, useRef, type ReactNode } from "react";
import {
  VideoFeedbackContext,
  type VideoFeedbackTarget,
} from "@buildment/learning-ui/components/learn/video-feedback-context";
import { ReportIssueDialog, type ReportIssueHandle } from "./report-issue-dialog";
import { videoReference } from "./video-reference";

/** Gives every video inside it a Feedback button that opens the lesson report, filled in with the video and the moment. */
export function VideoFeedbackProvider({
  courseId,
  chapterId,
  chapterTitle,
  children,
}: {
  courseId: string;
  chapterId: string;
  chapterTitle: string;
  children?: ReactNode;
}) {
  const dialog = useRef<ReportIssueHandle>(null);
  const giveFeedback = useCallback((video: VideoFeedbackTarget) => dialog.current?.openAbout(videoReference(video)), []);

  return (
    <VideoFeedbackContext.Provider value={giveFeedback}>
      {children}
      <ReportIssueDialog
        ref={dialog}
        courseId={courseId}
        chapterId={chapterId}
        chapterTitle={chapterTitle}
        variant="video"
      />
    </VideoFeedbackContext.Provider>
  );
}
