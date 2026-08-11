"use client";

import { ComingLate } from "@/components/ComingLate";
import { Shell, TopBar, useHydrated } from "@/components/Shell";
import { useProgress } from "@/lib/store";

// Placeholder cohort until auth + a real backend land. The student's own row is
// live from their XP so the ranking actually moves as they study.
const COHORT = [
  { name: "Ananya", detail: "Quiz-2 · week 7", pts: 2110, grad: "from-[#3E6FB0] to-[#6FA1DC]" },
  { name: "Rahul", detail: "Quiz-1 · week 5", pts: 1870, grad: "from-[#27A56A] to-[#5FC694]" },
  { name: "Sneha", detail: "Quiz-1 · week 4", pts: 1210, grad: "from-[#8858C8] to-[#B08AE6]" },
  { name: "Vikram", detail: "End-Term · week 9", pts: 980, grad: "from-[#C07B2E] to-[#E0A85E]" },
];

export default function LeaguePage() {
  const xp = useProgress((s) => s.xp);
  const ready = useHydrated();
  const you = { name: "Dexter", detail: "Quiz-1 · week 5", pts: ready ? xp : 0, you: true, grad: "" };

  const rows = [...COHORT.map((c) => ({ ...c, you: false })), you].sort((a, b) => b.pts - a.pts);

  return (
    <Shell>
      <TopBar hello="league" name="Peacock League" />

      <ComingLate
        emoji="🦚"
        line="The league is running fashionably late"
        sub="The peacocks are still in makeup and the trophies are stuck in customs. Go earn XP — it WILL count when they strut in."
      >
      <div className="mb-3 text-center">
        <div
          className="mx-auto mb-2 grid h-[70px] w-16 place-items-center bg-gradient-to-b from-teal to-[#1CAB9E] text-[28px] shadow-[0_6px_14px_rgba(14,124,116,.45)]"
          style={{ clipPath: "polygon(50% 0,100% 18%,100% 62%,50% 100%,0 62%,0 18%)" }}
        >
          🦚
        </div>
        <h3 className="font-display text-[19px] font-extrabold">Peacock League</h3>
        <small className="text-[11.5px] text-muted">top 3 promote · resets Sunday night</small>
      </div>

      <div className="mb-3 overflow-hidden rounded-[20px] border border-line bg-card">
        {rows.map((r, i) => (
          <div key={r.name}>
            <div
              className={`flex items-center gap-3 border-b border-paper px-3.5 py-3 ${
                r.you ? "bg-tealsoft" : ""
              }`}
            >
              <span className="w-4 font-mono text-[12px] font-bold text-muted">{i + 1}</span>
              <div
                className={`grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br text-[12px] font-bold text-white ${
                  r.you ? "from-teal to-[#31A79C]" : r.grad
                }`}
              >
                {r.name[0]}
              </div>
              <div className="flex-1 text-[13px] font-bold">
                {r.name}
                {r.you && <span className="text-teal"> · you</span>}
                <small className="block text-[10.5px] font-medium text-muted">{r.detail}</small>
              </div>
              <span className="font-mono text-[12px] font-bold text-teal">
                {r.pts.toLocaleString("en-IN")} ◆
              </span>
            </div>
            {i === 2 && (
              <div className="flex items-center gap-2 bg-correctsoft px-3.5 py-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wide text-correct">
                ▲ promotion zone ends here
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="mb-4 rounded-[20px] bg-ink p-4 text-white">
        <h4 className="mb-2.5 flex items-center gap-2 text-[13px] font-bold">◆ Spend your points</h4>
        {[
          { t: "Unlock the next track early", s: "jump ahead of schedule", c: 500 },
          { t: "Streak shield", s: "one missed day, forgiven", c: 300 },
          { t: "Skip-test a lesson", s: "pass the test, skip the grind", c: 800 },
        ].map((s) => (
          <div
            key={s.t}
            className="flex items-center justify-between gap-2.5 border-t border-white/10 py-2 text-[12.5px]"
          >
            <div>
              {s.t}
              <small className="mt-0.5 block text-[10.5px] text-white/55">{s.s}</small>
            </div>
            <span
              className={`key-gold shrink-0 rounded-full bg-gold px-2.5 py-1 font-mono text-[11px] font-bold text-ink ${
                ready && xp >= s.c ? "" : "opacity-45"
              }`}
            >
              {s.c} ◆
            </span>
          </div>
        ))}
      </div>
      </ComingLate>
    </Shell>
  );
}
