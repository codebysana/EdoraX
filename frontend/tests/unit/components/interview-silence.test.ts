import { describe, expect, it } from "vitest";
import { shouldCancelInterviewForSilence } from "@/components/voice/interview-silence";
import { VOICE_MODE_META } from "@/shared/voice/modes";
import { VOICE_LIMITS } from "@/shared/voice/schema";

const base = {
  now: 120_000,
  lastUserSpeechAt: 0,
  active: true,
  connected: true,
  connecting: false,
  micActive: true,
  muted: false,
  userSpeaking: false,
  aiSpeaking: false,
  awaitingReply: false,
  opening: false,
};

describe("mock interview length", () => {
  it("leaves enough answers to use the full 25 minutes", () => {
    const { defaultMaxMinutes, defaultMaxTurns } = VOICE_MODE_META.interview;
    expect(defaultMaxMinutes).toBe(25);
    // An answer and its follow-up take a bit over a minute.
    expect(defaultMaxTurns).toBeGreaterThanOrEqual(20);
    expect(defaultMaxTurns).toBeLessThanOrEqual(VOICE_LIMITS.maxTurns);
  });
});

describe("interview silence auto-cancel", () => {
  it("cancels after a full minute with no learner speech", () => {
    expect(shouldCancelInterviewForSilence({ ...base, now: 59_999 })).toBe(false);
    expect(shouldCancelInterviewForSilence({ ...base, now: 60_000 })).toBe(true);
  });

  it("does not cancel while the learner or interviewer is speaking", () => {
    expect(shouldCancelInterviewForSilence({ ...base, userSpeaking: true })).toBe(false);
    expect(shouldCancelInterviewForSilence({ ...base, aiSpeaking: true })).toBe(false);
    expect(shouldCancelInterviewForSilence({ ...base, awaitingReply: true })).toBe(false);
  });

  it("does not cancel while connecting, muted, or not live", () => {
    expect(shouldCancelInterviewForSilence({ ...base, connecting: true })).toBe(false);
    expect(shouldCancelInterviewForSilence({ ...base, muted: true })).toBe(false);
    expect(shouldCancelInterviewForSilence({ ...base, connected: false })).toBe(false);
    expect(shouldCancelInterviewForSilence({ ...base, micActive: false })).toBe(false);
  });
});
