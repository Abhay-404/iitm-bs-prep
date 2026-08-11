/** A lesson is a SEQUENCE OF SCREENS, not an article.
 *
 *  The first build put ~750 words of prose in front of the student before their
 *  first question. That is a 3-4 minute read on a phone. This model makes that
 *  structurally impossible: a teach step has a hard word budget, and the schema
 *  check fails the build if a lesson does not reach a question within its first
 *  two steps.
 */

export type Step =
  /** a single idea, one screen */
  | { kind: "teach"; text: string; visual?: string; big?: string }
  /** a fast confirmation of the idea just taught — NOT a past question.
   *  Two or three options, answerable in seconds, instant feedback. */
  | { kind: "check"; prompt: string; options: string[]; answer: number; why?: string }
  | { kind: "recipe"; title?: string; lines: string[]; visual?: string }
  | { kind: "reveal"; front: string; back: string; visual?: string }
  | { kind: "trap"; text: string }
  /** An equation with EVERY symbol spelled out. A formula whose letters are
   *  never explained teaches nothing — the student cannot tell F from a from Q.
   *  `where` must account for every symbol in `tex`; the build enforces it. */
  | {
      kind: "formula";
      tex: string;
      lead?: string;
      where: { sym: string; say: string; means: string }[];
    }
  /** a real past question, from the verified bank */
  | { kind: "question"; qid: string }
  | { kind: "compare"; title?: string; left: string; right: string; verdict: string };

export interface StepLesson {
  id: string;
  title: string;
  exam: "Quiz-1" | "Quiz-2" | "End-Term";
  week: number;
  order: number;
  marksPerSitting?: number;
  recurs?: string;
  concept?: string;
  prereqs?: string[];
  glossary?: { term: string; gloss: string }[];
  steps: Step[];
}

export const LIMITS = {
  /** words in a single teach screen */
  teachWords: 45,
  /** words in one recipe line */
  recipeLine: 18,
  /** the first quick check must arrive by this step */
  firstCheckBy: 3,
  /** never more than this many teaching screens without a check between them */
  maxTeachRun: 2,
  /** a trap is still a screen, not a paragraph */
  trapWords: 45,
  /** the one-line reason under a check */
  whyWords: 35,
  /** one side of a compare, and its verdict */
  compareSide: 30,
  /** plain-English meaning of one symbol */
  symbolMeans: 16,
} as const;

const words = (s: string) => s.split(/\s+/).filter((w) => /\w/.test(w)).length;
const TEACHY = new Set(["teach", "recipe", "reveal", "compare", "trap", "formula"]);

/** Symbols a Managerial Economics student cannot be assumed to know. If one of
 *  these appears anywhere in a lesson it must be explained first — by a formula
 *  step's `where`, or by the lesson glossary. */
const MUST_EXPLAIN =
  /\b(TC|FC|VC|AFC|AVC|ATC|MC|MR|MP|MPL|MPK|MRTS|MRS|TR|TP|AP|APL|Q|q|L|K|F|w|r|I|P_x|P_y|U)\b/g;

/** Two prices in one sentence silently become a maths span:
 *  "costs \$100,000 in wages and \$80,000 in supplies" makes KaTeX swallow
 *  "100,000 in wages and". The tell is PROSE inside the span — real maths does
 *  not contain two consecutive English words. Write prices as `\$`. */
function currencyAsMath(text: string): string[] {
  return (text.match(/\$[^$]+\$/g) ?? []).filter((s) => {
    const body = s.slice(1, -1).replace(/\\[a-zA-Z]+/g, " "); // drop \frac, \min, \text…
    return /\b[a-z]{2,}\s+[a-z]{2,}\b/i.test(body);
  });
}

/** Pull the symbol-ish tokens out of the $...$ spans in a string. */
function mathSymbols(text: string): string[] {
  const out: string[] = [];
  for (const span of text.match(/\$[^$]+\$/g) ?? []) {
    const body = span
      .slice(1, -1)
      .replace(/\\[a-zA-Z]+/g, " ") // \frac, \min, \cdot …
      .replace(/[{}^_()[\],.=+\-*/<>|\\]/g, " ");
    for (const t of body.match(MUST_EXPLAIN) ?? []) out.push(t);
  }
  return out;
}

/** The shape a lesson must have:
 *    concept → quick check → concept → quick check → …  then the real PYQs last.
 *  Enforced, not merely recommended, because the first build drifted straight
 *  back into an article with questions bolted on the end. */
export function validateLesson(l: StepLesson): string[] {
  const errs: string[] = [];
  const kinds = l.steps.map((s) => s.kind);

  const firstCheck = kinds.indexOf("check");
  if (firstCheck === -1) errs.push("has no quick check at all");
  else if (firstCheck >= LIMITS.firstCheckBy)
    errs.push(`first check is step ${firstCheck + 1}; it must arrive by step ${LIMITS.firstCheckBy}`);

  if (!kinds.includes("question")) errs.push("has no real past question");

  // teaching screens must not pile up
  let run = 0;
  kinds.forEach((k, i) => {
    if (TEACHY.has(k)) {
      run++;
      if (run > LIMITS.maxTeachRun)
        errs.push(
          `steps ${i + 2 - run}-${i + 1} are ${run} teaching screens in a row (max ${LIMITS.maxTeachRun}) — put a check between them`,
        );
    } else run = 0;
  });

  // the real past questions belong at the end, after the concept is built
  const lastTeach = kinds.reduce((acc, k, i) => (TEACHY.has(k) || k === "check" ? i : acc), -1);
  const firstQ = kinds.indexOf("question");
  if (firstQ !== -1 && firstQ < lastTeach)
    errs.push(
      `past question at step ${firstQ + 1} comes before teaching ends at step ${lastTeach + 1}; PYQs go last`,
    );

  l.steps.forEach((s, i) => {
    if (s.kind === "teach" && words(s.text) > LIMITS.teachWords)
      errs.push(`step ${i + 1} teach text is ${words(s.text)} words (max ${LIMITS.teachWords})`);
    if (s.kind === "recipe")
      s.lines.forEach((line, j) => {
        if (words(line) > LIMITS.recipeLine)
          errs.push(
            `step ${i + 1} recipe line ${j + 1} is ${words(line)} words (max ${LIMITS.recipeLine})`,
          );
      });
    if (s.kind === "reveal" && words(s.back) > LIMITS.teachWords)
      errs.push(`step ${i + 1} reveal back is ${words(s.back)} words (max ${LIMITS.teachWords})`);
    if (s.kind === "check") {
      if (s.options.length < 2 || s.options.length > 3)
        errs.push(`step ${i + 1} check should offer 2-3 options, has ${s.options.length}`);
      if (words(s.prompt) > 20)
        errs.push(`step ${i + 1} check prompt is ${words(s.prompt)} words (max 20) — keep it instant`);
      if (s.answer < 0 || s.answer >= s.options.length)
        errs.push(`step ${i + 1} check answer index is out of range`);
      if (s.why && words(s.why) > LIMITS.whyWords)
        errs.push(`step ${i + 1} check why is ${words(s.why)} words (max ${LIMITS.whyWords})`);
    }
    // These used to be unbounded, which let the wall of text back in through
    // the side door: traps were running to 70 words.
    if (s.kind === "trap" && words(s.text) > LIMITS.trapWords)
      errs.push(`step ${i + 1} trap is ${words(s.text)} words (max ${LIMITS.trapWords})`);
    if (s.kind === "compare") {
      for (const [name, t] of [
        ["left", s.left],
        ["right", s.right],
        ["verdict", s.verdict],
      ] as const)
        if (words(t) > LIMITS.compareSide)
          errs.push(
            `step ${i + 1} compare ${name} is ${words(t)} words (max ${LIMITS.compareSide})`,
          );
    }
    if (s.kind === "formula") {
      if (!s.where?.length) errs.push(`step ${i + 1} formula explains none of its symbols`);
      // A bare change/partial sign is a symbol like any other, and the student
      // meets it cold. `mathSymbols` strips `\Delta`, so it slipped past.
      if (/[Δ∂δ]|\\Delta|\\partial/.test(s.tex) && !/change|difference|slope|rate|per extra|per unit|per one more/i.test(`${s.lead ?? ""} ${s.where.map((w) => w.means).join(" ")}`))
        errs.push(
          `step ${i + 1} formula uses a change symbol (Δ or ∂) without saying anywhere that it means "change in"`,
        );
      const declared = new Set(s.where.map((w) => w.sym));
      const used = new Set(mathSymbols(`$${s.tex}$`));
      for (const u of used)
        if (!declared.has(u))
          errs.push(`step ${i + 1} formula uses "${u}" but never says what it means`);
      for (const w of s.where) {
        if (words(w.means) > LIMITS.symbolMeans)
          errs.push(
            `step ${i + 1} symbol "${w.sym}" explanation is ${words(w.means)} words (max ${LIMITS.symbolMeans})`,
          );
      }
    }
  });

  // A symbol must be explained before it is used. This is the rule that stops a
  // lesson opening with "write it as TC = F + aQ + bQ^2" and leaving the student
  // to guess what F, a and Q are.
  const explained = new Set((l.glossary ?? []).map((g) => g.term));
  l.steps.forEach((s, i) => {
    if (s.kind === "formula") {
      // its own `where` covers it, checked above
      for (const w of s.where) explained.add(w.sym);
      return;
    }
    const text = [
      s.kind === "teach" && s.text,
      s.kind === "check" && `${s.prompt} ${s.options.join(" ")} ${s.why ?? ""}`,
      s.kind === "recipe" && s.lines.join(" "),
      s.kind === "reveal" && `${s.front} ${s.back}`,
      s.kind === "compare" && `${s.left} ${s.right} ${s.verdict}`,
      s.kind === "trap" && s.text,
    ]
      .filter(Boolean)
      .join(" ") as string;
    if (!text) return;
    for (const sym of new Set(mathSymbols(text)))
      if (!explained.has(sym))
        errs.push(
          `step ${i + 1} uses symbol "${sym}" before any formula step explains it — add it to a formula's "where", or to the glossary`,
        );
    for (const bad of currencyAsMath(text))
      errs.push(
        `step ${i + 1} has ${JSON.stringify(bad.slice(0, 40))} — that is two prices being read as maths. Write currency as \\$`,
      );
  });

  return errs;
}
