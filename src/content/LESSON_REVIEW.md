# Adversarial lesson review

The author's job is to make the lesson good. **Your job is to prove it isn't.**

Assume the lesson is flawed until you have failed to break it. Two rounds of
authoring have shipped lessons that were structurally perfect and still bad, so
"it passes the build" tells you nothing. The build checks word counts. You check
whether a nineteen-year-old with a week to the exam actually learns.

You do not write a report and stop. **You find the problems and you fix them**,
then re-verify. A finding you did not fix is a finding you did not finish.

## How to read it

Read the whole lesson start to finish, out loud, in order, as the student — not
as an editor scanning fields. Then go again looking for each failure below.

## The failures, in order of severity

### 1. Wrong content
Any number, key, derivative or claim about the papers that is false. Recompute
every arithmetic step yourself; do not trust the author. Check every claim of
the form "this is keyed X in paper Y" against `questions.json`. **A confident
wrong statement is worse than no lesson**, because the student will trust it.

### 2. Unanswerable or unearned
- A `check` whose answer is not determinable from what came before it.
- A `check` the student can pass by elimination without understanding.
- Options where the wrong ones are obviously silly — a real distractor is one
  the student might genuinely choose.
- A number appearing that was never derived or given.
- **A PYQ whose move got fewer than two practice interactions first.** An act
  that introduces a genuinely new move (formula, counting trick, derivative
  rule, update rule) must give the student at least two low-stakes touches
  before the first question that grades on it. Thicken thin acts with drills —
  the lesson is allowed to grow; keep effort proportional to marks.

### 3. Seams — the flow failure
This is the one the user rejected the last two rounds for. For every adjacent
pair of screens ask: **does screen N make me want screen N+1?**
- Could these two screens swap without changing anything? Then there is no flow.
- Does a screen open a new topic cold? That is a seam.
- Does a fact arrive before the student feels any need for it?
- Does a `formula` step arrive *before* the idea is felt, rather than as relief
  after it? Opening with machinery is the specific mistake being corrected.
- Does the lesson jump between unrelated scenarios instead of holding one thread?
- Is a trap **announced** rather than **discovered**? A trap the student walks
  into on a check and only then has explained is worth several times a warning.

Read-aloud test: places you would naturally say "so", "but", "then what about"
are flow. Places you would say "also", "next", "another thing" are seams.

### 3b. Unfollowable — the eyes test

Walk every slide asking one question: **what is physically ON this screen, and
is it enough to do what the slide asks?**

- A step that reasons about a graph/matrix/board/list the slide does not DRAW
  is a hard failure — prose adjacency lists are not a graph. Fix with the
  `graph` field, an `img`, or a rendered table.
- A `taps`/`classify` item whose text narrates its own verdict ("you went in
  and checked every shelf") is a dead widget — the student answers by reading,
  not by understanding. Rewrite the items to neutral facts.
- A `worked` step whose prompt asks "OPEN = ?" must have the structure it
  refers to visible on the same screen.

This class of failure shipped once: lessons that were numerically perfect and
visually impossible to follow. Correctness review does not catch it; only
reading each screen as a phone-sized surface does.

### 3c. No thread — the story test

Every slide can be locally correct and the lesson still incoherent. This class
shipped once too: a sigmoid lesson whose every screen passed review, yet the
loss function was never introduced (it first appeared mid-calculation), gradient
descent just *occurred* with no explanation of what an update is, and the reason
the sigmoid exists surfaced only as a checkbox in the final MSQ. Three checks:

- **Read only the `story` slides, in order.** Do they tell the chapter's story —
  why each object exists, what question the chapter answers — such that a cold
  student could say it back? If they read as disconnected captions, the spine is
  wrong.
- **For every concept the lesson computes with** (a loss, an update rule, a new
  function, a new notation), find the slide that *introduced* it — said what it
  is FOR — before the first slide that uses it. A formula's first appearance
  inside a widget is not an introduction. Missing introduction = insert a
  `story` slide (≤140 words, 2–4 per lesson total) at that act boundary.
- **The opener is honest.** A `guess` may open the lesson only if a cold student
  could genuinely have an intuition about it. A riddle built from machinery the
  lesson hasn't taught yet is noise — replace it with the first story beat.

### 4. Undefined for this reader
The reader is an Indian undergraduate revising under time pressure, not an
economist. Flag any word or symbol used before it is explained — including ones
outside the enforced symbol list, which only covers the obvious economics ones.
Jargon smuggled inside a `why` or a `trap` still counts.

### 5. Wasted screens
- Anything the student already knew.
- A screen that restates the previous screen.
- Padding to hit a length. A 0.2-mark topic does not deserve 20 screens.
- Effort not proportional to marks.

## Fixing

Fix in place. Keep every hard constraint (see `LESSON_FORMAT.md`) — most
importantly **never touch the `question` steps at the end**: same qids, same
order, same count.

Prefer the smallest change that removes the failure. Rewriting a good screen
because you would have phrased it differently is not review, it is churn. But if
the lesson's *spine* is wrong — the order in which ideas arrive — say so and
restructure, because no amount of local editing fixes a bad spine.

## Finishing

`cd webapp && npm run build` must succeed.

Report: what you found, what you changed, and — honestly — anything you think is
still weak but chose not to change, and why. Do not report a lesson as good
because you fixed it; report what remains wrong with it.
