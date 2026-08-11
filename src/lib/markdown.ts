import "server-only";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkRehype from "remark-rehype";
import rehypeKatex from "rehype-katex";
import rehypeStringify from "rehype-stringify";

/** Solution explanations are markdown with LaTeX. They were being dumped into
 *  the page as raw text, so students saw literal `####`, `**bold**` and
 *  `$$\frac{a}{b}$$` instead of a rendered worked solution — and the text was
 *  cut off at 1400 characters, which truncated half of them mid-sentence.
 *
 *  Rendered on the server so no markdown parser ships to the phone. */
const pipeline = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkMath)
  .use(remarkRehype)
  .use(rehypeKatex)
  .use(rehypeStringify);

const cache = new Map<string, string>();

export function renderMarkdown(md: string): string {
  if (!md) return "";
  const hit = cache.get(md);
  if (hit !== undefined) return hit;
  const html = String(pipeline.processSync(md));
  cache.set(md, html);
  return html;
}
