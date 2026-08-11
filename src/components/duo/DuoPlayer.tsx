"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { DuoLesson, Slide } from "@/lib/duo";
import { isPyq } from "@/lib/duo";
import { useProgress, XP } from "@/lib/store";
import { DText } from "./DText";
import {
  Annotate, Build, Chunks, Classify, Compare, Contrast, Guess, Order,
  Story, TableFill, Taps, Worked, type Settle,
} from "./widgets";
import { Match, Mcq, Msq, Numeric, Shorttext, Tf } from "./exam";
import { Graph } from "./Graph";

const SPEED_SECONDS = 25;

interface QItem {
  s: Slide | { t: "intro" };
  mixed?: boolean;
  retry?: boolean;
}

interface SolutionMeta {
  html: string;
  marks: number;
  /** the paper's figures for this question, served from public/duo-assets */
  images?: string[];
}

export function DuoPlayer({
  lesson,
  solutions,
  boss = false,
}: {
  lesson: DuoLesson;
  /** qid -> server-rendered worked solution (markdown+KaTeX → HTML) */
  solutions: Record<string, SolutionMeta>;
  /** boss run: no hints, no Diya lifeline — exam conditions; bigger XP */
  boss?: boolean;
}) {
  // intro first, then the authored slides; a small mixed round replays two
  // PYQs at the end so the lesson closes on retrieval, not on the last topic
  const [queue, setQueue] = useState<QItem[]>(() => {
    const base: QItem[] = [{ s: { t: "intro" } }, ...lesson.slides.map((s) => ({ s }))];
    const pyqIdx = base.map((q, i) => (q.s.t !== "intro" && isPyq(q.s as Slide) ? i : -1)).filter((i) => i >= 0);
    if (pyqIdx.length >= 4) {
      base.push({ ...base[pyqIdx[1]], mixed: true });
      base.push({ ...base[pyqIdx[pyqIdx.length - 2]], mixed: true });
    }
    return base;
  });
  const [idx, setIdx] = useState(0);
  const [pts, setPts] = useState(0);
  const [asked, setAsked] = useState(0);
  const [right, setRight] = useState(0);
  const [sheet, setSheet] = useState<{ ok: boolean; neutral?: boolean; correctDisplay?: string } | null>(null);
  const [whyPick, setWhyPick] = useState<number | null>(null);
  const [term, setTerm] = useState<string | null>(null);
  const [hintsShown, setHintsShown] = useState(0);
  const [speedMode, setSpeedMode] = useState<"timed" | "relaxed" | null>(null);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const settled = useRef(false);
  /** queue indexes that already awarded XP — stepping back and re-answering
   *  a slide must never farm points */
  const scored = useRef(new Set<number>());

  const award = useProgress((s) => s.award);
  const completeLesson = useProgress((s) => s.completeLesson);
  const recordAnswer = useProgress((s) => s.recordAnswer);
  const touchDay = useProgress((s) => s.touchDay);

  const item = queue[idx];
  const done = idx >= queue.length;
  const slide = item?.s as Slide | undefined;
  const pyq = !!slide && slide.t !== ("intro" as never) && isPyq(slide);
  const timed = pyq && (slide as { speed?: boolean }).speed && speedMode === "timed";

  /* ------------ speed countdown ------------ */
  useEffect(() => {
    if (!timed || sheet) { setTimeLeft(null); return; }
    setTimeLeft(SPEED_SECONDS);
    const t0 = Date.now();
    const iv = setInterval(() => {
      const left = SPEED_SECONDS - (Date.now() - t0) / 1000;
      if (left <= 0) {
        clearInterval(iv);
        if (!settled.current) settle({ ok: false, correctDisplay: answerOf(slide!) });
      } else setTimeLeft(left);
    }, 100);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, timed]);

  function answerOf(s: Slide): string {
    switch (s.t) {
      case "mcq": return s.opts[s.ans];
      case "msq": return s.ans.map((i) => s.opts[i]).join(" · ");
      case "numeric": return String(s.ans);
      case "tf": return s.ans ? "True" : "False";
      case "shorttext": return s.ans;
      default: return "";
    }
  }

  const settle: Settle = (r) => {
    if (settled.current) return;
    settled.current = true;
    touchDay();
    if (pyq && slide) {
      for (const q of (slide as { qids: string[] }).qids) recordAnswer(q, r.ok);
      if (!r.neutral && !scored.current.has(idx)) {
        scored.current.add(idx);
        setAsked((a) => a + 1);
        if (r.ok) {
          setRight((x) => x + 1);
          const gain = item.retry ? XP.correctRetry : XP.correctFirstTry;
          setPts((p) => p + gain);
          award(gain);
        }
      }
    }
    setSheet(r);
  };

  function advance() {
    // a missed real question comes back once at the end of the queue
    if (sheet && !sheet.ok && !sheet.neutral && pyq && !item.retry && !item.mixed)
      setQueue((q) => [...q, { s: slide!, retry: true }]);
    setSheet(null);
    setWhyPick(null);
    setTerm(null);
    setHintsShown(0);
    settled.current = false;
    const next = idx + 1;
    setIdx(next);
    if (next >= queue.length) {
      // boss runs pay the reserved boss bounty (once); completeLesson dedupes
      const firstClear = !useProgress.getState().completedLessons.includes(lesson.id);
      completeLesson(lesson.id);
      if (boss && firstClear) award(XP.boss - XP.lessonComplete);
    }
  }

  function goBack() {
    if (idx === 0 || sheet) return;
    setTerm(null);
    setHintsShown(0);
    settled.current = false;
    setIdx(idx - 1);
  }

  /* ------------ end screen ------------ */
  if (done) {
    const perfect = asked > 0 && right === asked;
    return (
      <div className="anim-pop flex flex-1 flex-col items-center justify-center gap-3 pb-8 text-center">
        <div className="text-[64px]">{perfect ? "🏆" : "✅"}</div>
        <h2 className="font-display text-[26px] font-extrabold">{perfect ? "Perfect run" : "Lesson done"}</h2>
        <p className="text-sm text-muted">
          {right} of {asked} real questions right · +{pts + XP.lessonComplete} ◆
        </p>
        <Link href="/" className="press key-teal mt-3 w-full rounded-2xl bg-teal p-4 text-[15px] font-bold text-white">
          Back to the path
        </Link>
      </div>
    );
  }

  const hints = (slide as { hints?: string[] })?.hints;
  const gloss = term ? lesson.gloss[term] : null;
  const why = slide?.t === "mcq" ? slide.why : undefined;
  const whyPending = !!(sheet?.ok && why && whyPick === null);
  const solution = pyq ? solutions[(slide as { qids: string[] }).qids[0]] : undefined;

  // Every "ask Diya" link carries the exact slide and question so the model
  // gets full context — resolved server-side, never shown in the chat.
  const slideIdx = slide ? lesson.slides.indexOf(slide) : -1;
  const askCtx =
    `lesson=${lesson.id}` +
    (slideIdx >= 0 ? `&slide=${slideIdx}` : "") +
    (pyq ? `&qid=${encodeURIComponent((slide as { qids: string[] }).qids[0])}` : "");

  return (
    <>
      {/* hud */}
      <div className="mb-4 flex items-center gap-2.5">
        <Link href="/" className="text-[18px] leading-none text-muted">✕</Link>
        <button
          onClick={goBack}
          disabled={idx === 0 || !!sheet}
          aria-label="Previous slide"
          className="press grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line bg-card text-[13px] font-bold text-muted disabled:opacity-25"
        >
          ←
        </button>
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-gradient-to-r from-teal to-[#1CAB9E] transition-[width] duration-300"
            style={{ width: `${Math.max(4, Math.round((100 * idx) / queue.length))}%` }}
          />
        </div>
        <span className="font-mono text-[11px] font-bold text-muted">+{pts} ◆</span>
      </div>

      {/* speed countdown */}
      {timed && timeLeft !== null && (
        <div className="mb-3 h-2 overflow-hidden rounded-full bg-line">
          <div
            className={`h-full rounded-full ${timeLeft < 6 ? "bg-wrong" : "bg-gold"}`}
            style={{ width: `${(100 * timeLeft) / SPEED_SECONDS}%` }}
          />
        </div>
      )}

      <div key={idx} className="anim-pop flex flex-1 flex-col pb-4">
        {item.s.t === "intro" ? (
          <IntroSlide lesson={lesson} onTerm={setTerm} onStart={advance} />
        ) : slide!.t === "speedintro" ? (
          <SpeedIntro onPick={(m) => { setSpeedMode(m); advance(); }} />
        ) : (
          <>
            <BadgeRow item={item} slide={slide!} />
            <ScenarioBox lesson={lesson} slide={slide!} onTerm={setTerm} />
            <SlideFigures slide={slide!} solution={solution} />
            <SlideWidget slide={slide!} settle={settle} onDone={advance} onTerm={setTerm} />
          </>
        )}

        {/* hint ladder + the always-there Diya lifeline — never in a boss fight */}
        {!boss && !sheet && item.s.t !== "intro" && (
          <div className="mt-3">
            <div className="flex flex-wrap items-center gap-2">
              {hints && hintsShown < hints.length && (
                <button className="press rounded-full border border-line bg-card px-3.5 py-1.5 text-[12px] font-bold text-muted" onClick={() => setHintsShown(hintsShown + 1)}>
                  💡 hint
                </button>
              )}
              <Link
                href={`/ask?${askCtx}&q=${encodeURIComponent("This looks hard. Teach it to me simply — one small step at a time, and check me with tiny questions as we go.")}`}
                className="press rounded-full border border-[#C9E2DF] bg-tealsoft px-3.5 py-1.5 text-[12px] font-bold text-teal"
              >
                🙋 looks hard? ask Diya
              </Link>
            </div>
            {hints?.slice(0, hintsShown).map((h, i) => (
              <div key={i} className="anim-pop mt-2 rounded-2xl border border-line bg-card p-3 text-[13px] leading-relaxed">
                <DText text={h} onTerm={setTerm} />
              </div>
            ))}
          </div>
        )}

        {/* glossary popup */}
        {gloss && (
          <div className="anim-slide mt-3 rounded-2xl border border-line bg-card p-3 text-[12.5px] leading-relaxed">
            <b className="text-teal">{gloss[0]}</b>
            <div className="mt-0.5">{gloss[1]}</div>
            <Link href={`/ask?${askCtx}&q=${encodeURIComponent(`Explain "${term}" simply.`)}`} className="mt-1 block font-bold text-teal">
              still confused? ask Diya →
            </Link>
          </div>
        )}

        {/* feedback sheet */}
        {sheet && (
          <div className={`anim-slide mt-4 rounded-[20px] border-2 p-4 ${sheet.ok ? "border-correct bg-correctsoft" : sheet.neutral ? "border-line bg-card" : "border-wrong bg-wrongsoft"}`}>
            <div className={`font-display text-[16px] font-extrabold ${sheet.ok ? "text-correct" : sheet.neutral ? "text-ink" : "text-wrong"}`}>
              {sheet.ok ? "Correct!" : sheet.neutral ? "No pressure — here's the idea" : "Not quite"}
            </div>
            {!sheet.ok && sheet.correctDisplay && (
              <div className="mt-1 text-[13.5px] font-bold">
                Answer: <DText text={sheet.correctDisplay} onTerm={setTerm} />
              </div>
            )}

            {/* self-explain second tap, only after a correct answer */}
            {why && sheet.ok && (
              <div className="mt-2.5">
                <div className="text-[13.5px] font-bold"><DText text={why.q} onTerm={setTerm} /></div>
                <div className="mt-2 flex flex-col gap-2">
                  {why.opts.map((o, i) => (
                    <button key={i} disabled={whyPick !== null}
                      className={`press rounded-xl border-2 bg-card p-2.5 text-left text-[13px] font-medium
                        ${whyPick !== null ? (i === why.ans ? "border-correct" : i === whyPick ? "border-wrong" : "border-line opacity-50") : "border-line"}`}
                      onClick={() => setWhyPick(i)}>
                      <DText text={o} onTerm={setTerm} />
                    </button>
                  ))}
                </div>
                {whyPick !== null && (
                  <div className="mt-2 text-[13px] font-semibold"><DText text={why.txt} onTerm={setTerm} /></div>
                )}
              </div>
            )}

            {(slide as { expl?: string })?.expl && (!why || !sheet.ok || whyPick !== null) && (
              <p className="mt-2 text-[13.5px] leading-relaxed">
                <DText text={(slide as { expl: string }).expl} onTerm={setTerm} />
              </p>
            )}

            {/* the escalation that exists only on real past questions */}
            {solution?.html && (
              <details className="mt-2.5">
                <summary className="cursor-pointer text-[12.5px] font-bold text-teal">see the full worked solution</summary>
                <div className="prose-solution mt-2 max-h-[300px] overflow-y-auto rounded-xl bg-card p-3 text-[12.5px] leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: solution.html }} />
                <Link href={`/ask?${askCtx}&q=${encodeURIComponent("I read the solution and I still don't get it. Where am I going wrong?")}`}
                  className="mt-2 block text-[12.5px] font-bold text-teal">
                  still confused? ask Diya →
                </Link>
              </details>
            )}

            <button
              className="press key-teal mt-3 w-full rounded-2xl bg-teal p-3.5 text-[15px] font-bold text-white disabled:opacity-40"
              disabled={whyPending}
              onClick={advance}
            >
              Continue
            </button>
          </div>
        )}
      </div>
    </>
  );
}

/* ---------------- static sub-screens ---------------- */

function IntroSlide({ lesson, onTerm, onStart }: { lesson: DuoLesson; onTerm: (t: string) => void; onStart: () => void }) {
  return (
    <div className="flex flex-1 flex-col justify-center gap-4 pb-6 text-center">
      <div className="text-[44px]">{lesson.glyph}</div>
      <h1 className="font-display text-[24px] font-extrabold leading-tight">{lesson.title}</h1>
      <p className="text-[13px] text-muted">{lesson.sub}</p>
      <p className="font-mono text-[11px] font-bold uppercase tracking-[.12em] text-teal">{lesson.marks}</p>
      <div className="flex flex-wrap justify-center gap-2">
        {lesson.terms.map((t) => (
          <button key={t} className="press rounded-full border border-line bg-card px-3 py-1.5 text-[12px] font-semibold" onClick={() => onTerm(t)}>
            {t}
          </button>
        ))}
      </div>
      <p className="text-[11.5px] text-muted">tap a word to see what it means — you&apos;ll meet them all inside</p>
      <button className="press key-teal mt-2 w-full rounded-2xl bg-teal p-4 text-[15px] font-bold text-white" onClick={onStart}>
        Start
      </button>
    </div>
  );
}

function SpeedIntro({ onPick }: { onPick: (m: "timed" | "relaxed") => void }) {
  return (
    <div className="flex flex-1 flex-col justify-center gap-3 pb-6 text-center">
      <div className="text-[44px]">⚡</div>
      <h2 className="font-display text-[22px] font-extrabold">Speed round</h2>
      <p className="text-[13.5px] leading-relaxed text-muted">
        Same recipe, different papers&apos; numbers. On the exam this is reflex — want the clock?
      </p>
      <button className="press key-teal w-full rounded-2xl bg-teal p-4 text-[15px] font-bold text-white" onClick={() => onPick("timed")}>
        ⏱ Timed — {SPEED_SECONDS}s each
      </button>
      <button className="press key-line w-full rounded-2xl border-2 border-line bg-card p-4 text-[15px] font-bold" onClick={() => onPick("relaxed")}>
        Relaxed — no clock
      </button>
    </div>
  );
}

function BadgeRow({ item, slide }: { item: QItem; slide: Slide }) {
  if (!isPyq(slide)) return null;
  return (
    <div className="mb-2.5 flex flex-wrap gap-1.5">
      {item.mixed && <span className="rounded-full border border-teal/30 bg-tealsoft px-2.5 py-1 font-mono text-[9.5px] font-bold text-teal">⚡ mixed round — still remember?</span>}
      {item.retry && <span className="rounded-full border border-gold bg-goldsoft px-2.5 py-1 font-mono text-[9.5px] font-bold text-golddeep">let&apos;s try that again</span>}
      {slide.badges.map((b, i) => (
        <span key={i} className="rounded-full border border-line bg-paper px-2.5 py-1 font-mono text-[9.5px] font-bold text-muted">
          PYQ · {b}
        </span>
      ))}
    </div>
  );
}

/** The paper's figures. A slide's own `img` (teaching widgets) plus the bank
 *  figures attached to a PYQ's question — search trees, grids, game boards.
 *  For AI-Search most questions cannot be answered without these. */
function SlideFigures({ slide, solution }: { slide: Slide; solution?: SolutionMeta }) {
  const own = (slide as { img?: string }).img;
  const g = (slide as { graph?: import("@/lib/duo").DuoGraph }).graph;
  const bank = solution?.images ?? [];
  const all = [...(own ? [own] : []), ...bank];
  if (!all.length && !g) return null;
  return (
    <div className="mb-3 flex flex-col gap-2">
      {g && <Graph g={g} />}
      {all.map((src) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={src}
          src={src}
          alt="question figure"
          className="w-full rounded-2xl border border-line bg-white"
        />
      ))}
    </div>
  );
}

function ScenarioBox({ lesson, slide, onTerm }: { lesson: DuoLesson; slide: Slide; onTerm: (t: string) => void }) {
  const key = (slide as { scenario?: string }).scenario;
  const text = key ? lesson.scenarios?.[key] : undefined;
  const [open, setOpen] = useState(true);
  // collapse long stems once read: a second question on the same story
  // shouldn't cost a full re-scroll
  useEffect(() => setOpen(true), [key]);
  if (!text) return null;
  return (
    <div className="mb-3 rounded-2xl border border-line bg-card">
      <button className="flex w-full items-center justify-between px-3.5 py-2.5 text-left font-mono text-[10px] font-bold uppercase tracking-[.12em] text-muted" onClick={() => setOpen(!open)}>
        the setup <span>{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <p className="whitespace-pre-line px-3.5 pb-3 text-[13px] leading-relaxed">
          <DText text={text} onTerm={onTerm} />
        </p>
      )}
    </div>
  );
}

function SlideWidget({ slide, settle, onDone, onTerm }: { slide: Slide; settle: Settle; onDone: () => void; onTerm: (t: string) => void }) {
  switch (slide.t) {
    case "story": return <Story s={slide} onDone={onDone} onTerm={onTerm} />;
    case "taps": return <Taps s={slide} settle={settle} onTerm={onTerm} />;
    case "contrast": return <Contrast s={slide} settle={settle} onTerm={onTerm} />;
    case "classify": return <Classify s={slide} settle={settle} onTerm={onTerm} />;
    case "chunks": return <Chunks s={slide} settle={settle} onTerm={onTerm} />;
    case "build": return <Build s={slide} settle={settle} onTerm={onTerm} />;
    case "order": return <Order s={slide} settle={settle} onTerm={onTerm} />;
    case "worked": return <Worked s={slide} onDone={onDone} onTerm={onTerm} />;
    case "tablefill": return <TableFill s={slide} settle={settle} onTerm={onTerm} />;
    case "annotate": return <Annotate s={slide} settle={settle} onTerm={onTerm} />;
    case "guess": return <Guess s={slide} settle={settle} onTerm={onTerm} />;
    case "compare": return <Compare s={slide} settle={settle} onTerm={onTerm} />;
    case "mcq": return <Mcq s={slide} settle={settle} onTerm={onTerm} />;
    case "msq": return <Msq s={slide} settle={settle} onTerm={onTerm} />;
    case "numeric": return <Numeric s={slide} settle={settle} onTerm={onTerm} />;
    case "tf": return <Tf s={slide} settle={settle} onTerm={onTerm} />;
    case "shorttext": return <Shorttext s={slide} settle={settle} onTerm={onTerm} />;
    case "match": return <Match s={slide} settle={settle} onTerm={onTerm} />;
    default:
      // an unknown type must never trap the student — skip is always available
      return (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <div className="text-[36px]">🧩</div>
          <p className="text-[13px] text-muted">This exercise type isn&apos;t supported yet.</p>
          <button className="press key-teal w-full rounded-2xl bg-teal p-3.5 text-[15px] font-bold text-white" onClick={onDone}>
            Skip this one
          </button>
        </div>
      );
  }
}
