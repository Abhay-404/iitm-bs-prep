import "server-only";
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import type { ExamCategory, Lesson, LessonMeta, Question } from "./types";
import { validateLesson, type Step, type StepLesson } from "./steps";
import { duoQids, validateDuoLesson, type DuoLesson } from "./duo";

/** Every subject the app serves. A subject exists once it has a
 *  src/content/<slug>/questions.json; lessons (step or duo) are optional and
 *  the path shows a "being written" card until they arrive. */
export const SUBJECTS = [
  { slug: "managerial-economics", title: "Managerial Economics", glyph: "ƒ" },
  // AI: Search Methods is parked for now — its content stays under
  // src/content/ai-search/; restore this line to bring the subject back.
  // { slug: "ai-search", title: "AI: Search Methods", glyph: "♟" },
  { slug: "deep-learning", title: "Deep Learning", glyph: "🧠" },
  { slug: "software-engineering", title: "Software Engineering", glyph: "🛠️" },
  { slug: "software-testing", title: "Software Testing", glyph: "🧪" },
  { slug: "corporate-finance", title: "Corporate Finance", glyph: "💰" },
] as const;
export type SubjectSlug = (typeof SUBJECTS)[number]["slug"];
export const DEFAULT_SUBJECT: SubjectSlug = "managerial-economics";

const subjectDir = (s: SubjectSlug) => path.join(process.cwd(), "src", "content", s);

/* ---------------- questions ---------------- */

// One merged map across subjects: ids are slug-prefixed and globally unique,
// so qid lookups (duo validation, solutions, Diya grounding) stay one-step.
let questionCache: Map<string, Question> | null = null;

export function allQuestions(): Map<string, Question> {
  if (questionCache) return questionCache;
  questionCache = new Map();
  for (const { slug } of SUBJECTS) {
    const file = path.join(subjectDir(slug), "questions.json");
    if (!fs.existsSync(file)) continue;
    const list = JSON.parse(fs.readFileSync(file, "utf8")) as Question[];
    for (const q of list) questionCache.set(q.id, { ...q, subject: slug });
  }
  return questionCache;
}

export function questionsFor(subject: SubjectSlug): Question[] {
  return [...allQuestions().values()].filter((q) => q.subject === subject);
}

const EXAM_DIRS: Record<ExamCategory, string> = {
  "Quiz-1": "quiz-1",
  "Quiz-2": "quiz-2",
  "End-Term": "end-term",
};

/* ---------------- step lessons (the older hand-built format) ---------------- */

export function stepLessonsFor(exam: ExamCategory, subject: SubjectSlug = DEFAULT_SUBJECT): StepLesson[] {
  const dir = path.join(subjectDir(subject), "lessons", EXAM_DIRS[exam]);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as StepLesson)
    .map((l) => {
      const errs = validateLesson(l);
      // Every referenced question must exist in the verified bank. A wrong id
      // silently produced a lesson the student could not get past, so this is
      // a build failure rather than a runtime surprise.
      const bank = allQuestions();
      for (const s of l.steps) {
        if (s.kind === "question" && !bank.has(s.qid))
          errs.push(`references unknown question id "${s.qid}"`);
      }

      // A `check` must not be one of this lesson's own past questions reworded.
      // Two checks were verbatim copies of questions sitting a few screens
      // later, so the student "answered" them from short-term memory and the
      // real questions measured nothing.
      const norm = (s: string) =>
        s
          .toLowerCase()
          .replace(/\$[^$]*\$/g, " ")
          .replace(/[^a-z0-9 ]/g, " ")
          .replace(/\s+/g, " ")
          .trim();
      const stems = l.steps
        .filter((s): s is Extract<Step, { kind: "question" }> => s.kind === "question")
        .map((s) => norm(bank.get(s.qid)?.stem ?? ""))
        .filter((t) => t.length > 25);
      l.steps.forEach((s, i) => {
        if (s.kind !== "check") return;
        const p = norm(s.prompt);
        if (p.length < 25) return;
        for (const stem of stems) {
          const words = new Set(p.split(" ").filter((w) => w.length > 3));
          if (!words.size) continue;
          const shared = [...words].filter((w) => stem.includes(w)).length;
          if (shared / words.size > 0.85)
            errs.push(
              `step ${i + 1} check is a near-copy of a past question in this same lesson — it spoils that question; ask something adjacent instead`,
            );
        }
      });
      if (errs.length) {
        throw new Error(`Lesson "${l.id}" is invalid:\n  - ${errs.join("\n  - ")}`);
      }
      return l;
    })
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

/* ---------------- duo lessons (agent-generated, WIDGET_SCHEMA.md) ---------------- */

let duoCache: DuoLesson[] | null = null;
export function allDuoLessons(): DuoLesson[] {
  if (duoCache) return duoCache;
  const bankIds = new Set(allQuestions().keys());
  duoCache = [];
  for (const { slug } of SUBJECTS) {
    const dir = path.join(subjectDir(slug), "duo");
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json"))) {
      const l = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as DuoLesson;
      const errs = validateDuoLesson(l, bankIds);
      if (errs.length) throw new Error(`Duo lesson "${l.id}" is invalid:\n  - ${errs.join("\n  - ")}`);
      duoCache.push(l);
    }
  }
  return duoCache;
}

export function duoLessonById(id: string): DuoLesson | undefined {
  return allDuoLessons().find((l) => l.id === id);
}

/* ---------------- boss levels: cheat sheet + boss run ---------------- */

/** The night-before revision sheet shown on a track's boss landing page. */
export interface BossSheet {
  title: string;
  sub?: string;
  sections: {
    h: string;
    items: { k: "formula" | "recipe" | "trap" | "convention" | "anchor"; txt: string }[];
  }[];
}

/** The boss run is a duo lesson living outside duo/ so it never joins the
 *  path or supersedes anything — its qids deliberately repeat the lessons'. */
export function bossRunFor(exam: ExamCategory, subject: SubjectSlug = DEFAULT_SUBJECT): DuoLesson | undefined {
  const f = path.join(subjectDir(subject), "boss", `${EXAM_DIRS[exam]}-run.json`);
  if (!fs.existsSync(f)) return undefined;
  const l = JSON.parse(fs.readFileSync(f, "utf8")) as DuoLesson;
  const errs = validateDuoLesson(l, new Set(allQuestions().keys()));
  if (errs.length) throw new Error(`Boss run "${l.id}" is invalid:\n  - ${errs.join("\n  - ")}`);
  return l;
}

export function bossSheetFor(exam: ExamCategory, subject: SubjectSlug = DEFAULT_SUBJECT): BossSheet | undefined {
  const f = path.join(subjectDir(subject), "boss", `${EXAM_DIRS[exam]}-sheet.json`);
  if (!fs.existsSync(f)) return undefined;
  return JSON.parse(fs.readFileSync(f, "utf8")) as BossSheet;
}

export function hasBoss(exam: ExamCategory, subject: SubjectSlug = DEFAULT_SUBJECT): boolean {
  return (
    fs.existsSync(path.join(subjectDir(subject), "boss", `${EXAM_DIRS[exam]}-sheet.json`)) &&
    fs.existsSync(path.join(subjectDir(subject), "boss", `${EXAM_DIRS[exam]}-run.json`))
  );
}

/** Which subject/exam a duo lesson belongs to, read off its own questions. */
function duoHome(duo: DuoLesson): { subject?: string; exam?: ExamCategory } {
  const q = allQuestions().get(duoQids(duo)[0] ?? "");
  return { subject: q?.subject, exam: q?.exam as ExamCategory | undefined };
}

/* ---------------- the path ---------------- */

export function lessonsFor(exam: ExamCategory, subject: SubjectSlug = DEFAULT_SUBJECT): Lesson[] {
  const qs = allQuestions();
  const dir = path.join(subjectDir(subject), "lessons", EXAM_DIRS[exam]);

  const stepIds = new Set(stepLessonsFor(exam, subject).map((l) => l.id));
  const legacy = !fs.existsSync(dir)
    ? []
    : fs
        .readdirSync(dir)
        .filter((f) => f.endsWith(".mdx"))
        .map((file) => {
          const parsed = matter(fs.readFileSync(path.join(dir, file), "utf8"));
          const meta = parsed.data as LessonMeta;
          const ids: string[] = Array.isArray(meta.questionIds) ? meta.questionIds : [];
          const questions = ids.map((id) => qs.get(id)).filter((q): q is Question => Boolean(q));
          return { ...meta, body: parsed.content, questions } satisfies Lesson;
        })
        .filter((l) => !stepIds.has(l.id));

  const stepAsLesson: Lesson[] = stepLessonsFor(exam, subject).map((l) => {
    const ids = l.steps.filter((s) => s.kind === "question").map((s) => (s as { qid: string }).qid);
    return {
      id: l.id,
      title: l.title,
      exam: l.exam,
      week: l.week,
      order: l.order,
      marksPerSitting: l.marksPerSitting,
      recurs: l.recurs,
      concept: l.concept,
      prereqs: l.prereqs,
      questionIds: ids,
      glossary: l.glossary,
      body: "",
      questions: ids.map((id) => qs.get(id)).filter((q): q is Question => Boolean(q)),
    };
  });

  const merged = [...stepAsLesson, ...legacy];

  // Duo lessons for this subject+exam: supersede the older lesson teaching the
  // same questions (matched by qid overlap), or — when the subject has no
  // older lessons at all — stand as their own nodes on the path.
  const duos = allDuoLessons().filter((d) => {
    const home = duoHome(d);
    return home.subject === subject && home.exam === exam;
  });
  let appendOrder = merged.reduce((m, l) => Math.max(m, l.order ?? 0), 0);
  for (const duo of duos) {
    const dq = new Set(duoQids(duo));
    let best = -1;
    let bestOverlap = 0;
    merged.forEach((l, i) => {
      const overlap = l.questionIds.filter((q) => dq.has(q)).length;
      if (overlap > bestOverlap) { bestOverlap = overlap; best = i; }
    });
    const questions = [...dq].map((q) => qs.get(q)).filter((q): q is Question => Boolean(q));
    if (best !== -1 && bestOverlap >= dq.size / 2) {
      merged[best] = {
        ...merged[best],
        id: duo.id,
        title: duo.title,
        questionIds: [...dq],
        questions,
        body: "",
      };
    } else {
      appendOrder += 1;
      merged.push({
        id: duo.id,
        title: duo.title,
        exam,
        week: 0,
        order: appendOrder,
        marksPerSitting: undefined,
        recurs: undefined,
        concept: undefined,
        prereqs: [],
        questionIds: [...dq],
        glossary: [],
        body: "",
        questions,
      });
    }
  }

  return merged.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export function allLessons(): Lesson[] {
  return SUBJECTS.flatMap(({ slug }) =>
    (["Quiz-1", "Quiz-2", "End-Term"] as ExamCategory[]).flatMap((e) => lessonsFor(e, slug)),
  );
}

export function allStepLessons(): StepLesson[] {
  return SUBJECTS.flatMap(({ slug }) =>
    (["Quiz-1", "Quiz-2", "End-Term"] as ExamCategory[]).flatMap((e) => stepLessonsFor(e, slug)),
  );
}

export function lessonById(id: string): Lesson | undefined {
  return allLessons().find((l) => l.id === id);
}

export function stepLessonById(id: string): StepLesson | undefined {
  return allStepLessons().find((l) => l.id === id);
}

export function trackStats(exam: ExamCategory, subject: SubjectSlug = DEFAULT_SUBJECT) {
  const qs = questionsFor(subject).filter((q) => q.exam === exam);
  const lessons = lessonsFor(exam, subject);
  const covered = new Set(lessons.flatMap((l) => l.questionIds));
  return {
    exam,
    lessonCount: lessons.length,
    questionCount: qs.length,
    coveredCount: [...covered].filter((id) => allQuestions().has(id)).length,
    marks: qs.reduce((a, q) => a + (q.marks || 0), 0),
  };
}
