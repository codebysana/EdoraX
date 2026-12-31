import { expect, it } from "vitest";
import { ActivityClock } from "../../src/services/ai/interview/activity.js";

it("starts silence after playback, ignores noise and renews on real speech only", () => {
  const c = new ActivityClock(1500000, 60, 0);
  c.output(1000, 480000);
  c.complete(2000);
  expect(c.speech("speaker echo", 3000)).toBe(false);
  for (const text of [" ", "...", "[noise]", "(music)", "background noise"]) expect(c.speech(text, 50000)).toBe(false);
  c.lastPacket = 70999;
  expect(c.reason(70999)).toBeNull();
  expect(c.reason(71000)).toBe("User inactive for 60 seconds");
  expect(c.speech("I used an index", 70999)).toBe(true);
  c.lastPacket = 130999;
  expect(c.reason(130998)).toBeNull();
  expect(c.reason(130999)).toBe("User inactive for 60 seconds");
});

it("distinguishes generation, network grace, hard expiration and custom timeouts", () => {
  const c = new ActivityClock(100000, 10, 0);
  c.lastPacket = 12000;
  expect(c.reason(12000)).toBeNull();
  c.complete(12000);
  expect(c.reason(23000)).toBeNull();
  expect(c.reason(27000)).toBe("Connection lost");
  c.lastPacket = 24000;
  expect(c.reason(24000)).toBe("User inactive for 10 seconds");
  c.output(25000, 0);
  expect(c.reason(26000)).toBeNull();
  expect(c.reason(100000)).toBe("Time expired");
});

it("pauses an interrupted response briefly without resetting the whole window", () => {
  const c = new ActivityClock(1500000, 60, 0);
  c.complete(0);
  c.lastPacket = 58000;
  c.heartbeat(63000);
  expect(c.reason(63000)).toBeNull();
  c.heartbeat(65000);
  expect(c.reason(65000)).toBe("User inactive for 60 seconds");
});
