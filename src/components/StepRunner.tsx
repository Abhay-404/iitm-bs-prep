"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Step, StepLesson } from "@/lib/steps";
import type { Question } from "@/lib/types";
import { Diagram } from "./Diagram";
import { QuestionCard } from "./QuestionCard";
import { BlockMath, Rich } from "./Rich";
import { Bindu } from "./Bindu";
import { useProgress, XP } from "@/lib/store";

/** One screen at a time. Tap to advance. A question arrives within the first
 *  few seconds, never after a wall of text. */
export function StepRunner({
  lesson,
  questions,
  solutions = {},
}: {
  lesson: StepLesson;
  questions: Record<string, Question>;
  /** qid -> explanation rendered to HTML on the server */
  solutions?: Record<string, string>;
}) {
  const [i, setI] = useState(0);
  const [right, setRight] = useState(0);
  const [asked, setAsked] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [gloss, setGloss] = useState<string | null>(null);
  const [pick, setPick] = useState<number | null>(null);
  const [sym, setSym] = useState<string | null>(null);
  /** Checks already answered, so stepping back and forward again does not
   *  re-award XP or double-count the score. */
  const [answeredChecks, setAnsweredChecks] = useState<Record<number, number>>({});
  const completeLesson = useProgress((s) => s.completeLesson);
  const award = useProgress((s) => s.award);

  const glossary = useMemo(
    () => new Map((lesson.glossary ?? []).map((g) => [g.term.toLowerCase(), g.gloss])),
    [lesson.glossary],
  );

  const steps = lesson.steps;
  const done = i >= steps.length;
  const pct = Math.round((Math.min(i, steps.length) / steps.length) * 100);

  function clearScreen() {
    setRevealed(false);
    setGloss(null);
    setSym(null);
  }

  function advance() {
    clearScreen();
    setPick(null);
    if (i + 1 > steps.length) return;
    setI(i + 1);
    if (i + 1 >= steps.length) completeLesson(lesson.id);
  }

  /** Going back is not cheating — re-reading the idea behind a question is
   *  exactly what a student should be able to do. */
  function goBack() {
    if (i === 0) return;
    clearScreen();
    const prev = i - 1;
    setI(prev);
    // restore a previously answered check so it shows its feedback again
    setPick(steps[prev]?.kind === "check" ? (answeredChecks[prev] ?? null) : null);
    if (steps[prev]?.kind === "reveal") setRevealed(true);
  }

  function onAnswered(ok: boolean) {
    setAsked((a) => a + 1);
    if (ok) setRight((r) => r + 1);
    advance();
  }

  const step: Step | undefined = steps[i];

  return (
    <>
      {/* progress */}
      <div className="mb-4 flex items-center gap-2.5">
        <Link href="/" className="text-[18px] leading-none text-muted">
          ✕
        </Link>
        <button
          onClick={goBack}
          disabled={i === 0 || done}
          aria-label="Previous screen"
          className="press grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line bg-card text-[13px] font-bold text-muted disabled:opacity-25"
        >
          ←
        </button>
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-line">
          <div
            className="relative h-full rounded-full bg-gradient-to-r from-teal to-[#1CAB9E] transition-[width] duration-300"
            style={{ width: `${Math.max(pct, 4)}%` }}
          >
            <span className="anim-shimmer absolute inset-0 bg-[linear-gradient(110deg,transparent_30%,rgba(255,255,255,.5)_50%,transparent_70%)]" />
          </div>
        </div>
        <span className="font-mono text-[11px] font-bold text-muted">
          {Math.min(i + 1, steps.length)}/{steps.length}
        </span>
      </div>

      {!done && step && (
        <div key={i} className="anim-pop flex flex-1 flex-col">
          {step.kind === "teach" && (
            <div className="flex flex-1 flex-col justify-center gap-4 pb-6">
              {step.big && (
                <div className="text-center font-display text-[42px] font-extrabold leading-none text-teal">
                  {step.big}
                </div>
              )}
              {step.visual && <Diagram name={step.visual} />}
              <p className="text-center font-display text-[19px] font-semibold leading-snug">
                <Rich text={step.text} onGloss={setGloss} />
              </p>
            </div>
          )}

          {step.kind === "check" && (
            <div className="flex flex-1 flex-col justify-center gap-3.5 pb-6">
              <div className="font-mono text-[10px] uppercase tracking-[.13em] text-teal">
                quick check
              </div>
              <p className="font-display text-[20px] font-semibold leading-snug">
                <Rich text={step.prompt} onGloss={setGloss} />
              </p>
              <div className="flex flex-col gap-2.5">
                {step.options.map((o, n) => {
                  const chosen = pick === n;
                  const isRight = n === step.answer;
                  const show = pick !== null;
                  return (
                    <button
                      key={n}
                      disabled={show}
                      onClick={() => {
                        setPick(n);
                        // Only score the first time this check is answered, so
                        // stepping back to re-read cannot farm XP.
                        if (answeredChecks[i] === undefined) {
                          setAnsweredChecks((a) => ({ ...a, [i]: n }));
                          setAsked((a) => a + 1);
                          if (isRight) {
                            setRight((r) => r + 1);
                            award(XP.correctFirstTry);
                          }
                        }
                      }}
                      className={`press key-line rounded-2xl border-2 p-3.5 text-left text-[14.5px] font-medium
                        ${show && isRight ? "key-correct border-correct bg-correctsoft" : ""}
                        ${show && chosen && !isRight ? "key-wrong border-wrong bg-wrongsoft" : ""}
                        ${!show ? "border-line bg-card" : ""}
                        ${show && !isRight && !chosen ? "border-line bg-card opacity-50" : ""}`}
                    >
                      <Rich text={o} onGloss={setGloss} />
                    </button>
                  );
                })}
              </div>
              {pick !== null && step.why && (
                <div className="anim-pop rounded-2xl border border-line bg-card p-3 text-[13px] leading-relaxed">
                  <Rich text={step.why} onGloss={setGloss} />
                </div>
              )}
            </div>
          )}

          {step.kind === "formula" && (
            <div className="flex flex-1 flex-col justify-center gap-3 pb-6">
              {step.lead && (
                <p className="text-center font-display text-[17px] font-semibold leading-snug">
                  <Rich text={step.lead} onGloss={setGloss} />
                </p>
              )}
              <BlockMath tex={step.tex} />
              <div className="font-mono text-[10px] uppercase tracking-[.13em] text-teal">
                tap any symbol
              </div>
              <div className="flex flex-wrap gap-2">
                {step.where.map((w) => (
                  <button
                    key={w.sym}
                    onClick={() => setSym(sym === w.sym ? null : w.sym)}
                    className={`press rounded-xl border-2 px-3 py-2 text-left transition-colors
                      ${sym === w.sym ? "border-teal bg-tealsoft" : "border-line bg-card"}`}
                  >
                    <span className="font-mono text-[15px] font-bold text-teal">{w.sym}</span>
                    <span className="ml-2 text-[13px] font-semibold">{w.say}</span>
                  </button>
                ))}
              </div>
              {sym && (
                <div className="anim-pop rounded-2xl border border-line bg-card p-3.5 text-[13.5px] leading-relaxed">
                  {step.where.find((w) => w.sym === sym)?.means}
                  <a
                    href={`/ask?q=${encodeURIComponent(
                      `In the formula ${step.tex}, what does "${sym}" mean? Explain simply.`,
                    )}&lesson=${lesson.id}`}
                    className="mt-1 block font-bold text-teal"
                  >
                    still stuck? ask Diya →
                  </a>
                </div>
              )}
            </div>
          )}

          {step.kind === "recipe" && (
            <div className="flex flex-1 flex-col justify-center gap-3 pb-6">
              <div className="font-mono text-[10px] uppercase tracking-[.13em] text-teal">
                {step.title ?? "the recipe"}
              </div>
              {step.visual && <Diagram name={step.visual} />}
              <ol className="flex flex-col gap-2">
                {step.lines.map((line, n) => (
                  <li
                    key={n}
                    className="flex items-start gap-2.5 rounded-2xl border border-line bg-card p-3"
                  >
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-teal font-mono text-[11px] font-bold text-white">
                      {n + 1}
                    </span>
                    <span className="text-[14px] leading-snug">
                      <Rich text={line} onGloss={setGloss} />
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {step.kind === "reveal" && (
            <div className="flex flex-1 flex-col justify-center gap-4 pb-6">
              {step.visual && <Diagram name={step.visual} />}
              <p className="text-center font-display text-[20px] font-semibold leading-snug">
                <Rich text={step.front} onGloss={setGloss} />
              </p>
              {revealed ? (
                <div className="anim-pop rounded-[20px] border-2 border-teal bg-tealsoft p-4 text-center text-[15px] font-semibold leading-snug">
                  <Rich text={step.back} onGloss={setGloss} />
                </div>
              ) : (
                <button
                  onClick={() => setRevealed(true)}
                  className="press key-line rounded-[20px] border-2 border-dashed border-teal/50 bg-card p-4 text-[14px] font-bold text-teal"
                >
                  tap to reveal
                </button>
              )}
            </div>
          )}

          {step.kind === "compare" && (
            <div className="flex flex-1 flex-col justify-center gap-3 pb-6">
              {step.title && (
                <div className="text-center font-display text-[18px] font-extrabold">{step.title}</div>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                {[step.left, step.right].map((t, n) => (
                  <div
                    key={n}
                    className="rounded-2xl border-2 border-line bg-card p-3 text-[13px] leading-snug"
                  >
                    <Rich text={t} onGloss={setGloss} />
                  </div>
                ))}
              </div>
              <div className="rounded-2xl bg-ink p-3.5 text-center text-[13.5px] font-semibold text-white">
                <Rich text={step.verdict} onGloss={setGloss} />
              </div>
            </div>
          )}

          {step.kind === "trap" && (
            <div className="flex flex-1 flex-col justify-center gap-3 pb-6">
              <div className="flex gap-2.5">
                <Bindu mini />
                <div className="flex-1 rounded-[4px_16px_16px_16px] border border-coral/30 bg-[#FFF3EF] p-3.5 text-[13.5px] leading-relaxed">
                  <b className="text-coraldeep">watch out · </b>
                  <Rich text={step.text} onGloss={setGloss} />
                </div>
              </div>
            </div>
          )}

          {step.kind === "question" &&
            (questions[step.qid] ? (
              <div className="pb-4">
                <QuestionCard
                  key={step.qid}
                  q={questions[step.qid]}
                  index={asked}
                  total={steps.filter((s) => s.kind === "question").length}
                  onDone={onAnswered}
                  solutionHtml={solutions[step.qid]}
                />
              </div>
            ) : (
              // Must never be a dead end: a question step renders no "Got it"
              // button, so a missing qid used to trap the student on the screen
              // with no way forward.
              <div className="flex flex-1 flex-col items-center justify-center gap-3 pb-6 text-center">
                <div className="text-[40px]">🧩</div>
                <p className="text-[13px] leading-relaxed text-muted">
                  This past question could not be loaded.
                  <br />
                  <code className="text-[11px]">{step.qid}</code>
                </p>
                <button
                  onClick={advance}
                  className="press key-teal w-full rounded-2xl bg-teal p-4 text-[15px] font-bold text-white"
                >
                  Skip this one
                </button>
              </div>
            ))}

          {gloss && (
            <div className="anim-slide mb-3 rounded-2xl border border-line bg-card p-3 text-[12.5px] leading-relaxed">
              <b className="text-teal">{gloss}</b> ·{" "}
              {glossary.get(gloss.toLowerCase()) ?? "no gloss written yet"}
              <a
                href={`/ask?q=${encodeURIComponent(`Explain "${gloss}" simply.`)}&lesson=${lesson.id}`}
                className="mt-1 block font-bold text-teal"
              >
                still stuck? ask Diya →
              </a>
            </div>
          )}

          {step.kind !== "question" && (
            <button
              onClick={advance}
              disabled={
                (step.kind === "reveal" && !revealed) || (step.kind === "check" && pick === null)
              }
              className="press key-teal mb-4 w-full rounded-2xl bg-teal p-4 text-[15px] font-bold text-white disabled:opacity-40"
            >
              {i + 1 >= steps.length ? "Finish" : step.kind === "check" ? "Continue" : "Got it"}
            </button>
          )}
        </div>
      )}

      {done && (
        <div className="anim-pop flex flex-1 flex-col items-center justify-center gap-3 pb-8 text-center">
          <div className="text-[64px]">{asked > 0 && right === asked ? "🏆" : "✅"}</div>
          <h2 className="font-display text-[26px] font-extrabold">
            {asked > 0 && right === asked ? "Perfect run" : "Lesson done"}
          </h2>
          <p className="text-sm text-muted">
            {right} of {asked} right · +{XP.lessonComplete} ◆
          </p>
          <Link
            href="/"
            className="press key-teal mt-3 w-full rounded-2xl bg-teal p-4 text-[15px] font-bold text-white"
          >
            Back to the path
          </Link>
        </div>
      )}
    </>
  );
}
