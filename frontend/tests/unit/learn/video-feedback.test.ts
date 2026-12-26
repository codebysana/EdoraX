import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/actions/lesson-report", () => ({ reportLessonIssue: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/learn/course/lesson" }));

import { Video } from "@buildment/learning-ui/components/learn/video-embed";
import { VideoFeedbackProvider } from "@/components/help/video-feedback";
import { videoReference } from "@/components/help/video-reference";

const video = createElement(Video, { src: "https://cdn.example.com/judge.mp4", title: "LLM-as-judge and its pitfalls" });

describe("feedback on one video", () => {
  it("puts a feedback button under a lesson video", () => {
    const html = renderToStaticMarkup(
      createElement(VideoFeedbackProvider, { courseId: "c1", chapterId: "ch1", chapterTitle: "Judges" }, video)
    );
    expect(html).toContain('aria-label="Give feedback on this video: LLM-as-judge and its pitfalls"');
  });

  it("shows no button where a report has no lesson to go to, such as the instructor preview", () => {
    expect(renderToStaticMarkup(video)).not.toContain("Give feedback on this video");
  });

  it("tells the instructor which video and which moment", () => {
    expect(videoReference({ title: "LLM-as-judge and its pitfalls", src: "https://x/y.mp4", seconds: 67.9 })).toBe(
      'Video "LLM-as-judge and its pitfalls" at 1:07'
    );
  });

  it("leaves the moment out when the video was not started, and falls back to the file name", () => {
    expect(videoReference({ title: "Judges", src: "https://x/y.mp4", seconds: 0 })).toBe('Video "Judges"');
    expect(videoReference({ src: "https://x/videos/llm-judge.mp4?v=2", seconds: null })).toBe('Video "llm-judge.mp4"');
  });

  it("stays inside the 500 characters a report can quote", () => {
    expect(videoReference({ title: "a".repeat(900), src: "https://x/y.mp4", seconds: 5 }).length).toBeLessThanOrEqual(500);
  });
});
