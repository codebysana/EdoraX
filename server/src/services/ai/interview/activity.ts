// Provider transcription is the activity signal. A live microphone alone says nothing about speech.
export function meaningful(text: string) {
  const value = text.trim();
  return /[\p{L}\p{N}]/u.test(value) && !/^(?:\[.*\]|\(.*\)|<.*>|noise|silence|music|inaudible|background noise)$/i.test(value);
}

export const graceMs = 15000;

export class ActivityClock {
  waitingSince: number | null = null;
  playbackEnd = 0;
  generating = true;
  lastPacket: number;
  lastOutput: number;
  lastSpeech: number | null = null;
  private graceRemaining = graceMs;

  constructor(readonly expiresAt: number, readonly inactivitySeconds: number, now: number) {
    this.lastPacket = this.lastOutput = now;
  }

  heartbeat(now: number) {
    const gap = now - this.lastPacket;
    if (gap > 2500 && this.waitingSince !== null) {
      const pause = Math.min(gap, this.graceRemaining);
      this.waitingSince += pause;
      this.graceRemaining -= pause;
    }
    this.lastPacket = now;
  }

  output(now: number, audioBytes: number) {
    this.lastOutput = now;
    this.generating = true;
    this.waitingSince = null;
    if (audioBytes) this.playbackEnd = Math.max(now, this.playbackEnd) + audioBytes / 48;
  }

  complete(now: number) {
    if (!this.generating) return;
    this.generating = false;
    this.waitingSince = Math.max(now, this.playbackEnd);
  }

  speech(text: string, now: number) {
    if (this.waitingSince === null || now < this.waitingSince || !meaningful(text)) return false;
    this.graceRemaining = graceMs;
    this.lastSpeech = this.waitingSince = now;
    return true;
  }

  reason(now: number) {
    if (now >= this.expiresAt) return "Time expired";
    if (now - this.lastPacket >= graceMs) return "Connection lost";
    if (this.generating && now - this.lastOutput >= 45000) return "Gemini stopped responding";
    if (this.waitingSince !== null && now - this.waitingSince >= this.inactivitySeconds * 1000) {
      // A missing transport heartbeat gets bounded grace, never a fresh inactivity window.
      if (now - this.lastPacket > 2500) return null;
      return "User inactive for " + this.inactivitySeconds + " seconds";
    }
    return null;
  }
}
