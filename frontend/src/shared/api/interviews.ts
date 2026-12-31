// GENERATED from server/src/shared — do not edit here. Run `pnpm sync-shared` in server/.
import type { AiInterviewTurn } from "../blocks/ai-interview/schema";
import { z } from "zod";

export const interviewCatalog = z.strictObject({
  tracks: z.array(z.strictObject({
    id: z.string().min(1),
    slug: z.string(),
    name: z.string(),
    description: z.string(),
    durationSeconds: z.int32().positive(),
    inactivityTimeoutSeconds: z.int32().positive(),
    topics: z.array(z.string()),
  })),
});
export type InterviewTrackView = z.infer<typeof interviewCatalog>["tracks"][number];

export const startAttemptBody = z.strictObject({ trackId: z.string().min(1).max(100), requestId: z.uuid() });
export const attemptParams = z.object({ id: z.string().min(1).max(100) });
export type StartAttempt = z.infer<typeof startAttemptBody>;
export type AttemptView = {
  id: string;
  trackId: string;
  status: "ACTIVE" | "FINISHED" | "ABANDONED";
  reason: string | null;
  durationSeconds: number;
  inactivitySeconds: number;
  expiresAt: number;
  serverTime: number;
  transcript: AiInterviewTurn[];
};

export const audioPacket = z.strictObject({
  connection: z.uuid(),
  sequence: z.int32().nonnegative(),
  pcm: z.string().max(96000).base64().optional(),
});
export type AudioPacket = z.infer<typeof audioPacket>;
export type VoiceFrame = {
  audio: string[];
  listening: boolean;
  attempt: AttemptView;
};
