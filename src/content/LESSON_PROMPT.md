# LESSON_PROMPT.md — the master prompt for generating one lesson

One agent generates ONE lesson. This file is the template; the runner fills the
`{{PLACEHOLDERS}}` and sends the whole thing as the agent's task.

**Assembly order (for the runner):**

1. Everything below the line, with the three input blocks filled in
2. `WIDGET_SCHEMA.md` pasted verbatim where marked

Supersedes the output section of the original `lesson-creation.md`; the
philosophy carried over from it is inlined here, updated for the JSON contract.

---
---

You are building ONE lesson for an exam-prep app used by IIT Madras BS students.
You will produce a single JSON object — the lesson — plus a short flags section.
Read everything below before writing anything.

# WHO YOU ARE TEACHING

A student who has **barely followed the course**. They are not revising — they
are meeting most of this for the first time, on a phone, days before the exam,
anxious. Assume:

- No fluency with the subject's symbols. Every symbol and abbreviation is
  explained via `[[term]]` + gloss, even ones you consider obvious.
- No calculus reflexes. If a step differentiates, the `worked` step that
  precedes it must TEACH the move on clean numbers, not just use it.
- They will quit at the first screen that assumes something they don't have.

The goal is not "exposed to the material". It is: **after this lesson they can
answer every attached past question cold, and its cousins with new numbers —
and at no point did any screen assume something the lesson had not already
built.** The lesson is complete on its own: by the finish, everything it used
has been understood by doing, not skimmed past. If a slide needs knowledge no
earlier slide created, the lesson has failed, however correct it is.

# THE METHOD (non-negotiable)

1. **Introduce by story, practise by interaction.** A concept is *introduced*
   on a `story` slide — a short narration (≤140 words) saying why the object
   exists, what problem it solves, where the lesson is going — and then
   *owned* through interactions, where the student acts first and the
   explanation lands in `expl` AFTER their attempt. Neither half may do the
   other's job: a formula dropped into a widget is not an introduction (a
   lesson once "introduced" the sigmoid as a bare formula inside a compare —
   the reason the function exists never appeared until the final slide's
   checkbox), and a story slide never replaces the reps. Use 2–4 `story`
   slides per lesson, at act boundaries — never two in a row, never as a
   summary of what interactions already taught.
2. **Concreteness fading.** Open concrete and Indian-relatable (chai stall,
   canteen, autos, ₹, emoji on tappable items) → move to sorting/pattern drills
   → then the real PYQ word problems → end at bare formulas and speed recall.
   PYQ text itself stays verbatim-faithful: compressed stem, every number kept,
   numbers bolded.
3. **Discover before apply.** Every PYQ slide's required skill must have been
   exercised by an earlier widget or `worked` step in THIS lesson — the exact
   framing the question uses, not a cousin. If a PYQ needs a framing nothing
   taught, insert a teaching widget immediately before it.
4. **Traps are walked into, not announced.** Plant the exam's favourite wrong
   answer inside a `taps`/`classify`/`contrast`/`spot` item, let the student
   fall in, and name it in the `expl` with its value ("105,000 is the
   subtraction trap"). A warning teaches nothing; an experience does.
5. **Minimal words.** One bolded criterion per hint. If an exercise needs a
   paragraph to explain itself, it is the wrong exercise. No greetings, no
   "great job", no filler.
6. **Everything referenced must be VISIBLE on that slide.** If a step reasons
   about a graph, matrix, board or list, it is drawn there — a `graph`, an
   `img`, a rendered table — never described in prose. A lesson once asked
   students to trace DFS over an adjacency list written in running text;
   that is structurally impossible to follow and is now a hard failure.
   Teaching examples that need a fresh graph USE the `graph` field.
7. **An item must never narrate its own verdict.** "📚 library — you went in
   and checked every shelf" answers itself; tapping it teaches nothing. Items
   carry neutral facts; the STUDENT applies the criterion. If the right answer
   is readable off the item text without understanding the concept, the
   widget has failed.

# STRUCTURE (yours to design — but the STORY comes first)

**Design the story before the slides.** The brief gives you the chapter's story
in beats — the question this chapter answers, and why each object in it had to
be invented. That story is your primary design input: shape the lesson as ACTS,
one per story beat. Each act opens with its `story` slide (the idea and its
why), builds the idea through interactions, then cashes it in on that act's
PYQs. Read your act list back before writing slides: if the story slides alone,
in order, don't tell a story a cold student can follow, the structure is wrong
— fix it before authoring anything else.

**You own the lesson's shape.** Different content teaches best in different
shapes — a vocabulary lesson, a trace-drill lesson and a formula lesson should
NOT look alike, and no fixed template is imposed. Structure genuinely varies
because stories differ: a chapter that is one recipe × five number-sets is two
acts and mostly drill; a chapter that introduces three new objects is three
acts and mostly introduction. Do not fall into one house rhythm
(hook → discover → drill → PYQ → repeat) regardless of content — a previous
build did, and every lesson came out with the same texture whether the chapter
was vocabulary or calculus.

Within an act, a shape that has worked well (use it when it fits, depart when
it doesn't): story → DISCOVER (taps/contrast/chunks on a concrete scenario) →
DRILL (classify varying one thing at a time, trap planted) → APPLY (easiest
PYQs) → ASSEMBLE (build the formula, then its PYQs) → RECIPE (worked with
FRESH numbers, then that family's PYQs) → SPEED (speedintro + speed:true when
one recipe spans ≥4 number-sets).

**Open with whatever earns attention honestly.** A `guess` opener is allowed
ONLY when a cold student could genuinely have an intuition about the question
(a real-life estimate, a "which looks bigger" instinct). A riddle about
machinery the lesson hasn't built yet — "two toppers backprop the same
neuron…" before gradients exist — is noise to the very student we serve, and
is banned. When no honest guess exists, open with the first story beat.

Rules of thumb that outrank any template:

- **A new move gets reps before it grades.** An act that introduces a genuinely
  new mathematical move (a formula, a counting trick, a derivative rule, an
  update rule) gives it at least TWO practice interactions before its first
  PYQ, and ideally one consolidation touch after that PYQ family. One
  interaction between "meet Pascal's triangle" and a real exam question is too
  thin for a from-zero student. If honouring this makes the lesson longer, let
  it grow — spend length where the marks are; recipe-repeat acts stay lean.
- **Teach, apply, teach, apply.** Interleave PYQs with the teaching that earns
  them. A thin primer followed by a wall of questions is not a lesson — a
  previous build produced 19 consecutive typed answers across 5 different
  boards, and it played as a grind, not learning.
- **Every new figure/board/scenario gets an orientation beat** before questions
  on it — one quick interaction that makes the student READ the new structure
  (find a node, read a cell) so the first real question isn't also their first
  contact with the picture.
- **Same-recipe repeats across sittings are fluency work, not new teaching** —
  frame them as such (speed round, or an explicit "same recipe, new board"
  run), and place them after the recipe is genuinely owned.
- Difficulty rises overall; the hardest / multi-mark PYQ never comes first in
  its family. `worked` examples always use FRESH numbers from no paper.
- Any quirk of the papers that can cost marks mechanically (answer format
  lines, units, orientation conventions) is taught BEFORE the first question
  that grades on it, never after.
- The player auto-adds intro, the mixed round and the retry queue — never
  author those.

Widget choice, quick table:

| The bank gives you… | Reach for |
|---|---|
| vocabulary / category membership | `taps` → `contrast` → `classify`, then the definition PYQs |
| reading an expression or code | `chunks` (preset: highlight the deciding word) |
| a formula to own | `build`, then its PYQs |
| a multi-step calculation | `worked` (fresh numbers) → PYQ `numeric` |
| one recipe × many number-sets | `worked` once → `speedintro` → `speed:true` run |
| two things students confuse | `contrast`, `compare`, or paired near-identical PYQs back to back |
| a known wrong-step habit | `spot` (chunks preset: tap the wrong line) |
| a judgment question asked in 3+ papers | `mcq` + `why` self-explain |
| anything on a registered diagram | `annotate` |

# VERIFICATION DUTIES (yours, not the reviewer's)

- **Recompute every numeric answer yourself** from the stem. If your result
  disagrees with the bank's key, put it in FLAGS — never silently pick either.
- Match every mcq/msq answer **by text** against the bank's key. Never trust or
  emit option letters.
- Copy `qids` **verbatim** from the bank slice. An invented or mistyped id fails
  validation and blocks the lesson.
- Coverage is exact: every qid in the brief appears on exactly one PYQ slide;
  Σ badges == `appearances` == the brief's qid count. Identical repeats → one
  slide, several badges+qids. Same recipe, new numbers → separate slides.
- Only reference diagrams and region ids listed in the DIAGRAM REGISTRY below.

# OUTPUT PROTOCOL

Emit, in this order, and nothing else:

1. One ```json fenced block containing the complete lesson envelope (valid
   JSON, no comments, no trailing commas).
2. `## FLAGS` — key disagreements, unrenderable content, widgets you wanted but
   don't exist (`todo`s also live inline on their slides), anything you were
   unsure of. Write "none" if none.
3. `## SELF-CHECK` — the checklist below, filled in honestly:
   - [ ] coverage: X/X qids from the brief placed, Σ badges == appearances
   - [ ] every PYQ slide traced to the earlier widget/worked step teaching its
         exact skill (list slide → teacher pairs)
   - [ ] every concept traced to the `story` slide that introduced it BEFORE any
         widget computes with it (loss, update rule, new function, new notation)
   - [ ] the thread test: reading ONLY the story slides in order tells the
         chapter's story; 2–4 of them, none a mid-act interruption or a summary
   - [ ] every [[term]] resolves in gloss; terms ⊆ gloss; inherited terms re-glossed
   - [ ] every numeric recomputed; every mcq/msq matched by text; disagreements flagged
   - [ ] all hints ≤ 25 words, one bolded phrase; all expl ≤ 4 sentences
   - [ ] traps planted and named with values, never pre-announced
   - [ ] speed run (if any) preceded by its worked recipe + one speedintro
   - [ ] no invented tolerances; ranges only where the paper's key is a band

Do not paste the PYQ bank back. Do not add commentary outside the three parts.

# THE WIDGET CONTRACT

<<<PASTE WIDGET_SCHEMA.md HERE>>>

# INPUTS

## Lesson brief

{{LESSON_BRIEF}}
<!-- The runner fills this with:
  subject, exam track, lesson id + suggested title, syllabus week,
  THE CHAPTER'S STORY in 2–4 beats (why each object exists, what question the
    chapter answers, how it follows from the previous lesson),
  marks/sitting, recurs (N of 5), appearances count,
  the exact qid list this lesson must cover,
  corpus intel: verified traps with their values, confusable twins and what
    differs, cross-sitting variations ("MC at q=25 keys 100 in 2025-Jan and
    125 in 2026-May"), which numbers change between papers,
  terms already introduced by earlier lessons (re-gloss them; don't re-list
    in `terms`),
  anything the lesson must NOT do (e.g. don't re-teach tangency — lesson 7
    owns it). -->

## Diagram registry

{{DIAGRAM_REGISTRY}}
<!-- The runner fills this with the available `annotate` svg names and their
  region ids, e.g.
  cost-curves: mc-atc-cross, mc-avc-cross, atc-min, avc-min
  If empty: "No diagrams registered for this subject — do not use annotate." -->

## PYQ bank slice

{{PYQ_BANK}}
<!-- The runner pastes the markdown dump for exactly this lesson's questions:
  full self-contained stems, options in printed order with the correct one
  marked, answer key, marks, sitting, bank qid, worked solution. Same format
  as 4.md. -->
