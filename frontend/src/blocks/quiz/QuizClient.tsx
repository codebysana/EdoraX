"use client";

import type { ComponentProps } from "react";
import { apiFetch } from "@/lib/api-client";
import { notifyChapterProgressChanged } from "@/lib/chapter-progress-sync";
import { answerPath, useVisitorChapter } from "@/components/learn/visitor-chapter";
import { playFeedback } from "@/lib/sound-feedback";
import { QuizClient as SharedQuizClient } from "@buildment/learning-ui/blocks/exercises/QuizClient";

type Props = ComponentProps<typeof SharedQuizClient>;
type RespondResult = { isCorrect: boolean | null; score: number | null; maxScore: number | null; explanation?: string };

export function QuizClient(props: Props) {
  const visitor = useVisitorChapter();
  return (
    <SharedQuizClient
      {...props}
      onRespond={(payload) => apiFetch<RespondResult>(answerPath(props.id, visitor), { method: "POST", json: payload })}
      onComplete={visitor ? undefined : notifyChapterProgressChanged}
      onFeedback={playFeedback}
    />
  );
}
