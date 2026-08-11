"use client";

import { ComingLate } from "./ComingLate";
import { Shell, TopBar, useHydrated } from "./Shell";
import { isDue, retention, useProgress } from "@/lib/store";

type ConceptRow = {
  concept: string;
  title: string;
  week: number;
  exam: string;
  questionIds: string[];
};

const TONE = {
  fading: { bar: "bg-coral", text: "text-coral", label: "fading" },
  warm: { bar: "bg-gold", text: "text-golddeep", label: "warm" },
  strong: { bar: "bg-correct", text: "text-correct", label: "strong" },
  new: { bar: "bg-line", text: "text-muted", label: "not started" },
} as const;

export function ReviewScreen({ concepts }: { concepts: ConceptRow[] }) {
  const ready = useHydrated();
  const state = useProgress((s) => s.concepts);

  const rows = concepts.map((c) => {
    const st = ready ? state[c.concept] : undefined;
    return { ...c, ret: retention(st), due: isDue(st) };
  });

  const dueRows = rows.filter((r) => r.due);
  const started = rows.filter((r) => r.ret.label !== "new");
  const dueQuestions = dueRows.reduce((a, r) => a + r.questionIds.length, 0);

  const order = { fading: 0, warm: 1, strong: 2, new: 3 } as const;
  const sorted = [...rows].sort((a, b) => order[a.ret.label] - order[b.ret.label]);

  return (
    <Shell>
      <TopBar hello="review" name="Keep it fresh" />

      <ComingLate
        emoji="🐌"
        line="Review is coming… at its own pace"
        sub="Diya is still ironing the flashcards and arguing with the forgetting curve. Your memory is safe with her. Probably."
      >
      <div className="key-coral relative mb-3.5 flex items-center gap-3 overflow-hidden rounded-[20px] bg-gradient-to-br from-coral to-[#FF8A5C] p-4 text-white"
        style={{ boxShadow: "0 4px 0 var(--color-coraldeep)" }}>
        <span className="pointer-events-none absolute -top-6 right-0.5 font-display text-[100px] font-extrabold opacity-[.14]">
          ↻
        </span>
        <div>
          <div className="font-display text-[42px] font-extrabold leading-none">
            {ready ? dueQuestions : 0}
          </div>
          <div className="mt-0.5 text-[12.5px] leading-snug opacity-95">
            questions due today
            <br />
            {dueRows.length} concept{dueRows.length === 1 ? "" : "s"} need a look
          </div>
        </div>
        <button className="press relative ml-auto shrink-0 rounded-full bg-white px-4 py-2.5 text-[12px] font-extrabold text-coral shadow-[0_3px_0_rgba(0,0,0,.18)]">
          REVIEW ▶
        </button>
      </div>

      <div className="mb-2 mt-1.5 font-mono text-[10px] uppercase tracking-[.13em] text-muted">
        Your memory right now
      </div>

      {started.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line bg-card p-5 text-center text-[12.5px] leading-relaxed text-muted">
          Nothing to review yet. Finish a lesson and its concepts appear here,
          fading over time until you refresh them.
        </div>
      )}

      <div className="flex flex-col gap-2">
        {sorted
          .filter((r) => r.ret.label !== "new")
          .map((r) => {
            const tone = TONE[r.ret.label];
            return (
              <div
                key={r.concept}
                className="flex items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3"
              >
                <div className="flex-1">
                  <div className="text-[13.5px] font-bold">{r.title}</div>
                  <div className="mt-0.5 text-[11px] text-muted">
                    {r.exam} · week {r.week} · {r.questionIds.length} PYQs
                  </div>
                </div>
                <div className="w-16">
                  <div className="h-2 overflow-hidden rounded-full bg-line">
                    <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${r.ret.pct}%` }} />
                  </div>
                  <div className={`mt-1 text-right font-mono text-[10px] font-bold ${tone.text}`}>
                    {tone.label}
                  </div>
                </div>
              </div>
            );
          })}
      </div>

      <div className="mb-2 mt-4 font-mono text-[10px] uppercase tracking-[.13em] text-muted">
        Or pick a mode
      </div>
      <div className="mb-4 flex gap-2.5">
        {[
          { i: "⚡", t: "Blitz", s: "10 rapid Qs" },
          { i: "🎯", t: "Weak spots", s: "only what's fading" },
          { i: "📄", t: "Mock paper", s: "timed, exam style" },
        ].map((m) => (
          <button
            key={m.t}
            className="press key-line flex-1 rounded-2xl border border-line bg-card px-2 py-3 text-center text-[11.5px] font-bold"
          >
            <span className="mb-1 block text-[20px]">{m.i}</span>
            {m.t}
            <small className="mt-0.5 block text-[10px] font-medium text-muted">{m.s}</small>
          </button>
        ))}
      </div>
      </ComingLate>
    </Shell>
  );
}
