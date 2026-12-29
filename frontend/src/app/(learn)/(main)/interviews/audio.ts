import { ApiError, apiFetch } from "@/lib/api-client";
import type { AttemptView, VoiceFrame } from "@/shared/api/interviews";

export class InterviewAudio {
  private context = new AudioContext({ sampleRate: 16000 });
  private stream?: MediaStream;
  private controller = new AbortController();
  private playbackEnd = 0;
  private listening = false;
  private chunks: Uint8Array[] = [];

  async prepare() {
    await this.context.resume();
    await this.context.audioWorklet.addModule("/interview-mic.js");
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    if (this.controller.signal.aborted) {
      stream.getTracks().forEach((track) => track.stop());
      throw new Error("Closed");
    }
    this.stream = stream;
    const mic = new AudioWorkletNode(this.context, "interview-mic");
    mic.port.onmessage = ({ data }) => {
      if (!this.listening || this.context.currentTime < this.playbackEnd) return;
      this.chunks.push(new Uint8Array(data));
      if (this.chunks.length > 14) this.chunks.shift();
    };
    this.context.createMediaStreamSource(stream).connect(mic).connect(this.context.destination);
  }

  private play(audio: string) {
    const bytes = Uint8Array.from(atob(audio), (c) => c.charCodeAt(0));
    const samples = new Int16Array(bytes.buffer);
    const buffer = this.context.createBuffer(1, samples.length, 24000);
    buffer.copyToChannel(Float32Array.from(samples, (n) => n / 32768), 0);
    const node = this.context.createBufferSource();
    node.buffer = buffer;
    node.connect(this.context.destination);
    const start = Math.max(this.context.currentTime, this.playbackEnd);
    node.start(start);
    this.playbackEnd = start + buffer.duration;
  }

  async run(id: string, update: (attempt: AttemptView, label: string) => void, reconnect: () => void) {
    const connection = crypto.randomUUID();
    const signal = this.controller.signal;
    let sequence = 0;
    let offlineSince = 0;
    while (!signal.aborted) {
      const start = Date.now();
      const pcm = this.chunks.splice(0).map((chunk) => String.fromCharCode(...chunk)).join("");
      try {
        const frame = await apiFetch<VoiceFrame>("/api/v1/interviews/attempts/" + id + "/audio", {
          method: "POST", json: { connection, sequence, pcm: pcm ? btoa(pcm) : undefined },
          signal: AbortSignal.any([signal, AbortSignal.timeout(sequence ? 5000 : 14000)]),
        });
        if (signal.aborted) return;
        sequence++;
        offlineSince = 0;
        for (const audio of frame.audio) this.play(audio);
        this.listening = frame.listening;
        const ready = this.listening && this.context.currentTime >= this.playbackEnd;
        update(frame.attempt, ready ? "Listening to your answer" : "Interviewer speaking or preparing a question");
        if (frame.attempt.status !== "ACTIVE") return;
      } catch (error) {
        if (signal.aborted) return;
        if (error instanceof ApiError && error.status < 500) throw error;
        offlineSince ||= start;
        if (Date.now() - offlineSince > 10000 || error instanceof ApiError) throw error;
        reconnect();
      }
      await new Promise((resolve) => setTimeout(resolve, Math.max(80, (offlineSince ? 900 : 400) - (Date.now() - start))));
    }
  }

  stop() {
    this.controller.abort();
    this.stream?.getTracks().forEach((track) => track.stop());
    if (this.context.state !== "closed") void this.context.close();
  }
}
