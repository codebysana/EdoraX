import { describe, expect, it } from "vitest";
import { extractLearningLogQuestions, extractReflectionRequirements, reflectionSatisfied } from "../../../../src/services/progress/reflection.js";
import { parseLearningLog } from "../../../../src/shared/lib/learning-log.js";

describe("extractReflectionRequirements", () => {
  it("reads checklist and learning-log ids from the reader transforms", () => {
    const source = `
## Gate checklist

- [ ] Explain the request path
- [ ] Name the collection

## Learning log

1. **What changed?** Describe the decision.
`;
    const requirements = extractReflectionRequirements(source);
    expect(requirements.checklistIds).toHaveLength(2);
expect(requirements.checklistDefaults).toEqual({
  "explain-the-request-path-0": false,
  "name-the-collection-1": false,
});
    expect(requirements.questionIds).toHaveLength(1);
  });

  it("reads authored checklist and learning-log props", () => {
    const source = `
<Checklist isGate={true} items={[{"id":"box-1","label":"Done"}]} />

<LearningLog questions={[{"id":"q-1","title":"Why?"}]} />
`;
    expect(extractReflectionRequirements(source)).toEqual({
      checklistIds: ["box-1"],
      checklistDefaults: { "box-1": false },
      questionIds: ["q-1"],
    });
  });

  it("keeps authored checked checklist defaults", () => {
    expect(extractReflectionRequirements(`
## Gate checklist

- [x] Already done
`)).toEqual({
      checklistIds: ["already-done-0"],
      checklistDefaults: { "already-done-0": true },
      questionIds: [],
    });
  });

  it("does not gate on task lists outside a gate heading", () => {
    const requirements = extractReflectionRequirements(`
## A gentle checklist

- [ ] Required reflection item

## What your mentor looks for

- [ ] Ordinary lesson activity
`);
    expect(requirements.checklistIds).toEqual(["required-reflection-item-0"]);
  });

  it("does not treat an unmarked authored checklist as a gate", () => {
    expect(extractReflectionRequirements(`
<Checklist items={[{"id":"practice","label":"Practice item"}]} />
<LearningLog questions={[{"id":"q-1","title":"Why?"}]} />
`)).toEqual({
      checklistIds: [],
      checklistDefaults: {},
      questionIds: ["q-1"],
    });
  });

  it("generates matching checklist ids when escaped inline components are restored", () => {
    const source = `
## Gate checklist

- [ ] I can explain &lt;GlossaryTerm term="tawakkul" definition="Trust." /> as trusting Allah with my heart
`;
    const withoutTerm = `
## Gate checklist

- [ ] I can explain as trusting Allah with my heart
`;
    expect(extractReflectionRequirements(source).checklistIds).toEqual(
      extractReflectionRequirements(withoutTerm).checklistIds
    );
  });
});

describe("reflectionSatisfied", () => {
  const requirements = {
    checklistIds: ["box-1"],
    checklistDefaults: { "box-1": false },
    questionIds: ["q-1"],
  };

  it("requires every checklist item and a non-empty answer", () => {
    const empty = parseLearningLog(null);
    expect(reflectionSatisfied(requirements, empty)).toBe(false);
    expect(reflectionSatisfied(requirements, parseLearningLog({
      version: 1,
      answers: { "q-1": { text: "Because the route is locked.", updatedAt: "2026-01-01T00:00:00.000Z" } },
      checklist: { "box-1": { checked: true, updatedAt: "2026-01-01T00:00:00.000Z" } },
    }))).toBe(true);
  });

  it("uses the authored checked state unless the learner explicitly unchecks it", () => {
    const authoredChecked = {
      checklistIds: ["box-1"],
      checklistDefaults: { "box-1": true },
      questionIds: ["q-1"],
    };
    const answers = { "q-1": { text: "Done.", updatedAt: "2026-01-01T00:00:00.000Z" } };
    expect(reflectionSatisfied(authoredChecked, parseLearningLog({ version: 1, answers }))).toBe(true);
    expect(reflectionSatisfied(authoredChecked, parseLearningLog({
      version: 1,
      answers,
      checklist: { "box-1": { checked: false, updatedAt: "2026-01-01T00:00:00.000Z" } },
    }))).toBe(false);
  });
});

describe("extractLearningLogQuestions", () => {
  it("returns each question id with its title in reading order", () => {
    const source = `
## Learning log

1. **What changed?** Describe the decision.
2. **What would you try next?**
`;
    const questions = extractLearningLogQuestions(source);
    expect(questions.map((q) => q.title)).toEqual(["What changed?", "What would you try next?"]);
    expect(new Set(questions.map((q) => q.id)).size).toBe(2);
  });

  it("reads authored LearningLog props and ignores chapters without one", () => {
    expect(extractLearningLogQuestions(`<LearningLog questions={[{"id":"q-1","title":"Why?"}]} />`)).toEqual([{ id: "q-1", title: "Why?" }]);
    expect(extractLearningLogQuestions("# Just prose")).toEqual([]);
  });
});
