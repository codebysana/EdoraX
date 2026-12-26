import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkMdx from "remark-mdx";
import remarkGfm from "remark-gfm";
import { visit } from "unist-util-visit";
import { remarkChecklist } from "../../shared/mdx/remark-checklist.js";
import { remarkLearningLog } from "../../shared/mdx/remark-learning-log.js";
import { restoreInteractiveBlockTags } from "../../shared/mdx/restore-block-tags.js";
import { chapterBodyForReader } from "../../shared/lib/mdx-frontmatter.js";
import { parseLearningLog, type LearningLogData } from "../../shared/lib/learning-log.js";

export type ReflectionRequirements = {
  checklistIds: string[];
  checklistDefaults: Record<string, boolean>;
  questionIds: string[];
};

function readerSource(source: string): string {
  return restoreInteractiveBlockTags(chapterBodyForReader(source));
}

type JsxAttribute = {
  name?: string;
  value?: string | boolean | { value?: string } | null;
};

function expressionSource(attribute: JsxAttribute | undefined): string | null {
  if (!attribute || attribute.value == null) return null;
  if (typeof attribute.value === "string") return attribute.value;
  if (
    typeof attribute.value === "object" &&
    "value" in attribute.value &&
    typeof attribute.value.value === "string"
  ) return attribute.value.value;
  return null;
}

function isTrueAttribute(attribute: JsxAttribute | undefined): boolean {
  if (!attribute) return false;
  if (attribute.value === true) return true;
  return typeof attribute.value === "object" && attribute.value?.value === "true";
}

function checklistItemsFromJson(raw: string): Array<{ id: string; defaultChecked: boolean }> {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      if (!item || typeof item !== "object" || !("id" in item)) return [];
      const id = (item as { id?: unknown }).id;
      if (typeof id !== "string" || id.length === 0) return [];
      const defaultChecked = "defaultChecked" in item && item.defaultChecked === true;
      return [{ id, defaultChecked }];
    });
  } catch {
    return [];
  }
}

function idsFromJson(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      if (!item || typeof item !== "object" || !("id" in item)) return [];
      const id = (item as { id?: unknown }).id;
      return typeof id === "string" && id.length > 0 ? [id] : [];
    });
  } catch {
    return [];
  }
}

/** Checklist item ids and learning-log question ids, using the same transforms as the reader. */
export function extractReflectionRequirements(source: string): ReflectionRequirements {
  let tree: ReturnType<ReturnType<typeof unified>["parse"]>;
  try {
    const processor = unified()
      .use(remarkParse)
      .use(remarkMdx)
      .use(remarkGfm)
      .use(remarkChecklist)
      .use(remarkLearningLog);
    tree = processor.runSync(processor.parse(readerSource(source)));
  } catch {
    return { checklistIds: [], checklistDefaults: {}, questionIds: [] };
  }

  const checklistIds: string[] = [];
  const checklistDefaults: Record<string, boolean> = {};
  const questionIds: string[] = [];

  visit(tree, (node) => {
    if (!node || typeof node !== "object" || !("type" in node)) return;
    const type = (node as { type?: string }).type;
    if (type !== "mdxJsxFlowElement" && type !== "mdxJsxTextElement") return;
    const element = node as { name?: string; attributes?: JsxAttribute[] };
    const field = element.name === "Checklist" ? "items" : element.name === "LearningLog" ? "questions" : null;
    if (!field) return;
    if (field === "items" && !isTrueAttribute(
      element.attributes?.find((attribute) => attribute.name === "isGate")
    )) return;
    const raw = expressionSource(element.attributes?.find((attribute) => attribute.name === field));
    if (!raw) return;
    if (field === "items") {
      for (const item of checklistItemsFromJson(raw)) {
        checklistIds.push(item.id);
        checklistDefaults[item.id] = item.defaultChecked;
      }
    } else {
      questionIds.push(...idsFromJson(raw));
    }
  });

  return { checklistIds, checklistDefaults, questionIds };
}

/** Learning-log questions (id and title) in reading order, using the same transform as the reader. */
export function extractLearningLogQuestions(source: string): Array<{ id: string; title: string }> {
  let tree: ReturnType<ReturnType<typeof unified>["parse"]>;
  try {
    const processor = unified().use(remarkParse).use(remarkMdx).use(remarkGfm).use(remarkLearningLog);
    tree = processor.runSync(processor.parse(readerSource(source)));
  } catch {
    return [];
  }
  const questions: Array<{ id: string; title: string }> = [];
  visit(tree, (node) => {
    if (!node || typeof node !== "object" || !("type" in node)) return;
    const element = node as { type?: string; name?: string; attributes?: JsxAttribute[] };
    if (element.type !== "mdxJsxFlowElement" || element.name !== "LearningLog") return;
    const raw = expressionSource(element.attributes?.find((attribute) => attribute.name === "questions"));
    if (!raw) return;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      for (const item of parsed) {
        const { id, title } = (item ?? {}) as { id?: unknown; title?: unknown };
        if (typeof id === "string" && id && typeof title === "string" && title) questions.push({ id, title });
      }
    } catch {
      // A malformed list is skipped; the rest of the chapter still reads.
    }
  });
  return questions;
}

export function reflectionSatisfied(requirements: ReflectionRequirements, log: LearningLogData): boolean {
  const gaps = reflectionGapCounts(requirements, log);
  return gaps.checklistItems === 0 && gaps.learningLogAnswers === 0;
}

export function reflectionGapCounts(
  requirements: ReflectionRequirements,
  log: LearningLogData
): { checklistItems: number; learningLogAnswers: number } {
  let checklistItems = 0;
  let learningLogAnswers = 0;
  for (const id of requirements.checklistIds) {
    if (!(log.checklist?.[id]?.checked ?? requirements.checklistDefaults[id] ?? false)) {
      checklistItems += 1;
    }
  }
  for (const id of requirements.questionIds) {
    if (!(log.answers[id]?.text ?? "").trim()) learningLogAnswers += 1;
  }
  return { checklistItems, learningLogAnswers };
}

export function milestoneReflectionBlocked(source: string, learningLog: unknown): boolean {
  const gaps = reflectionGapCounts(extractReflectionRequirements(source), parseLearningLog(learningLog));
  return gaps.checklistItems > 0 || gaps.learningLogAnswers > 0;
}

export function milestoneReflectionGaps(source: string, learningLog: unknown): {
  checklistItems: number;
  learningLogAnswers: number;
} {
  return reflectionGapCounts(extractReflectionRequirements(source), parseLearningLog(learningLog));
}
