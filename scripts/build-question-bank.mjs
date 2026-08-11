/**
 * Generate the question bank from the verified pipeline output.
 *
 * Questions are NEVER hand-authored. The answer published in the app must be the
 * key embedded in the original paper, exactly as in solutions/ — the invariant
 * this repo has held throughout. This script joins:
 *
 *   _keys/<subject>/<slug>.parsed.json   stem, options, colour-coded key, figures
 *   <subject>/<slug>.solved.json         the worked explanation
 *
 * and emits one JSON file the app imports. Options carry a `correct` flag and
 * are deliberately stored WITHOUT letters: three question pairs in this corpus
 * share a stem but swap their option order, so a stored letter would be wrong
 * for the twin. The renderer shuffles on every view.
 */
import fs from 'node:fs';
import path from 'node:path';

const WORK = process.env.PYQ_WORK;
const SUBJECT = process.argv[2] ?? 'Managerial-Economics';
const OUT = process.argv[3] ?? path.join('src', 'content', 'managerial-economics', 'questions.json');

if (!WORK) {
  console.error('PYQ_WORK must point at the pipeline scratch dir');
  process.exit(1);
}

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, ''));

const root = path.join(WORK, SUBJECT);
const keys = path.join(WORK, '_keys', SUBJECT);
const index = readJson(path.join(root, 'index.json'));

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Infer the question's interaction type from its shape. */
function inferType(q) {
  if (q.type === 'SA') return 'numeric';
  if (q.type === 'MSQ') return 'msq';
  const texts = (q.options ?? []).map((o) => (o.text ?? '').trim().toLowerCase());
  if (texts.length === 2 && texts.every((t) => t === 'true' || t === 'false')) return 'truefalse';
  return 'mcq';
}

const out = [];
let skippedNoKey = 0;
let skippedTruncated = 0;

for (const item of index) {
  const parsed = readJson(item.parsed);
  const solvedPath = path.join(root, `${item.slug}.solved.json`);
  const solved = fs.existsSync(solvedPath)
    ? new Map(readJson(solvedPath).map((s) => [String(s.number), s]))
    : new Map();

  for (const q of parsed) {
    if (q.admin) continue;
    if (q.truncated) { skippedTruncated++; continue; }

    const sol = solved.get(String(q.number)) ?? {};
    const type = inferType(q);

    // Options as statements with a correctness flag — never a letter.
    const options = (q.options ?? []).map((o) => ({
      text: (o.text ?? '').trim(),
      correct: Boolean(o.correct),
      hasImage: (o.figures ?? []).length > 0,
    }));

    // The published answer: the paper's own key.
    let answer;
    if (type === 'numeric') {
      answer = (q.key ?? []).join(' | ');
    } else {
      answer = options.filter((o) => o.correct).map((o) => o.text).join(' | ');
    }

    if (!q.has_key) skippedNoKey++;

    out.push({
      id: `${slug(SUBJECT)}-${slug(item.cat)}-${slug(item.term)}-q${q.number}`,
      subject: SUBJECT,
      exam: item.cat,
      term: item.term,
      qno: q.number,
      type,
      marks: Number(q.marks ?? 0),
      stem: (q.stem ?? '').trim(),
      context: (q.context ?? '').trim() || null,
      options,
      answer,
      hasKey: Boolean(q.has_key),
      figures: q.figures ?? [],
      explanation: (sol.explanation ?? '').trim() || null,
      confidence: sol.confidence ?? null,
      source: { paper: item.slug, pdf: item.pdf ?? null },
      // filled in by the clustering step
      week: null,
      concept: null,
      confusableWith: [],
    });
  }
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1), 'utf8');

const byExam = out.reduce((a, q) => ((a[q.exam] = (a[q.exam] ?? 0) + 1), a), {});
const byType = out.reduce((a, q) => ((a[q.type] = (a[q.type] ?? 0) + 1), a), {});
console.log(`wrote ${out.length} questions -> ${OUT}`);
console.log('  by exam :', byExam);
console.log('  by type :', byType);
console.log(`  with explanation : ${out.filter((q) => q.explanation).length}`);
console.log(`  unkeyed (badged unverified) : ${skippedNoKey}`);
console.log(`  truncated, excluded : ${skippedTruncated}`);
