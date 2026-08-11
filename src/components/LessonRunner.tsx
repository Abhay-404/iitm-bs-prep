"use client";

import Link from "next/link";
import { useState } from "react";
import type { Lesson } from "@/lib/types";
import { QuestionCard } from "./QuestionCard";
import { useProgress, XP } from "@/lib/store";

/** A lesson is: read the teaching cards, then answer its questions.
 *  Teaching first, practice immediately — never a wall of theory. */
export function LessonRunner({
  lesson,
  teaching,
}: {
  lesson: Lesson;
  teaching: React.ReactNode;
}) {
  const [stage, setStage] = useState<"teach" | "quiz" | "done">("teach");
  const [i, setI] = useState(0);
  const [right, setRight] = useState(0);
  const completeLesson = useProgress((s) => s.completeLesson);

  const qs = lesson.questions;
  const pct = stage === "teach" ? 6 : stage === "done" ? 100 : Math.round(((i + 1) / Math.max(qs.length, 1)) * 94) + 6;

  function next(correct: boolean) {
    if (correct) setRight((r) => r + 1);
    if (i + 1 < qs.length) setI(i + 1);
    else {
      completeLesson(lesson.id);
      setStage("done");
    }
  }

  return (
    <>
      <div className="mb-4 h-3 overflow-hidden rounded-full bg-line">
        <div
          className="relative h-full rounded-full bg-gradient-to-r from-teal to-[#1CAB9E] transition-[width] duration-300"
          style={{ width: `${pct}%` }}
        >
          <span className="anim-shimmer absolute inset-0 bg-[linear-gradient(110deg,transparent_30%,rgba(255,255,255,.5)_50%,transparent_70%)]" />
        </div>
      </div>

      {stage === "teach" && (
        <div className="flex flex-col gap-3.5 pb-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[.13em] text-teal">
              {lesson.exam} · week {lesson.week}
              {lesson.marksPerSitting ? ` · ${lesson.marksPerSitting} mk/paper` : ""}
              {lesson.recurs ? ` · seen ${lesson.recurs}` : ""}
            </div>
            <h1 className="font-display text-[23px] font-extrabold leading-tight">{lesson.title}</h1>
          </div>
          {teaching}
          <button
            onClick={() => setStage("quiz")}
            className="press key-teal mt-1 w-full rounded-2xl bg-teal p-4 text-[15px] font-bold text-white"
          >
            Practise · {qs.length} question{qs.length === 1 ? "" : "s"}
          </button>
        </div>
      )}

      {stage === "quiz" && qs.length > 0 && (
        <div className="pb-4">
          <QuestionCard key={qs[i].id + i} q={qs[i]} index={i} total={qs.length} onDone={next} />
        </div>
      )}

      {stage === "quiz" && qs.length === 0 && (
        <div className="rounded-2xl border border-line bg-card p-5 text-center text-sm">
          No questions wired to this lesson yet.
          <Link href="/" className="mt-3 block font-bold text-teal">
            back to the path
          </Link>
        </div>
      )}

      {stage === "done" && (
        <div className="anim-pop flex flex-col items-center gap-3 py-8 text-center">
          <div className="text-[64px]">{right === qs.length ? "🏆" : "✅"}</div>
          <h2 className="font-display text-[24px] font-extrabold">
            {right === qs.length ? "Perfect run" : "Lesson complete"}
          </h2>
          <p className="text-sm text-muted">
            {right} of {qs.length} right · +{XP.lessonComplete} ◆ bonus
          </p>
          <div className="mt-2 w-full rounded-2xl border border-line bg-card p-4 text-left text-[12.5px] leading-relaxed">
            <b className="text-teal">What happens next.</b> These questions are now
            scheduled for review. You will see this concept again in a day or two —
            with a <i>different</i> question from the same idea, and the options in a
            different order.
          </div>
          <Link
            href="/"
            className="press key-teal mt-2 w-full rounded-2xl bg-teal p-4 text-[15px] font-bold text-white"
          >
            Back to the path
          </Link>
        </div>
      )}
    </>
  );
}
