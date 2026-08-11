# Lesson format — step lessons

One file per lesson: `src/content/<subject>/lessons/<exam>/<order>-<slug>.json`

A lesson is **a sequence of screens**, not an article. One idea per screen, a
quick check straight after it, then the next idea. The real past questions come
at the end, once the concept is built.

The first version of this app put ~750 words of prose in front of the student
before their first interaction. That is a 3–4 minute read on a phone. The rules
below are enforced by `validateLesson()` and **fail the build**, because a
recommendation was not enough — the first authoring pass blew through a stated
350-word limit and wrote double.

## Flow comes first

Everything below this section is structure. Structure is necessary and it is not
sufficient. A lesson can obey every word budget, alternate teach and check
perfectly, define every symbol — and still read as a checklist. That is the
current failure: *"the lessons still are not flowing like water."*

**Flow is causality between screens.** Screen N must leave the student holding a
question that screen N+1 answers. If you can shuffle two screens and the lesson
reads the same, it has no flow — it has a list.

Six rules that produce it:

1. **Open a loop before you close one.** Never state a fact the student did not
   just feel a need for. Make the gap visible first: *"You made 1,000 units and
   the bill was 2,175. What did ONE unit cost you?"* — now they want the formula.
2. **Concrete before abstract, always.** The situation, then the number, then the
   name, then the symbol. A `formula` step should arrive as *relief* — "oh, so
   that's what we've been doing" — never as the opening move. Opening with
   `TC = F + aQ + bQ^2` and explaining the letters afterwards is backwards even
   when every letter is explained.
3. **One thread, not a bag of examples.** Pick a single situation and stay in it.
   The same firm, the same numbers, growing in complexity. Jumping to a fresh
   scenario each screen resets the student every time.
4. **Each screen must earn the next.** Write the transition before the content.
   If a screen begins a new topic cold, it is a seam, and seams are where people
   stop.
5. **A check is a thought, not a test.** It should be the question the student
   was already half-asking. If it feels like a pop quiz, the screen before it
   failed to set it up.
6. **The trap must be discovered, not announced.** Best case, the student walks
   into it on a `check`, gets it wrong, and *then* the trap screen explains what
   just happened to them. A trap announced in advance is a warning; a trap
   experienced is a memory.

The read-aloud test: read the lesson start to finish out loud. Every place you
would naturally say **"so"**, **"but"** or **"then what about…"** is flow.
Every place you would say **"also"** or **"next"** is a seam. Fix the seams.

## Shape

```jsonc
{
  "id": "q1-l7-cost-minimisation",     // unique, stable
  "title": "Cost minimisation",        // ≤ 34 chars, shown on the path node
  "exam": "Quiz-1",                    // Quiz-1 | Quiz-2 | End-Term
  "week": 5,                           // official BSMS3033 syllabus week
  "order": 7,                          // position in this exam's path
  "marksPerSitting": 7.2,
  "recurs": "5/5",
  "concept": "cost-minimisation",      // the FSRS unit
  "prereqs": ["q1-l6-mrts"],
  "glossary": [
    { "term": "isoquant", "gloss": "Every mix of inputs that makes the SAME output." }
  ],
  "steps": [ /* see below */ ]
}
```

## Step kinds

```jsonc
// one idea. `big` prints a huge number above it — good for a hook stat.
{ "kind": "teach", "text": "≤ 45 words", "visual": "isoquant-isocost", "big": "29%" }

// a FAST confirmation of what was just taught. NOT a past question.
// 2–3 options, ≤ 20 words, instant colour feedback.
{ "kind": "check", "prompt": "Which point is cheapest?",
  "options": ["Where they **cross**", "Where they **touch**"],
  "answer": 1, "why": "one line explaining it" }

{ "kind": "recipe", "title": "…", "lines": ["≤ 18 words each"], "visual": "…" }
{ "kind": "reveal", "front": "a question", "back": "≤ 45 words", "visual": "…" }
{ "kind": "compare", "title": "…", "left": "…", "right": "…", "verdict": "…" }
{ "kind": "trap", "text": "the distractor the paper actually baits" }

// AN EQUATION, WITH EVERY LETTER SPELLED OUT.
// Each symbol renders as a tappable chip; tapping shows `means`, and offers
// "still stuck? ask Bindu". `where` MUST cover every symbol in `tex`.
{ "kind": "formula",
  "lead": "optional one-line setup",
  "tex": "TC = F + aQ + bQ^2",
  "where": [
    { "sym": "TC", "say": "total cost",    "means": "everything you spend to make Q units" },
    { "sym": "F",  "say": "fixed cost",    "means": "the bill that comes even if you make nothing" },
    { "sym": "Q",  "say": "quantity",      "means": "how many units you chose to make" },
    { "sym": "a",  "say": "cost per unit", "means": "what each extra unit adds, before any speed-up" },
    { "sym": "b",  "say": "the squeeze",   "means": "how fast costs climb as you push output" }
  ] }

// a real past question, from the verified bank
{ "kind": "question", "qid": "managerial-economics-quiz-1-2025-jan-q214" }
```

## Enforced rules

| Rule | Limit |
|---|---|
| First `check` | by step 3 |
| Teaching screens in a row | max 2 before a check |
| `teach.text` | 45 words |
| `recipe.lines[]` | 18 words each |
| `check.prompt` | 20 words |
| `check.options` | 2–3 |
| `check.why` | 35 words |
| `trap.text` | 45 words |
| `compare` left / right / verdict | 30 words each |
| `formula.where[].means` | 16 words |
| Real `question` steps | must come **after** all teaching |
| Every `qid` | must exist in `questions.json` |
| **Every symbol** | must be explained **before** it is used |

A lesson that breaks any of these throws at build time with the reason.

### The symbol rule is the important one

A student who meets `$TC = F + aQ + bQ^2$` cold cannot tell `F` from `a` from
`Q`. That formula teaches nothing — it is four unknowns wearing a hat. So:

> Before any of `TC FC VC AFC AVC ATC MC MR MP MPL MPK MRTS MRS TR TP AP Q q
> L K F w r I U` may appear inside `$…$`, it must already have been explained —
> either by an earlier `formula` step's `where`, or by the lesson `glossary`.

The build fails otherwise, naming the step and the symbol. The first pass over
Quiz-1 produced **140 violations of this rule**, which is why it is now a rule.

Being short is *not* the goal. Being **understood** is. A 26-word screen full of
undefined letters is worse than a longer screen that defines them. The word
budgets exist to force one idea per screen — they are not permission to skip the
explaining.

## Inline formatting

Step text supports a deliberately tiny subset — these are one-or-two-sentence
screens, not documents:

- `**bold**`
- `` `code` ``
- `$math$` — KaTeX, inline only
- `[term](g)` — renders the word as a tappable glossary term; the word must
  appear in the lesson's `glossary` array

## Visuals

`visual` takes one of the names registered in `components/Diagram.tsx`:
`isoquant-isocost`, `budget-line`, `budget-line-pivot`, `budget-line-parallel`,
`cost-curves`, `technology-shapes`.

Economics is a visual subject. If a screen is describing a curve in words, it
should be showing the curve instead. Add a new diagram to `Diagram.tsx` rather
than writing a paragraph about a shape.

## Hard content rules

- **Never name an option letter**, anywhere. Three question pairs in this corpus
  share a stem with swapped options, so "the answer is B" is wrong for the twin.
  Name the *statement*.
- **Question ids are copied, never invented.** Take them from the generated
  index (`quiz1_qids.md`). An invented id fails the build — and before that
  check existed it stranded the student on a screen with no way forward.
- **Every number shown must come from a real past question.**
- The `trap` step is expected in any lesson whose cluster has a known bait.
