# WIDGET_SCHEMA.md — the JSON contract for lesson generation

This is the **structure hint** section of the lesson-generation prompt. It defines
every widget the frontend implements and the exact JSON each one takes.
Philosophy, lesson arc and hard pedagogic rules live in `lesson-creation.md`;
this file is only the shapes.

Rules of the contract:

- `t` must be one of the 20 types below. **No other types exist.** If the content
  begs for an interaction that isn't here, do NOT invent one — emit a
  `"todo": "..."` note on the nearest slide and use the closest existing widget.
- **No extra fields.** The validator rejects unknown keys (typo safety).
- Author options/items in **canonical order**; the player shuffles at render.
  `ans` always indexes YOUR canonical list, never the shuffled one.
- **Never encode an answer as a letter.** Answers are indexes into your own
  arrays or literal values.
- Every widget except `intro`, `speedintro`, `worked` and `story` requires `expl`.

---

## 0. Text formatting (applies to every string field)

| Syntax | Renders as |
|---|---|
| `**bold**` | bold — ONE bolded phrase per hint, the criterion |
| `[[term]]` | tappable glossary word — must exist in the lesson `gloss` |
| `$...$` | inline KaTeX — use for any expression with sub/superscripts, fractions, ∂ |
| `` `code` `` | inline monospace |
| `\$` | a literal dollar sign (bare `$` opens math and will eat your sentence). In JSON source that is written `\\$` — the examples below show it correctly |
| emoji | encouraged on concrete tappable items (🏪 ⏰ 🥛), never in PYQ text |

Plain expressions like `TC = 300 + 25Q + 2Q²` may stay as text when they have no
fractions/partials; anything with `∂`, exponents-of-exponents or fractions goes
in `$...$`.

---

## 1. The lesson envelope

```jsonc
{
  "id": "me-q1-l1",                    // stable slug: subject-exam-lesson
  "title": "Money you see, money you don't",   // ≤ 40 chars, evocative not academic
  "sub": "explicit · implicit · opportunity · sunk",  // the skills, · separated
  "marks": "4 marks/sitting · asked in all 5 papers", // shown on the path node
  "glyph": "₹",                        // one char/emoji for the path node
  "appearances": 18,                   // MUST equal the sum of all badges below
  "terms": ["explicit cost", "implicit cost", "sunk cost"],
                                       // the NEW terms this lesson introduces — these render
                                       // as chips on the auto intro slide. Must all exist in gloss.
  "gloss": {                           // one entry per [[marker]] used ANYWHERE in the lesson,
                                       // including terms inherited from earlier lessons —
                                       // each lesson is self-contained for a cold student
    "explicit cost": ["EXPLICIT COST — money actually paid out",
                      "A real payment that leaves your pocket — rent, wages, petrol."]
  },                                   // [0] = full form line, [1] = plain line a 15-year-old gets
  "scenarios": {                       // shared stems, written ONCE, numbers bolded
    "SNACK": "You run a **campus snack-delivery business**. You pay **\\$500/mo** to lease…"
  },
  "slides": [ /* widgets below, in the lesson-arc order */ ]
}
```

## 2. Fields shared by many widgets

```jsonc
{
  "badges": ["2025-Jan", "2026-May · 2 marks"],  // PYQ widgets ONLY. One badge per
                                                 // sitting this exact question appeared in.
  "qids": ["managerial-economics-quiz-1-2025-jan-q208",
           "managerial-economics-quiz-1-2026-may-q6"],
                                 // PYQ widgets ONLY. One bank id per badge, aligned by
                                 // index. Copied VERBATIM from the PYQ bank — an id that
                                 // is not in the bank fails validation. The player uses
                                 // these to offer the full worked solution (see §4).
  "scenario": "SNACK",           // key into the envelope's scenarios map
  "render": "text",              // "text" (default) | "math" | "code" — how the
                                 // widget's pieces are displayed. "code" = monospace,
                                 // preserves whitespace, no [[term]] parsing inside pieces.
  "img": "/duo-assets/ai-search/2025T2-Quiz1_p3_f04204e898.jpeg",
                                 // optional figure shown above the widget. ONLY paths the
                                 // brief lists — never invent one. PYQ widgets don't need
                                 // it: the player auto-attaches the paper's figures via qids.
  "graph": {                     // a small DRAWN graph, rendered as SVG above the widget.
    "nodes": [                   // THE way to show a fresh teaching graph. NEVER describe a
      { "id": "P", "x": 0, "y": 0 },          // graph in prose — a student cannot trace a
      { "id": "Q", "x": 1, "y": 1, "h": 3 }   // structure they cannot see. 2–10 nodes; x,y
    ],                           // are grid coords ~0–6; optional h renders under the node.
    "edges": ["P-Q", "Q>R"],     // "A-B" undirected · "A>B" directed (arrowhead)
    "start": "P", "goal": "Z"    // optional highlights (teal ring / gold ring)
  },
  "hints": ["nudge", "bigger nudge"],  // optional ladder, ≤2 rungs, each ≤ 15 words.
                                 // Player adds the final rung ("ask Diya") itself.
  "notSure": true,               // optional, mcq/tf only: adds an "I'm not sure" option
                                 // that costs nothing and never counts as wrong.
  "speed": true,                 // numeric/mcq/tf/shorttext: part of the timed run.
                                 // ONLY after a speedintro slide.
  "expl": "..."                  // the feedback sheet. ≤ 4 sentences. This is where
                                 // teaching lives: answer + one-line why + the trap
                                 // named WITH its value + optional exam-intel.
}
```

---

## 3. Teaching widgets (no badges — these are not PYQs)

### 3.0 `story` — narration: introduce an idea and its WHY

The ONE passive slide type. Interactions carry **practice**; story slides carry
**introduction** — why a concept exists, what problem it solves, where the lesson
is going next. A concept must be *introduced* before any widget computes with it;
dropping a formula into a widget is not an introduction.

```jsonc
{ "t": "story",
  "title": "The cliff problem",                       // optional, ≤ 45 chars
  "text": "Your perceptron either fires or it doesn't — there is no *almost*.\n\nSo when it's slightly wrong, it can't learn *how* wrong. This chapter swaps the cliff for a ramp: the [[sigmoid]] squashes any input into a value between 0 and 1, smoothly. Smooth means slopes exist — and slopes will tell the neuron **which way to nudge its weights**." }
```

- `text` ≤ 140 words (validator-enforced). `\n\n` splits paragraphs. This is
  narration, not a wall — if it needs more, split the idea across two acts.
- Use **2–4 per lesson**, at act boundaries: opening (why this chapter exists),
  and before each genuinely new object (a loss, a rule, a formula family).
- May carry `graph` / `img` — pair the words with the picture they describe.
- No question, no expl, no badges. The player shows a "Got it" continue.
- Everything a later slide relies on must still be *practised* by an interaction
  afterwards — a story slide plants the idea; it never replaces the reps.

### 3.1 `taps` — tap all items matching a criterion

```jsonc
{ "t": "taps",
  "hint": "Ravi runs a chai stall. **Tap every cost where money actually LEAVES his pocket.**",
  "items": [                          // 4–6 items, at least one planted trap
    { "txt": "🏪 stall rent — ₹3,000/mo", "ok": true },
    { "txt": "⏰ his own time (could earn ₹500/day elsewhere)", "ok": false }
  ],
  "expl": "Rent — a real payment. His **time**? No bill exists, but it could earn elsewhere. That split is [[explicit cost]] vs [[implicit cost]]." }
```

Preset **odd-one-out**: exactly one `ok:true`, hint = "tap the one that doesn't belong".

### 3.2 `contrast` — two cards, tap the one that fits

```jsonc
{ "t": "contrast",
  "hint": "One of these is an [[implicit cost]]. **Tap it.**",
  "a": { "txt": "💡 electricity bill Ravi pays the board", "ok": false },
  "b": { "txt": "💼 the ₹18,000/mo job he quit to run the stall", "ok": true },
  "expl": "The bill is a payment — explicit. The quit job is **earnings forgone** — implicit." }
```

Exactly one of `a`/`b` has `ok:true`. THE widget for minimal pairs — the two
things students confuse.

### 3.3 `classify` — rapid sort into buckets

```jsonc
{ "t": "classify",
  "hint": "Sort them. Same test every time: **is money actually paid out?**",
  "buckets": ["explicit", "implicit"],   // 2–3 buckets; "mode":"swipe" needs exactly 2
  "mode": "tap",                          // "tap" (default) | "swipe" (left/right cards)
  "items": [                              // 4–8, one at a time; include the exam's trap item
    { "txt": "💳 car loan EMI you pay monthly", "k": 0 },   // k = bucket index
    { "txt": "⏰ the salary you gave up",       "k": 1 }
  ],
  "expl": "The car EMI is the exam's favourite trap — it feels implicit because you own the car, but you WRITE A CHEQUE, so it's explicit. The test is the payment, never the ownership." }
```

Preset **method-sort**: `buckets: ["divide", "differentiate"]`, items are
question stems — trains choosing the tool, not running it.

### 3.4 `chunks` — tap the piece(s) of an expression

```jsonc
{ "t": "chunks",
  "hint": "This is a cost function. **Tap the part that survives when Q = 0.**",
  "pre": "TC =",                       // rendered before the chunks, not tappable
  "render": "math",
  "multi": false,                      // true = several correct, Check button appears
  "chunks": [
    { "txt": "300",   "ok": true },
    { "txt": "+ 25Q", "ok": false },
    { "txt": "+ 2Q²", "ok": false }
  ],
  "expl": "Set Q = 0: the Q-pieces die, **300** survives — that loner is [[FC]]. Everything glued to Q is [[VC]]." }
```

Presets:
- **highlight** — `render:"text"`, chunks are the words of a stem, tap the word
  that decides the answer ("tap the word that makes this MP_K, not MP_L").
- **spot** (erroneous example) — chunks are the lines of a worked solution,
  exactly one `ok:true` on the WRONG line. Hint: "A student solved it like this.
  **Tap the wrong step.**" `render:"math"` or `"code"`.

### 3.5 `build` — assemble from a chip bank

```jsonc
{ "t": "build",
  "hint": "Build the average. **Tap chips to fill the blanks.**",
  "pre": "[[AFC]] =",
  "slots": 2,                          // number of blanks; must equal ans.length
  "sep": " ÷ ",                        // rendered between slots
  "bank": ["FC", "TC", "q", "MC"],     // ans chips + plausible wrong ones, ≤ 6 total
  "ans": ["FC", "q"],                  // order matters; wrong assembly auto-resets.
                                       // Because order matters, do NOT build around a
                                       // commutative operator (a + b): either tap order is
                                       // defensible and grading becomes unfair. Use "−",
                                       // "÷" or a fixed template — or teach that formula
                                       // in a worked step instead.
  "render": "math",
  "expl": "[[AFC]] = FC ÷ q. The trap every paper plants: dividing **total** cost when it asked for average **fixed** cost." }
```

With `render:"code"`: fill the missing token(s) in a code line.

### 3.6 `order` — arrange into sequence

```jsonc
{ "t": "order",
  "hint": "**Put the cost-minimisation recipe in order.**",
  "items": [                           // author in CORRECT order; player scrambles
    "Check the isoquant's shape",
    "Curved → set MRTS = w/r",
    "Substitute into the output constraint",
    "Solve for L*, then back out K*"
  ],
  "render": "text",                    // "code" = Parsons problem (arrange lines of a program)
  "expl": "Shape FIRST — the tangency recipe on a straight-line isoquant gives a clean, wrong number." }
```

3–6 items, and there must be **exactly one defensible order** — no ties, no
two steps that could legitimately swap. Also used for ranking by magnitude
("smallest big-O first").

### 3.7 `worked` — predict each step before it reveals

```jsonc
{ "t": "worked",
  "h": "The derivative machine",           // short heading
  "intro": "Feed **TC = 100 + 10q + 3q²** through, piece by piece:",  // ≤ 2 sentences
  "render": "math",                        // "code" = trace: steps are lines, predict values
  "steps": [                               // 2–4 steps, exactly 2 opts each
    { "prompt": "the 100 becomes —",
      "opts": ["nothing — it dies", "100q"],
      "ans": 0,
      "reveal": "Constants have no slope. FC never touches MC." }
  ] }
```

Use **fresh numbers not from any paper**, immediately before the PYQ family that
uses the same recipe. `reveal` is the ONE sanctioned home for stating a rule
explicitly, in one line.

### 3.8 `tablefill` — complete a schedule/grid

```jsonc
{ "t": "tablefill",
  "hint": "**Fill the missing cells** for TC = 300 + 25Q + 2Q².",
  "cols": ["Q", "TC", "MC"],
  "rows": [
    [ "10", "1750", "65" ],              // string = given cell
    [ "25", { "ans": 2175 }, { "ans": 125 } ]   // object = input cell (typed)
  ],
  "bank": ["125", "75", "2175", "1875"], // optional: if present, cells fill by tapping chips
  "expl": "MC came from the derivative, TC from substitution — two different machines on one row." }
```

≤ 3 input cells. Payoff matrices, truth tables, layer-dimension tables all use this.

### 3.9 `annotate` — tap a region of a diagram

```jsonc
{ "t": "annotate",
  "hint": "**Tap the point where MC crosses ATC.**",
  "svg": "cost-curves",                // MUST be a name from the app's diagram registry —
                                       // the available names + their region ids are given
                                       // in the meta content. NEVER invent one.
  "regions": [
    { "id": "mc-atc-cross", "ok": true },
    { "id": "mc-avc-cross", "ok": false },
    { "id": "atc-min",      "ok": false }
  ],
  "expl": "MC cuts ATC exactly at ATC's lowest point — the next unit stops dragging the average down." }
```

2–5 regions, exactly one `ok:true`. If no registered diagram fits, use a
different widget and add `"todo"`.

### 3.10 `guess` — pretest (wrong costs nothing)

```jsonc
{ "t": "guess",
  "q": "Gut call, before we start: you paid ₹200 for stock nobody wants. Does that ₹200 matter to what you do next?",
  "opts": ["Yes — I must recover it", "No — it's gone either way"],   // exactly 2
  "ans": 1,
  "expl": "If your gut said yes, you're with most of the class — and the exam knows it. This lesson fixes that instinct." }
```

Must be your **first authored slide** if used (it lands right after the auto
`intro`), one per lesson, only when the core intuition can be probed in one
question.

### 3.11 `compare` — two quantities, three buttons

```jsonc
{ "t": "compare",
  "q": "For TC = 300 + 25Q + 2Q², at Q = 25:",
  "a": "MC",
  "b": "AVC",
  "ans": ">",                          // "<" | "=" | ">"
  "expl": "MC = 125, AVC = 75. Differentiating doubles the squared term; dividing doesn't — MC pulls ahead." }
```

Cheap and lethal for fork-training: divide-vs-differentiate, elastic-vs-inelastic,
AVC-min-vs-ATC-min.

### 3.12 `speedintro` — the timed-run gate

```jsonc
{ "t": "speedintro" }
```

Exactly once per lesson, immediately before a run of `speed:true` slides, and
only AFTER a `worked` has taught that run's recipe.

---

## 4. PYQ widgets (badges + qids REQUIRED — these are the real exam questions)

Identical repeats across sittings → ONE slide, several badges (and several qids).
Same recipe, new numbers → separate slides; expl says "same recipe, new digits".

**Two layers of feedback, and you only write the first:**

1. `expl` — your compressed feedback sheet, ≤ 4 sentences, shown immediately.
2. **"See full solution"** — the player renders this button on every PYQ slide
   automatically, pulling the complete worked solution from the bank via `qids`.
   Below it sits **"still confused? ask Diya"**. Do NOT copy worked solutions
   into the lesson JSON — reference by id and the app does the rest.

Teaching widgets (§3) have no qids and therefore no solution button — this
escalation exists only on real past questions.

### 4.1 `mcq`

```jsonc
{ "t": "mcq",
  "badges": ["2025-Jan", "2025-May", "2026-Jan"],
  "qids": ["managerial-economics-quiz-1-2025-jan-q208",
           "managerial-economics-quiz-1-2025-may-q257",
           "managerial-economics-quiz-1-2026-jan-q22"],   // one per badge, same order
  "scenario": "SNACK",                 // optional
  "q": "Your [[explicit cost]]s include",
  "opts": ["Leasing computer time", "Gasoline", "Money you pay grocers", "All of these"],
  "ans": 3,                            // index into YOUR canonical opts; player shuffles
  "expl": "All three are cash paid to outsiders. The only implicit cost in the story — the \\$6/hr dining-hall wage — isn't on the list.",
  "why": {                             // OPTIONAL self-explain second tap. Use on the
    "q": "Quick why-check — it's 'all of these' because:",   // single highest-frequency
    "opts": ["each one is money paid out", "they're all monthly"],  // question per lesson ONLY
    "ans": 0,
    "txt": "exactly — the test is payment, nothing else." } }
```

### 4.2 `msq` — multi-select

```jsonc
{ "t": "msq",
  "badges": ["2025-May"],
  "qids": ["<bank id — one per badge, aligned>"],
  "q": "Which of the following are [[fixed cost]]s? (select all)",
  "opts": ["factory rent", "raw material", "insurance premium", "piece-rate wages"],
  "ans": [0, 2],                       // indexes of ALL correct options
  "expl": "Rent and insurance arrive at zero output. **Partial marking**: a missed correct or an extra wrong both cost — never spray." }
```

`expl` must mention the partial-marking stakes.

### 4.3 `numeric` — typed number (NAT)

```jsonc
{ "t": "numeric",
  "badges": ["2026-May"],
  "qids": ["managerial-economics-quiz-1-2026-may-q22"],
  "q": "[[MC]] at Q = 25?",
  "eq": "TC = 300 + 25Q + 2Q²",        // optional: the given displayed above the input
  "ans": 125,                          // a number. Recompute it YOURSELF from the stem;
                                       // if you disagree with the bank's key, FLAG it.
  "range": [0.84, 0.92],               // ONLY when the paper's own key is a band, copied
                                       // VERBATIM ("0.84 to 0.92" → [0.84, 0.92]).
                                       // NEVER invent a tolerance — grading is exact by
                                       // default, and on many questions a 0.1 slip is the
                                       // whole point. When range is present, "ans" is your
                                       // recomputed exact value (used for display); grading
                                       // uses the range. (Omit for exact keys; shown here
                                       // only for shape.)
  "unit": "\\$",                       // optional, shown next to the input
  "speed": true,                       // optional, timed-run member
  "expl": "MC = 25 + 4Q → 25 + 100 = **125**. The 75 one blank below is AVC — same letters, no doubling." }
```

### 4.4 `tf` — true/false

```jsonc
{ "t": "tf",
  "badges": ["2024-May"],
  "qids": ["<bank id — one per badge, aligned>"],
  "q": "If marginal cost equals average total cost, average total cost is at its minimum.",
  "ans": true,
  "expl": "The next unit neither drags the average down nor pulls it up — the average is flat, i.e. at its bottom." }
```

Consecutive `tf` slides with `"mode": "swipe"` render as one swipe deck
(left = false, right = true). Use for the 0.5-mark T/F banks.

### 4.5 `shorttext` — typed text answer

```jsonc
{ "t": "shorttext",
  "badges": ["2025-Jan"],
  "qids": ["<bank id — one per badge, aligned>"],
  "q": "What does this program print?",
  "eq": "printf(\"%d\", 5/2);",        // optional given; render:"code" recommended
  "render": "code",
  "ans": "2",
  "accept": ["02"],                    // optional extra accepted forms, from the key only
  "caseSensitive": false,              // default false; whitespace is trimmed
  "expl": "Integer ÷ integer stays integer in C — the .5 is truncated, not rounded." }
```

### 4.6 `match` — pair the columns

```jsonc
{ "t": "match",
  "badges": ["2026-Jan"],
  "qids": ["<bank id — one per badge, aligned>"],
  "q": "Match each curve to what it measures.",
  "left":  ["MC", "AFC", "AVC"],
  "right": ["cost of the next unit", "fixed bill per unit", "caused cost per unit"],
  "expl": "AFC is the only one that MUST fall forever — a constant shared over more units." }
```

Author `right` in correct correspondence (`left[i]` ↔ `right[i]`); the player
shuffles `right` at render.

---

## 5. Automatic — never author

- `{ "t": "intro" }` — the player inserts it first and renders term chips from `terms`.
- The mixed round (2 re-asked questions) and the wrong-answer retry queue are
  appended by the player. Do not author them.

---

## 6. Not yet available (do NOT use — flag a `"todo"` instead)

`whatif` (slider + live diagram), `numberline` (place a value on a line),
`exprinput` (typed algebraic expression), `flow` (pick the next node).
If a question genuinely needs one, author the nearest existing widget and add
`"todo": "wants exprinput — answer is an expression"` on that slide.

---

## 7. Counts & limits (the validator enforces these)

| Field | Limit |
|---|---|
| `hint` | ≤ 25 words, exactly one **bolded** phrase |
| `expl` | ≤ 4 sentences |
| `story.text` | ≤ 140 words · 2–4 `story` slides per lesson, at act boundaries |
| `worked.intro` | ≤ 2 sentences |
| `taps.items` | 4–6 |
| `classify.items` | 4–8, buckets 2–3 |
| `chunks.chunks` | 2–6 |
| `build.bank` | ≤ 6, `slots` == `ans.length` |
| `order.items` | 3–6 |
| `worked.steps` | 2–4, each exactly 2 opts |
| `tablefill` input cells | ≤ 3 |
| `annotate.regions` | 2–5, exactly one `ok:true` |
| `mcq.opts` | 2–5 · `msq.opts` 3–10 (copy the paper's real option count) |
| `match` pairs | 3–5, `left.length == right.length` |
| `hints` rungs | ≤ 2, each ≤ 15 words |
| `why` | ≤ 1 per lesson |
| `guess` | ≤ 1 per lesson, slide 2 only |
| `speedintro` | ≤ 1 per lesson, before the speed run, after its `worked` |
| every `[[term]]` | resolves in `gloss`; every entry in `terms` exists in `gloss` (`terms` ⊆ gloss keys — gloss may also carry inherited terms) |
| Σ badges | == `appearances` |
| `qids` | on every PYQ widget; `qids.length == badges.length`; every id exists in the bank; no qid appears twice across the lesson |
| `numeric.range` | present ONLY when the paper's key is a band, copied verbatim — never an invented tolerance |

Self-check to print after generating (from `lesson-creation.md` §6): coverage
count, every PYQ traced to the widget that taught its skill, every concept traced
to the `story` slide that introduced it, all terms glossed, all numerics
recomputed, discrepancies flagged.
