"use client";

import type { ComponentProps } from "react";
import { apiFetch } from "@/lib/api-client";
import { notifyChapterProgressChanged } from "@/lib/chapter-progress-sync";
import { answerPath, useVisitorChapter } from "@/components/learn/visitor-chapter";
import { playFeedback } from "@/lib/sound-feedback";
import { PredictClient as SharedPredictClient } from "@buildment/learning-ui/blocks/exercises/PredictClient";

type Props = ComponentProps<typeof SharedPredictClient>;
type RespondResult = { isCorrect: boolean | null; score: number | null; maxScore: number | null; explanation?: string };

export function PredictClient(props: Props) {
  const visitor = useVisitorChapter();
  return (
    <SharedPredictClient
      {...props}
      onRespond={(payload) => apiFetch<RespondResult>(answerPath(props.id, visitor), { method: "POST", json: payload })}
      onComplete={visitor ? undefined : notifyChapterProgressChanged}
      onFeedback={playFeedback}
    />
  );
}
