/** Coverage + referential integrity for step lessons.
 *
 *  Fast pre-check (~200ms) for the two things a type-checker cannot catch:
 *    1. a lesson referencing a question id that does not exist
 *    2. a real past question that no lesson teaches
 *
 *  The step LIMITS (word budgets, pacing) are enforced by validateLesson() at
 *  build time — deliberately not duplicated here, so the rules have one home.
 *
 *  Usage: node scripts/check-coverage.mjs [Quiz-1]
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.join(import.meta.dirname, "..", "src", "content", "managerial-economics");
const DIRS = { "Quiz-1": "quiz-1", "Quiz-2": "quiz-2", "End-Term": "end-term" };

const bank = JSON.parse(fs.readFileSync(path.join(ROOT, "questions.json"), "utf8"));
const byId = new Map(bank.map((q) => [q.id, q]));

// A blank option means the paper's option text was lost in extraction, which
// shifts every later option up a slot. The generator maps the keyed LETTER onto
// option text, so a shifted list silently flags the WRONG statement as correct
// — it marked MP_K as the answer to "what is MP_L". Never ship that again.
{
  const blank = (o) => !String(o.text).trim();
  const suspect = bank.filter((q) => q.options?.length && q.options.some(blank));

  // (a) the real bug: a lost option text shifts the list, so the keyed LETTER
  //     lands on the wrong statement. This is how MP_K came to be flagged as
  //     the answer to "what is MP_L". Must be resolved by hand.
  const displaced = suspect.filter((q) => q.options.some((o) => o.correct && !blank(o)));
  // (b) options that are pictures in the paper: nothing is mis-keyed, but the
  //     student still sees blank buttons, so they need transcribing.
  const imageOptions = suspect.filter((q) => !q.options.some((o) => o.correct && !blank(o)));

  if (displaced.length) {
    console.log(`\nOPTION DISPLACEMENT — ${displaced.length}, key may sit on the wrong statement:`);
    for (const q of displaced) console.log(`  ${q.id}`);
    process.exitCode = 1;
  }
  if (imageOptions.length) {
    console.log(`\nimage-only options — ${imageOptions.length} render as blank buttons:`);
    for (const q of imageOptions) console.log(`  ${q.id}  [${q.exam}]`);
  }
}

// Every id must be unique. Two End-Term sittings in one term (forenoon and
// afternoon) collided on "<exam>-<term>-qN", which silently shadowed 65
// questions behind the Map in allQuestions().
{
  const seen = new Map();
  for (const q of bank) seen.set(q.id, (seen.get(q.id) ?? 0) + 1);
  const dup = [...seen].filter(([, n]) => n > 1);
  if (dup.length) {
    console.log(`\nDUPLICATE QUESTION IDS — ${dup.length}:`);
    for (const [id, n] of dup.slice(0, 12)) console.log(`  ${id} x${n}`);
    process.exitCode = 1;
  }
}

const exams = process.argv[2] ? [process.argv[2]] : Object.keys(DIRS);
let failed = false;

for (const exam of exams) {
  const dir = path.join(ROOT, "lessons", DIRS[exam]);
  if (!fs.existsSync(dir)) continue;

  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json"));
  const taught = new Map(); // qid -> [lesson ids]
  const problems = [];

  for (const f of files) {
    let lesson;
    try {
      lesson = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    } catch (e) {
      problems.push(`${f}: not valid JSON — ${e.message}`);
      continue;
    }
    for (const s of lesson.steps ?? []) {
      if (s.kind !== "question") continue;
      if (!byId.has(s.qid)) problems.push(`${f}: unknown question id "${s.qid}"`);
      else taught.set(s.qid, [...(taught.get(s.qid) ?? []), lesson.id]);
    }
  }

  const all = bank.filter((q) => q.exam === exam);
  const missing = all.filter((q) => !taught.has(q.id));
  const dupes = [...taught].filter(([, ls]) => ls.length > 1);

  const pct = all.length ? ((all.length - missing.length) / all.length) * 100 : 0;
  console.log(
    `\n${exam}: ${files.length} lessons · ${all.length - missing.length}/${all.length} questions covered (${pct.toFixed(0)}%)`,
  );

  for (const p of problems) {
    console.log(`  BROKEN  ${p}`);
    failed = true;
  }
  for (const [qid, ls] of dupes) console.log(`  dup     ${qid} in ${ls.join(", ")}`);

  if (missing.length) {
    console.log(`  ${missing.length} not yet taught:`);
    for (const q of missing) {
      const stem = (q.stem || "(image-only)").replace(/\s+/g, " ").slice(0, 88);
      console.log(`    ${q.id}  [${q.marks}mk] ${stem}`);
    }
  }
}

if (failed) {
  console.log("\nBroken references found. These fail the build.");
  process.exit(1);
}
