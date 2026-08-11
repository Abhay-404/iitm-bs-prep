/** Compile every lesson MDX with the same plugin set the app uses, and report
 *  each failure with its file and message. Cheaper than a full next build. */
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { compile } from "@mdx-js/mdx";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

const root = path.join(process.cwd(), "src", "content", "managerial-economics", "lessons");
const files = [];
for (const dir of fs.existsSync(root) ? fs.readdirSync(root) : []) {
  const d = path.join(root, dir);
  if (!fs.statSync(d).isDirectory()) continue;
  for (const f of fs.readdirSync(d)) if (f.endsWith(".mdx")) files.push(path.join(d, f));
}

let bad = 0;
for (const file of files) {
  const { content } = matter(fs.readFileSync(file, "utf8"));
  try {
    await compile(content, {
      remarkPlugins: [remarkMath],
      rehypePlugins: [rehypeKatex],
    });
    console.log(`ok    ${path.basename(file)}`);
  } catch (err) {
    bad++;
    console.log(`FAIL  ${path.basename(file)}`);
    console.log(`      ${String(err.message).split("\n")[0]}`);
    if (err.line) console.log(`      at body line ${err.line}, column ${err.column}`);
  }
}
console.log(`\n${files.length - bad} ok, ${bad} failing`);
process.exit(bad ? 1 : 0);
