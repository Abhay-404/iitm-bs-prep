/** The duo lesson format — agent-generated JSON per WIDGET_SCHEMA.md.
 *
 *  A lesson is a sequence of SLIDES, every one an interaction. There is no
 *  slide the student can pass by reading: teaching happens inside the widgets,
 *  and the naming/explanation arrives in `expl` AFTER the student commits.
 */

export type Render = "text" | "math" | "code";

/** A small teaching graph the player draws as SVG. Exists because AI-Search
 *  teaching was impossible without it: authors were describing adjacency
 *  lists in prose and asking students to trace searches on graphs they could
 *  not see. */
export interface DuoGraph {
  /** grid coordinates, roughly 0–6 in each axis; the player scales */
  nodes: { id: string; x: number; y: number; h?: number | string }[];
  /** "P-Q" undirected · "P>Q" directed */
  edges: string[];
  start?: string;
  goal?: string;
}

interface Common {
  render?: Render;
  hints?: string[];
  todo?: string;
  /** a figure from public/duo-assets/ — only paths the brief listed */
  img?: string;
  /** a small drawn graph — THE way to show a fresh teaching graph */
  graph?: DuoGraph;
}

/** Real past questions carry badges + bank ids; teaching widgets never do. */
interface Pyq extends Common {
  badges: string[];
  qids: string[];
  scenario?: string;
  expl: string;
  speed?: boolean;
  notSure?: boolean;
}

export type Slide =
  // narration — the ONE passive slide type. Interactions carry practice;
  // story slides carry INTRODUCTION: why a concept exists, where the lesson
  // is going. Used sparingly at act boundaries.
  | ({ t: "story"; title?: string; text: string } & Common)
  // teaching
  | ({ t: "taps"; hint: string; items: { txt: string; ok: boolean }[]; expl: string } & Common)
  | ({ t: "contrast"; hint: string; a: { txt: string; ok: boolean }; b: { txt: string; ok: boolean }; expl: string } & Common)
  | ({ t: "classify"; hint: string; buckets: string[]; mode?: "tap" | "swipe"; items: { txt: string; k: number }[]; expl: string } & Common)
  | ({ t: "chunks"; hint: string; pre?: string; multi?: boolean; chunks: { txt: string; ok: boolean }[]; expl: string } & Common)
  | ({ t: "build"; hint: string; pre?: string; slots: number; sep: string; bank: string[]; ans: string[]; expl: string } & Common)
  | ({ t: "order"; hint: string; items: string[]; expl: string } & Common)
  | ({ t: "worked"; h: string; intro: string; steps: { prompt: string; opts: string[]; ans: number; reveal: string }[] } & Common)
  | ({ t: "tablefill"; hint: string; cols: string[]; rows: (string | { ans: number | string })[][]; bank?: string[]; expl: string } & Common)
  | ({ t: "annotate"; hint: string; svg: string; regions: { id: string; ok: boolean }[]; expl: string } & Common)
  | ({ t: "guess"; q: string; opts: string[]; ans: number; expl: string } & Common)
  | ({ t: "compare"; q: string; a: string; b: string; ans: "<" | "=" | ">"; expl: string } & Common)
  | ({ t: "speedintro" } & Common)
  // real past questions
  | ({ t: "mcq"; q: string; opts: string[]; ans: number; why?: { q: string; opts: string[]; ans: number; txt: string } } & Pyq)
  | ({ t: "msq"; q: string; opts: string[]; ans: number[] } & Pyq)
  | ({ t: "numeric"; q: string; eq?: string; ans: number; range?: [number, number]; unit?: string } & Pyq)
  | ({ t: "tf"; q: string; ans: boolean; mode?: "tap" | "swipe" } & Pyq)
  | ({ t: "shorttext"; q: string; eq?: string; ans: string; accept?: string[]; caseSensitive?: boolean } & Pyq)
  | ({ t: "match"; q: string; left: string[]; right: string[] } & Pyq);

export interface DuoLesson {
  id: string;
  title: string;
  sub: string;
  marks: string;
  glyph: string;
  appearances: number;
  terms: string[];
  gloss: Record<string, [string, string]>;
  scenarios?: Record<string, string>;
  slides: Slide[];
}

export const PYQ_TYPES = new Set(["mcq", "msq", "numeric", "tf", "shorttext", "match"]);
const TEACH_TYPES = new Set([
  "story", "taps", "contrast", "classify", "chunks", "build", "order",
  "worked", "tablefill", "annotate", "guess", "compare", "speedintro",
]);

export function isPyq(s: Slide): s is Extract<Slide, { badges: string[] }> {
  return PYQ_TYPES.has(s.t);
}

export function duoQids(l: DuoLesson): string[] {
  return l.slides.flatMap((s) => (isPyq(s) ? s.qids : []));
}

/** "A>B" directed, "A-B" undirected. Node ids may contain any character except
 *  ">" ; "-" splits at its FIRST occurrence (state names like "00/00" are ids). */
export function splitEdge(e: string): [string, ">" | "-", string] | null {
  const gt = e.indexOf(">");
  if (gt > 0) return [e.slice(0, gt), ">", e.slice(gt + 1)];
  const dash = e.indexOf("-");
  if (dash > 0) return [e.slice(0, dash), "-", e.slice(dash + 1)];
  return null;
}

const words = (s: string) => String(s).split(/\s+/).filter((w) => /\w/.test(w)).length;
const sentences = (s: string) =>
  String(s).split(/[.!?](\s|$)/).filter((x) => x && x.trim().length > 2).length;

/** The mechanical gate for agent output. Every rule here exists because a
 *  generation could plausibly violate it; failures name the slide. */
export function validateDuoLesson(l: DuoLesson, bankIds?: Set<string>): string[] {
  const errs: string[] = [];

  for (const f of ["id", "title", "sub", "marks", "glyph", "appearances", "terms", "gloss", "slides"] as const)
    if (l[f] === undefined) errs.push(`envelope missing "${f}"`);
  for (const t of l.terms ?? []) if (!l.gloss?.[t]) errs.push(`terms entry "${t}" not in gloss`);

  let badgeSum = 0;
  let whyCount = 0;
  const speedIntroAt: number[] = [];
  const seenQids = new Set<string>();

  (l.slides ?? []).forEach((raw, i) => {
    const s = raw as Slide & Record<string, unknown>;
    const n = i + 1;
    if (s.t === ("intro" as never)) { errs.push(`slide ${n}: intro is auto — never author`); return; }
    if (!TEACH_TYPES.has(s.t) && !PYQ_TYPES.has(s.t)) { errs.push(`slide ${n}: unknown type "${s.t}"`); return; }

    if (PYQ_TYPES.has(s.t)) {
      const p = s as unknown as Pyq;
      if (!p.badges?.length) errs.push(`slide ${n} (${s.t}): missing badges`);
      if (!p.qids?.length) errs.push(`slide ${n} (${s.t}): missing qids`);
      if (p.badges?.length !== p.qids?.length)
        errs.push(`slide ${n}: badges(${p.badges?.length}) != qids(${p.qids?.length})`);
      badgeSum += p.badges?.length ?? 0;
      for (const q of p.qids ?? []) {
        if (bankIds && !bankIds.has(q)) errs.push(`slide ${n}: qid not in bank: ${q}`);
        if (seenQids.has(q)) errs.push(`slide ${n}: qid used twice: ${q}`);
        seenQids.add(q);
      }
      if (p.scenario && !l.scenarios?.[p.scenario])
        errs.push(`slide ${n}: scenario "${p.scenario}" not in scenarios map`);
    } else if (s.badges || s.qids) {
      errs.push(`slide ${n} (${s.t}): teaching widget must not carry badges/qids`);
    }

    const hint = s.hint as string | undefined;
    if (hint && words(hint) > 25) errs.push(`slide ${n}: hint ${words(hint)} words (max 25)`);
    const expl = s.expl as string | undefined;
    if (expl && sentences(expl) > 4) errs.push(`slide ${n}: expl ~${sentences(expl)} sentences (max 4)`);
    if (!expl && !["worked", "speedintro", "story"].includes(s.t))
      errs.push(`slide ${n} (${s.t}): missing expl`);

    switch (s.t) {
      case "story":
        if (words(s.text) > 140)
          errs.push(`slide ${n}: story is ${words(s.text)} words (max 140 — narration, not a wall)`);
        break;
      case "taps":
        if (s.items.length < 4 || s.items.length > 6) errs.push(`slide ${n}: taps items ${s.items.length} (4–6)`);
        break;
      case "contrast":
        if (Number(s.a.ok) + Number(s.b.ok) !== 1) errs.push(`slide ${n}: contrast needs exactly one ok`);
        break;
      case "classify":
        if (s.items.length < 4 || s.items.length > 8) errs.push(`slide ${n}: classify items ${s.items.length} (4–8)`);
        if (s.buckets.length < 2 || s.buckets.length > 3) errs.push(`slide ${n}: classify buckets (2–3)`);
        for (const it of s.items) if (it.k < 0 || it.k >= s.buckets.length) errs.push(`slide ${n}: item bucket index out of range`);
        break;
      case "chunks":
        if (s.chunks.length < 2 || s.chunks.length > 6) errs.push(`slide ${n}: chunks ${s.chunks.length} (2–6)`);
        break;
      case "build":
        if (s.slots !== s.ans.length) errs.push(`slide ${n}: build slots != ans.length`);
        if (s.bank.length > 6) errs.push(`slide ${n}: build bank ${s.bank.length} (max 6)`);
        for (const a of s.ans) if (!s.bank.includes(a)) errs.push(`slide ${n}: build ans "${a}" not in bank`);
        break;
      case "order":
        if (s.items.length < 3 || s.items.length > 6) errs.push(`slide ${n}: order items (3–6)`);
        break;
      case "worked":
        if (s.steps.length < 2 || s.steps.length > 4) errs.push(`slide ${n}: worked steps (2–4)`);
        for (const st of s.steps) if (st.opts.length !== 2) errs.push(`slide ${n}: worked step needs exactly 2 opts`);
        break;
      case "tablefill": {
        const inputs = s.rows.flat().filter((c) => typeof c === "object").length;
        if (inputs < 1 || inputs > 3) errs.push(`slide ${n}: tablefill input cells ${inputs} (1–3)`);
        break;
      }
      case "annotate":
        if (s.regions.length < 2 || s.regions.length > 5) errs.push(`slide ${n}: annotate regions (2–5)`);
        if (s.regions.filter((r) => r.ok).length !== 1) errs.push(`slide ${n}: annotate needs exactly one ok`);
        break;
      case "guess":
        // an opener: slide 1, or slide 2 right after an opening story beat
        if (i > 1 || (i === 1 && l.slides[0].t !== "story"))
          errs.push(`slide ${n}: guess must open the lesson (slide 1, or 2 after a story)`);
        if (s.opts.length !== 2) errs.push(`slide ${n}: guess needs exactly 2 opts`);
        break;
      case "compare":
        if (!["<", "=", ">"].includes(s.ans)) errs.push(`slide ${n}: compare ans must be < = or >`);
        break;
      case "speedintro":
        speedIntroAt.push(i);
        break;
      case "mcq":
        if (s.opts.length < 2 || s.opts.length > 5) errs.push(`slide ${n}: mcq opts (2–5)`);
        if (s.ans < 0 || s.ans >= s.opts.length) errs.push(`slide ${n}: mcq ans out of range`);
        if (s.why) whyCount++;
        break;
      case "msq":
        // real papers run MSQs up to 10 options (2026-Jan AN q17); trimming
        // them changed the exam question, so the cap follows the papers
        if (s.opts.length < 3 || s.opts.length > 10) errs.push(`slide ${n}: msq opts (3–10)`);
        for (const a of s.ans) if (a < 0 || a >= s.opts.length) errs.push(`slide ${n}: msq ans index out of range`);
        break;
      case "numeric":
        if (typeof s.ans !== "number") errs.push(`slide ${n}: numeric ans must be a number`);
        if (s.range && (!Array.isArray(s.range) || s.range.length !== 2)) errs.push(`slide ${n}: range must be [min,max]`);
        break;
      case "match":
        if (s.left.length !== s.right.length) errs.push(`slide ${n}: match left/right length mismatch`);
        if (s.left.length < 3 || s.left.length > 5) errs.push(`slide ${n}: match pairs (3–5)`);
        break;
    }

    if ((s.speed as boolean) && !speedIntroAt.length)
      errs.push(`slide ${n}: speed:true before any speedintro`);
    if (Array.isArray(s.hints) && s.hints.length > 2) errs.push(`slide ${n}: hints > 2 rungs`);
    if (typeof s.img === "string" && !s.img.startsWith("/duo-assets/"))
      errs.push(`slide ${n}: img must be a /duo-assets/ path`);

    const g = s.graph as DuoGraph | undefined;
    if (g) {
      if (!Array.isArray(g.nodes) || g.nodes.length < 2 || g.nodes.length > 14)
        errs.push(`slide ${n}: graph needs 2–14 nodes`);
      const ids = new Set((g.nodes ?? []).map((x) => x.id));
      if (ids.size !== (g.nodes ?? []).length) errs.push(`slide ${n}: graph node ids must be unique`);
      for (const e of g.edges ?? []) {
        const pair = splitEdge(e);
        if (!pair || !ids.has(pair[0]) || !ids.has(pair[2]))
          errs.push(`slide ${n}: graph edge "${e}" is malformed or references a missing node`);
      }
      for (const k of ["start", "goal"] as const)
        if (g[k] && !ids.has(g[k]!)) errs.push(`slide ${n}: graph ${k} "${g[k]}" is not a node`);
    }

    // scan string VALUES only — nested arrays (tablefill rows) stringify to
    // "[[", which would false-match the [[term]] regex on raw JSON
    const strings: string[] = [];
    (function walk(v: unknown) {
      if (typeof v === "string") strings.push(v);
      else if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === "object") Object.values(v).forEach(walk);
    })(s);
    for (const str of strings)
      for (const m of str.matchAll(/\[\[([^\]]+)\]\]/g))
        if (!l.gloss?.[m[1]]) errs.push(`slide ${n}: [[${m[1]}]] not in gloss`);
  });

  if (badgeSum !== l.appearances) errs.push(`Σ badges ${badgeSum} != appearances ${l.appearances}`);
  const storyCount = l.slides.filter((s) => s.t === "story").length;
  if (storyCount > 4) errs.push(`${storyCount} story slides (max 4 — narration, not a lecture)`);
  if (speedIntroAt.length > 1) errs.push(`speedintro appears ${speedIntroAt.length}×`);
  if (whyCount > 1) errs.push(`why used ${whyCount}× (max 1)`);

  return errs;
}
