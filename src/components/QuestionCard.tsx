"use client";

import { useMemo, useRef, useState } from "react";
import type { Question } from "@/lib/types";
import { useProgress, XP } from "@/lib/store";

/** Deterministic-per-mount shuffle. Options are NEVER presented in stored order:
 *  the corpus contains question pairs that share a stem but swap their options,
 *  so a student who learns a position learns the wrong thing. */
function shuffled<T>(arr: T[], seed: number) {
  const a = [...arr];
  let s = seed;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const norm = (s: string) =>
  s.trim().toLowerCase().replace(/,/g, "").replace(/\s+/g, " ").replace(/%$/, "");

/** Numeric keys are often a tolerance band ("0.84 to 0.92") or several accepted
 *  spellings ("1 million | 1000000"), exactly as in the source papers. */
function numericMatches(given: string, key: string) {
  const g = parseFloat(norm(given).replace(/[^\d.eE+-]/g, ""));
  for (const part of key.split("|").map((p) => p.trim())) {
    const range = part.match(/^(-?[\d.]+)\s*to\s*(-?[\d.]+)$/i);
    if (range) {
      const lo = Math.min(+range[1], +range[2]);
      const hi = Math.max(+range[1], +range[2]);
      if (!Number.isNaN(g) && g >= lo - 1e-9 && g <= hi + 1e-9) return true;
    } else {
      const k = parseFloat(part.replace(/[^\d.eE+-]/g, ""));
      if (!Number.isNaN(g) && !Number.isNaN(k) && Math.abs(g - k) <= Math.max(1e-9, 5e-4 * Math.abs(k)))
        return true;
      if (norm(given) === norm(part)) return true;
    }
  }
  return false;
}

export function QuestionCard({
  q,
  index,
  total,
  onDone,
  solutionHtml,
}: {
  q: Question;
  index: number;
  total: number;
  onDone: (correct: boolean) => void;
  /** Explanation pre-rendered from markdown + LaTeX on the server. */
  solutionHtml?: string;
}) {
  const seed = useMemo(() => Math.floor(Math.random() * 1e9), []);
  const opts = useMemo(() => shuffled(q.options, seed), [q.options, seed]);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [text, setText] = useState("");
  const [checked, setChecked] = useState(false);
  const [correct, setCorrect] = useState(false);
  const [tries, setTries] = useState(0);
  const started = useRef(Date.now());

  const { award, gradeConcept, recordAnswer, touchDay } = useProgress();
  const isChoice = q.type === "mcq" || q.type === "msq" || q.type === "truefalse";
  const multi = q.type === "msq";

  function toggle(i: number) {
    if (checked) return;
    setPicked((prev) => {
      const next = new Set(multi ? prev : []);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }

  function check() {
    let ok: boolean;
    if (isChoice) {
      const want = new Set(opts.map((o, i) => (o.correct ? i : -1)).filter((i) => i >= 0));
      ok = want.size === picked.size && [...want].every((i) => picked.has(i));
    } else {
      ok = numericMatches(text, q.answer);
    }
    const elapsed = Date.now() - started.current;
    setChecked(true);
    setCorrect(ok);
    setTries((t) => t + 1);
    touchDay();
    recordAnswer(q.id, ok);
    if (q.concept) gradeConcept(q.concept, ok, elapsed > 25_000);
    if (ok) award(tries === 0 ? XP.correctFirstTry : XP.correctRetry);
  }

  function retry() {
    setChecked(false);
    setPicked(new Set());
    setText("");
    started.current = Date.now();
  }

  return (
    <div className="flex flex-col gap-3 anim-pop">
      <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-muted">
        <span>
          question {index + 1} of {total}
        </span>
        <span className="flex items-center gap-2">
          <span className="rounded-full bg-goldsoft text-golddeep px-2 py-0.5">
            PYQ · {q.term}
          </span>
          <span>{q.marks} mk</span>
        </span>
      </div>

      {q.context && (
        <div className="rounded-2xl bg-tealsoft/60 border border-[#C9E2DF] p-3 text-[12.5px] leading-relaxed">
          <div className="font-mono text-[9.5px] uppercase tracking-wider text-teal mb-1">
            shared context
          </div>
          {q.context}
        </div>
      )}

      <h3 className="font-display text-[18px] font-semibold leading-snug">
        {q.stem || "(this question is printed as an image in the paper)"}
      </h3>

      {isChoice ? (
        <div className="flex flex-col gap-2.5">
          {opts.map((o, i) => {
            const on = picked.has(i);
            const reveal = checked && o.correct;
            const wrongPick = checked && on && !o.correct;
            return (
              <button
                key={i}
                onClick={() => toggle(i)}
                disabled={checked}
                className={`press key-line flex items-center gap-3 rounded-2xl border-2 p-3 text-left text-[14.5px] font-medium
                  ${reveal ? "border-correct bg-correctsoft key-correct" : ""}
                  ${wrongPick ? "border-wrong bg-wrongsoft key-wrong" : ""}
                  ${!checked && on ? "border-correct bg-correctsoft key-correct" : ""}
                  ${!checked && !on ? "border-line bg-card" : ""}
                  ${checked && !reveal && !wrongPick ? "border-line bg-card opacity-60" : ""}`}
              >
                <span
                  className={`w-7 h-7 shrink-0 grid place-items-center rounded-full border-2 font-mono text-[11.5px] font-bold
                    ${reveal || (!checked && on) ? "bg-correct border-correct text-white" : ""}
                    ${wrongPick ? "bg-wrong border-wrong text-white" : ""}
                    ${!on && !reveal ? "border-muted text-muted" : ""}`}
                >
                  {reveal ? "✓" : wrongPick ? "✕" : multi ? (on ? "✓" : "") : ""}
                </span>
                <span className="flex-1">{o.text || <em className="text-muted">see figure</em>}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={checked}
          inputMode="decimal"
          placeholder="type your answer"
          className={`w-full rounded-2xl border-2 p-3.5 text-[15px] font-mono outline-none
            ${checked ? (correct ? "border-correct bg-correctsoft" : "border-wrong bg-wrongsoft") : "border-line bg-card focus:border-teal"}`}
        />
      )}

      {checked && (
        <div className="anim-slide rounded-2xl border border-line bg-card p-3.5">
          <div className={`font-display text-[16px] font-extrabold ${correct ? "text-correct" : "text-wrong"}`}>
            {correct ? "Correct" : "Not quite"}
          </div>
          {!correct && (
            <div className="mt-1 text-[13px]">
              The paper&apos;s answer: <b>{q.answer}</b>
            </div>
          )}
          {(solutionHtml || q.explanation) && (
            <details className="mt-2" open={!correct}>
              <summary className="cursor-pointer text-[12px] font-bold text-teal">
                {correct ? "see the working" : "why"}
              </summary>
              {solutionHtml ? (
                // Pre-rendered on the server from markdown + LaTeX. Never
                // truncated: a worked solution cut off mid-step is worse than
                // no solution at all.
                <div
                  className="prose-solution mt-2 text-[12.5px] leading-relaxed text-[#4C5553]"
                  dangerouslySetInnerHTML={{ __html: solutionHtml }}
                />
              ) : (
                <div className="mt-2 whitespace-pre-wrap text-[12.5px] leading-relaxed text-[#4C5553]">
                  {q.explanation}
                </div>
              )}
            </details>
          )}
          {!q.hasKey && (
            <div className="mt-2 rounded-lg bg-goldsoft px-2 py-1 text-[11px] text-golddeep">
              ⚠️ this question carries no key in the original paper
            </div>
          )}
        </div>
      )}

      {!checked ? (
        <button
          onClick={check}
          disabled={isChoice ? picked.size === 0 : text.trim() === ""}
          className="press key-teal w-full rounded-2xl bg-teal p-4 text-[15px] font-bold text-white disabled:opacity-40"
        >
          Check · +{tries === 0 ? XP.correctFirstTry : XP.correctRetry} ◆
        </button>
      ) : correct ? (
        <button
          onClick={() => onDone(true)}
          className="press key-teal w-full rounded-2xl bg-teal p-4 text-[15px] font-bold text-white"
        >
          Continue
        </button>
      ) : (
        <div className="flex gap-2">
          <button onClick={retry} className="press key-line flex-1 rounded-2xl border-2 border-line bg-card p-4 text-[15px] font-bold">
            Try again
          </button>
          <button
            onClick={() => onDone(false)}
            className="press key-teal flex-1 rounded-2xl bg-teal p-4 text-[15px] font-bold text-white"
          >
            Move on
          </button>
        </div>
      )}
    </div>
  );
}
