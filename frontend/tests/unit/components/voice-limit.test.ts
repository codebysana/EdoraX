import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { VoiceAiSession, type VoiceLiveController } from "@buildment/learning-ui/components/voice/VoiceAiSession";
import { isVoiceLimitError } from "@/components/voice/voice-limit";
import { ApiError } from "@/lib/api-client";
import type { VoiceSessionView } from "@/shared/voice/api";

const noop = () => {};

const session: VoiceSessionView = {
  id: "vs_1",
  mode: "exercise",
  status: "ACTIVE",
  title: "Agent design",
  topic: null,
  courseId: null,
  chapterId: null,
  blockId: null,
  transcript: [{ role: "assistant", content: "Ready?", at: "2026-12-13T15:00:00.000Z", inputKind: "voice" }],
  board: null,
  turnCount: 3,
  maxTurns: 8,
  maxDurationSeconds: 420,
  elapsedSeconds: 582,
  limitReached: true,
  canFinish: true,
  summary: null,
  startedAt: "2026-12-13T15:00:00.000Z",
  finishedAt: null,
};

const live: VoiceLiveController = {
  connected: true,
  connecting: false,
  micActive: false,
  speaking: false,
  muted: false,
  audioLevel: 0,
  liveUserText: "",
  liveAssistantText: "",
  error: null,
  onStartMic: async () => true,
  onStopMic: noop,
  onSendText: noop,
  onSetMuted: noop,
  onInterrupt: noop,
};

const render = (patch: Partial<VoiceSessionView>, controller: VoiceLiveController | null) =>
  renderToStaticMarkup(
    createElement(VoiceAiSession, {
      mode: "exercise",
      variant: "split",
      title: "Agent design",
      status: null,
      session: { ...session, ...patch },
      busy: false,
      error: null,
      onStart: noop,
      onSendTurn: noop,
      onCancelTurn: noop,
      onFinish: noop,
      onRestart: noop,
      live: controller,
    })
  );

describe("a live session that used up its time", () => {
  it("is recognised from the server's answer, and other failures are not", () => {
    expect(isVoiceLimitError(new ApiError("limit", 400, "VOICE_LIMIT_REACHED"))).toBe(true);
    expect(isVoiceLimitError(new ApiError("closed", 400, "VOICE_SESSION_CLOSED"))).toBe(false);
    expect(isVoiceLimitError(new Error("network"))).toBe(false);
    expect(isVoiceLimitError(null)).toBe(false);
  });

  it("never offers Reconnect live, because the server would refuse it", () => {
    const html = render({}, { ...live, connected: false, onReconnect: noop });
    expect(html).toContain("You reached the time limit");
    expect(html).not.toContain("Reconnect live");
    expect(html).not.toContain("Live paused");
    expect(html).not.toContain("press Space to speak");
  });

  it("still offers Reconnect live when only the connection dropped", () => {
    const html = render({ limitReached: false, elapsedSeconds: 60 }, { ...live, connected: false, onReconnect: noop });
    expect(html).toContain("Reconnect live");
  });

  it("shows the time allowed next to the time used", () => {
    expect(render({ limitReached: false }, live)).toMatch(/00:00 \/ 07:00/);
  });
});
