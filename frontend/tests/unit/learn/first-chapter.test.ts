import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { VisitorChapterProvider, VisitorExerciseCard, answerPath } from "@/components/learn/visitor-chapter";
import { OpenQuestionClient } from "@/blocks/open-question/OpenQuestionClient";

const visitor = { enrollHref: "/signup?redirectTo=%2Fcourses%2Fx%2Fcheckout", enrollLabel: "Enroll for $10" };
const asVisitor = (child: React.ReactElement) => renderToStaticMarkup(createElement(VisitorChapterProvider, visitor as never, child));

describe("the open first chapter", () => {
  it("only checks a visitor's answer, and saves a learner's", () => {
    expect(answerPath("blk 1", visitor)).toBe("/api/v1/blocks/blk%201/try");
    expect(answerPath("blk", null)).toBe("/api/v1/blocks/blk/respond");
  });

  it("shows a visitor the written question with the way in, and no answer box", () => {
    const question = createElement(OpenQuestionClient, { id: "q", config: { prompt: "What happened?" } } as never);
    const html = asVisitor(question);
    expect(html).toContain("What happened?");
    expect(html).toContain("Enroll for $10");
    expect(html).not.toContain("<textarea");
  });

  it("shows nothing extra to a learner", () => {
    expect(renderToStaticMarkup(createElement(VisitorExerciseCard, { kind: "Code exercise" }))).toBe("");
  });
});
