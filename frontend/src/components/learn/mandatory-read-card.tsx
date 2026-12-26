"use client";

import { useState } from "react";
import { MustReadCard } from "@buildment/learning-ui/blocks/must-read/MustReadCard";
import { useVisitorChapter } from "@/components/learn/visitor-chapter";
import { playFeedback } from "@/lib/sound-feedback";
import { apiFetch } from "@/lib/api-client";
import { notifyChapterProgressChanged } from "@/lib/chapter-progress-sync";

type Props = {
  title: string;
  href: string;
  source?: string;
  summary: string;
  readMinutes?: number;
  blockId?: string;
  initialRead?: boolean;
  required?: boolean;
};

export function MandatoryReadCard({ blockId, initialRead = false, ...props }: Props) {
  const visitor = useVisitorChapter();
  const [read, setRead] = useState(initialRead);
  function markRead() {
    if (read) return;
    setRead(true);
    playFeedback("check");
    if (blockId && !visitor) {
      void apiFetch(`/api/v1/blocks/${encodeURIComponent(blockId)}/respond`, {
        method: "POST",
        json: { complete: true },
      })
        .then(() => notifyChapterProgressChanged())
        .catch(() => setRead(false));
    }
  }
  return <MustReadCard {...props} blockId={blockId} read={read} onReadChange={markRead} />;
}
