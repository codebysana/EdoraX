import { unified } from "unified";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { visit } from "unist-util-visit";

// The text of a chapter as a visitor may have it. An exercise written in the editor can carry its
// answer in the tag itself (correctOptionIds, sampleAnswer, tests, solution). The reader only needs
// the id: it loads the question from the API, which never sends an answer. So every exercise becomes
// a tag with nothing but its id, and one without an id is left out.

const EXERCISES = ["Quiz", "Test", "Predict", "OpenQuestion", "CodeExercise", "AiInterview", "CapstoneCheck"];
const EXERCISE_FENCES = new Set(["quiz", "predict", "openquestion", "codeexercise", "aiinterview", "capstone", "capstonecheck"]);
const ID = /^[\w-]+$/;

type Node = {
  type: string;
  name?: string | null;
  lang?: string | null;
  attributes?: Array<{ type: string; name?: string; value?: unknown }>;
  position?: { start: { offset?: number }; end: { offset?: number } };
};

/** Null when the text cannot be read as MDX: then nothing is served, instead of something unchecked. */
export function publicChapterSource(source: string): string | null {
  // Older chapters hold tags with escaped brackets, which the reader turns back into tags.
  const text = source.replace(new RegExp(`&lt;(?:${EXERCISES.join("|")})\\b[\\s\\S]*?(?:/&gt;|/>)`, "g"), "");
  const cuts: Array<{ from: number; to: number; put: string }> = [];
  try {
    visit(unified().use(remarkParse).use(remarkMdx).parse(text), (raw) => {
      const node = raw as Node;
      const tag = (node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") && EXERCISES.includes(node.name ?? "");
      const fence = node.type === "code" && EXERCISE_FENCES.has((node.lang ?? "").toLowerCase());
      if (!tag && !fence) return undefined;
      const from = node.position?.start.offset;
      const to = node.position?.end.offset;
      if (from === undefined || to === undefined) throw new Error("An exercise without a position");
      const id = node.attributes?.find((attribute) => attribute.type === "mdxJsxAttribute" && attribute.name === "id")?.value;
      cuts.push({ from, to, put: tag && typeof id === "string" && ID.test(id) ? `<${node.name} id="${id}" />` : "" });
      return "skip";
    });
  } catch {
    return null;
  }
  return cuts.sort((a, b) => b.from - a.from).reduce((out, cut) => out.slice(0, cut.from) + cut.put + out.slice(cut.to), text);
}
