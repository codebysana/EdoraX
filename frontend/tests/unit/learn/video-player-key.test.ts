import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { Video } from "@buildment/learning-ui/components/learn/video-embed";

/** The custom player inside the card that `Video` returns. */
function playerOf(src: string): ReactElement {
  const card = Video({ src, title: "Lesson", variant: "hero" }) as ReactElement<{ children: ReactNode }>;
  const player = Children.toArray(card.props.children).find(
    (child) => isValidElement<{ src?: string }>(child) && child.props.src === src
  );
  if (!isValidElement(player)) throw new Error("No player found");
  return player;
}

describe("lesson video player", () => {
  // The instructor preview changes lesson with ?chapter=, so React keeps the page mounted. With no
  // key it also kept the <video>, and the browser left the old lesson's caption on the picture.
  it("is a new player for each video", () => {
    const first = playerOf("https://cdn.example.com/lesson-1.mp4");
    const second = playerOf("https://cdn.example.com/lesson-2.mp4");
    expect(first.key).not.toBe(second.key);
  });

  it("stays the same player while the video is the same", () => {
    const src = "https://cdn.example.com/lesson-1.mp4";
    expect(playerOf(src).key).toBe(playerOf(src).key);
  });
});
