import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Video } from "../../../../../packages/learning-ui/src/components/learn/video-embed";

const html = renderToStaticMarkup(
  createElement(Video, {
    src: "https://audio.edorax.com/videos/example/example-720p.mp4",
    title: "Example",
    transcriptUrl: "https://audio.edorax.com/videos/example/example-720p.vtt",
  })
);

function classesOf(pattern: RegExp): string[] {
  const match = html.match(pattern);
  if (!match?.[1]) throw new Error(`Not found in the player: ${pattern}`);
  return match[1].split(/\s+/);
}

// On a phone the control bar is taller than half the picture, so its clear top edge lies over the
// big play button. Only the timeline and the buttons may take a tap there.
describe("video control bar on a phone", () => {
  it("lets a tap on its empty area reach the big play button", () => {
    expect(classesOf(/<div class="([^"]*bg-gradient-to-t[^"]*)"/)).toContain("pointer-events-none");
  });

  it("still takes taps on the timeline", () => {
    expect(classesOf(/<div role="slider"[^>]*class="([^"]*)"/)).toContain("pointer-events-auto");
  });

  it("still takes taps on the control buttons", () => {
    expect(classesOf(/<div class="([^"]*)"><div class="[^"]*"><button type="button" aria-label="Play"/)).toContain(
      "pointer-events-auto"
    );
  });
});
