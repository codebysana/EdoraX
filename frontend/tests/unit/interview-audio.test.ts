import { afterEach, expect, it, vi } from "vitest";
import { InterviewAudio } from "@/app/(learn)/(main)/interviews/audio";
import { apiFetch } from "@/lib/api-client";

vi.mock("@/lib/api-client", () => ({ apiFetch: vi.fn(), ApiError: class extends Error {} }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("keeps the mic closed during the opening, sends PCM during the answer and releases audio", async () => {
  vi.useFakeTimers();
  const stop = vi.fn();
  const close = vi.fn();
  const port = { onmessage: (_event: { data: ArrayBuffer }) => {} };
  const capture = () => port.onmessage({ data: new Uint8Array([1, 2, 3, 4]).buffer });
  vi.stubGlobal("navigator", { mediaDevices: {
    getUserMedia: async () => ({ getTracks: () => [{ stop }] }),
  } });
  vi.stubGlobal("AudioContext", class {
    audioWorklet = { addModule: vi.fn() };
    currentTime = 0;
    resume = vi.fn();
    close = close;
    createMediaStreamSource() { return { connect: (node: unknown) => node }; }
  });
  vi.stubGlobal("AudioWorkletNode", class { port = port; connect = vi.fn(); });
  const audio = new InterviewAudio();
  await audio.prepare();
  const request = vi.mocked(apiFetch);
  const frame = { audio: [], attempt: { status: "ACTIVE" } };
  request.mockResolvedValueOnce({ ...frame, listening: false })
    .mockResolvedValueOnce({ ...frame, listening: true })
    .mockResolvedValueOnce({ ...frame, listening: false, attempt: { status: "ABANDONED" } });
  const loop = audio.run("abc", capture, vi.fn());
  await vi.advanceTimersByTimeAsync(1000);
  await loop;
  expect(request.mock.calls.map(([, args]) => (args?.json as { pcm?: string }).pcm)).toEqual([undefined, undefined, "AQIDBA=="]);
  audio.stop();
  expect(stop).toHaveBeenCalledOnce();
  expect(close).toHaveBeenCalledOnce();
});
