"use client";

import Link from "next/link";
import { useState } from "react";
import { Shell, TopBar, useHydrated } from "./Shell";
import { useProgress } from "@/lib/store";

type LessonCard = {
  id: string;
  title: string;
  week: number;
  order: number;
  marksPerSitting: number | null;
  recurs: string | null;
  questionCount: number;
};

type Track = {
  exam: "Quiz-1" | "Quiz-2" | "End-Term";
  lessonCount: number;
  questionCount: number;
  coveredCount: number;
  marks: number;
  hasBoss: boolean;
  lessons: LessonCard[];
};

type Subject = {
  slug: string;
  title: string;
  glyph: string;
  tracks: Track[];
};

/** The zigzag path. Offsets alternate so it reads as a journey, not a list. */
const OFFSET = [-58, 54, -42, 46, -30, 40, -52, 36, -44, 50, -36, 44];

export function LearnPath({ subjects }: { subjects: Subject[] }) {
  const [subjectSlug, setSubjectSlug] = useState(subjects[0].slug);
  const [tab, setTab] = useState<Track["exam"]>("Quiz-1");
  const subject = subjects.find((s) => s.slug === subjectSlug)!;
  const tracks = subject.tracks;
  const track = tracks.find((t) => t.exam === tab)!;
  const done = useProgress((s) => s.completedLessons);
  const ready = useHydrated();

  const firstUndone = track.lessons.findIndex((l) => !done.includes(l.id));
  const currentIdx = ready ? (firstUndone === -1 ? track.lessons.length : firstUndone) : 0;

  return (
    <Shell>
      <TopBar hello="good evening" name="Dexter" />

      {/* subject switcher */}
      <div className="no-bar -mx-4 mb-2 flex gap-2 overflow-x-auto px-4 pb-1">
        {subjects.map((s) => (
          <button
            key={s.slug}
            onClick={() => setSubjectSlug(s.slug)}
            className={`press flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${
              s.slug === subjectSlug
                ? "key-teal bg-teal text-white"
                : "border border-line bg-card text-muted"
            }`}
          >
            <span>{s.glyph}</span> {s.title}
          </button>
        ))}
      </div>

      <div className="no-bar -mx-4 mb-2.5 flex gap-2 overflow-x-auto px-4 pb-1">
        {tracks.map((t) => (
          <button
            key={t.exam}
            onClick={() => setTab(t.exam)}
            className={`press shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${
              t.exam === tab
                ? "key-ink bg-ink text-white"
                : "border border-line bg-card text-muted"
            }`}
          >
            {t.exam}
          </button>
        ))}
      </div>

      <div className="relative mb-1.5 overflow-hidden rounded-[20px] bg-gradient-to-br from-teal to-[#149A8E] p-4 text-white key-teal">
        <span className="pointer-events-none absolute -top-5 right-3 font-display text-[100px] font-extrabold opacity-[.14]">
          {subject.glyph}
        </span>
        <div className="font-mono text-[10px] uppercase tracking-[.12em] opacity-80">
          {subject.title} · {track.exam}
        </div>
        <h2 className="mt-0.5 font-display text-[20px] font-extrabold tracking-tight">
          {track.lessonCount > 0 ? `${track.lessonCount} lessons` : "coming next"}
        </h2>
        <div className="mt-1 text-[12px] opacity-90">
          {track.questionCount} past questions live here · {track.marks} marks
        </div>
      </div>

      {track.lessons.length === 0 ? (
        <div className="my-6 rounded-[20px] border border-dashed border-line bg-card p-6 text-center">
          <div className="text-[34px]">🚧</div>
          <div className="mt-2 font-display text-[16px] font-extrabold">
            {track.exam} lessons are being written
          </div>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
            All {track.questionCount} of its past questions are already extracted and
            keyed — the teaching for them is next. Quiz-1 is the pilot.
          </p>
        </div>
      ) : (
        <div className="relative flex-1 py-5">
          <span className="absolute left-1/2 top-0 bottom-0 w-[3px] -translate-x-1/2 bg-[repeating-linear-gradient(to_bottom,var(--color-line)_0_8px,transparent_8px_16px)]" />
          {track.lessons.map((l, i) => {
            const isDone = ready && done.includes(l.id);
            const isNow = i === currentIdx;
            return (
              <div
                key={l.id}
                className="relative mb-[30px] flex justify-center"
                style={{ transform: `translateX(${OFFSET[i % OFFSET.length]}px)` }}
              >
                <Link
                  href={`/lesson/${l.id}`}
                  className={`press relative grid h-16 w-16 place-items-center rounded-full border-[3px] font-display text-[18px] font-extrabold
                    ${isDone ? "key-teal border-teal bg-teal text-white" : ""}
                    ${isNow && !isDone ? "anim-pulse border-gold bg-card text-golddeep key-gold" : ""}
                    ${!isDone && !isNow ? "key-line border-line bg-card text-muted" : ""}`}
                >
                  {isDone ? "✓" : l.order}
                  {isNow && !isDone && (
                    <span className="key-gold absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-gold px-3.5 py-1.5 text-[11px] font-extrabold tracking-wide text-ink">
                      START
                    </span>
                  )}
                  {l.questionCount > 0 && (
                    <span className="key-gold absolute -top-2.5 -right-7 rounded-full bg-gold px-2 py-0.5 font-mono text-[9px] font-bold text-ink">
                      PYQ ×{l.questionCount}
                    </span>
                  )}
                  <span className="absolute top-[70px] left-1/2 w-[150px] -translate-x-1/2 text-center text-[11.5px] font-semibold leading-tight text-muted">
                    {l.title}
                  </span>
                </Link>
              </div>
            );
          })}
          <div className="relative mb-9 flex justify-center">
            {track.hasBoss ? (
              <Link
                href={`/boss/${subject.slug}/${track.exam.toLowerCase()}`}
                className="press key-gold relative grid h-[70px] w-[70px] place-items-center rounded-full border-[3px] border-gold bg-gradient-to-br from-[#FFD98A] to-[#F6A31C] text-[26px]"
              >
                🏆
                <span className="absolute top-[74px] left-1/2 w-[170px] -translate-x-1/2 text-center text-[11.5px] font-bold leading-tight text-golddeep">
                  {track.exam} boss level
                  <span className="block text-[10px] font-semibold text-muted">📜 cheat sheet · ⚔️ boss run</span>
                </span>
              </Link>
            ) : (
              <div className="key-line grid h-[70px] w-[70px] place-items-center rounded-full border-[3px] border-dashed border-line bg-card text-[24px]">
                🏆
                <span className="absolute top-[74px] left-1/2 w-[160px] -translate-x-1/2 text-center text-[11.5px] font-semibold text-muted">
                  {track.exam} boss level
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </Shell>
  );
}
