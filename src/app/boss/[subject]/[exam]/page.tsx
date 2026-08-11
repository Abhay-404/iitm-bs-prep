import Link from "next/link";
import { notFound } from "next/navigation";
import { SUBJECTS, bossSheetFor, hasBoss, type SubjectSlug } from "@/lib/content";
import type { ExamCategory } from "@/lib/types";
import { Shell } from "@/components/Shell";
import { DText } from "@/components/duo/DText";

const EXAMS: Record<string, ExamCategory> = {
  "quiz-1": "Quiz-1",
  "quiz-2": "Quiz-2",
  "end-term": "End-Term",
};

/** Chip styling per sheet-item kind — traps read red, conventions gold. */
const KIND: Record<string, { label: string; cls: string }> = {
  formula: { label: "formula", cls: "bg-tealsoft text-teal" },
  recipe: { label: "recipe", cls: "bg-[#E8F0FB] text-[#2B6CB0]" },
  trap: { label: "trap", cls: "bg-wrongsoft text-wrong" },
  convention: { label: "flips!", cls: "bg-goldsoft text-golddeep" },
  anchor: { label: "anchor", cls: "bg-[#F0EAFB] text-[#6B46C1]" },
};

export function generateStaticParams() {
  const out: { subject: string; exam: string }[] = [];
  for (const { slug } of SUBJECTS)
    for (const [dir, exam] of Object.entries(EXAMS))
      if (hasBoss(exam, slug)) out.push({ subject: slug, exam: dir });
  return out;
}

export default async function BossPage({ params }: { params: Promise<{ subject: string; exam: string }> }) {
  const { subject, exam } = await params;
  const examCat = EXAMS[exam];
  const slug = SUBJECTS.find((s) => s.slug === subject)?.slug as SubjectSlug | undefined;
  if (!examCat || !slug) notFound();
  const sheet = bossSheetFor(examCat, slug);
  if (!sheet) notFound();

  return (
    <Shell nav={false}>
      <div className="mb-2 flex items-center justify-between">
        <Link href="/" className="text-[13px] font-bold text-muted">← path</Link>
        <span className="rounded-full bg-goldsoft px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[.12em] text-golddeep">
          boss level
        </span>
      </div>

      <div className="key-gold relative mb-3 overflow-hidden rounded-[20px] bg-gradient-to-br from-[#F6A31C] to-[#DE8A00] p-4 text-ink">
        <span className="pointer-events-none absolute -top-4 right-2 text-[84px] opacity-[.18]">🏆</span>
        <div className="font-mono text-[10px] uppercase tracking-[.12em] opacity-70">{examCat} · night-before sheet</div>
        <h1 className="mt-0.5 font-display text-[21px] font-extrabold leading-tight">{sheet.title}</h1>
        {sheet.sub && <div className="mt-1 text-[12px] font-semibold opacity-80">{sheet.sub}</div>}
      </div>

      <div className="flex-1 overflow-y-auto pb-24">
        {sheet.sections.map((sec, i) => (
          <section key={i} className="mb-3.5">
            <h2 className="mb-1.5 font-display text-[15px] font-extrabold">{sec.h}</h2>
            <div className="flex flex-col gap-1.5">
              {sec.items.map((it, j) => {
                const k = KIND[it.k] ?? KIND.formula;
                return (
                  <div key={j} className="flex items-start gap-2 rounded-2xl border border-line bg-card p-2.5">
                    <span className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${k.cls}`}>
                      {k.label}
                    </span>
                    <span className="text-[12.5px] leading-relaxed"><DText text={it.txt} /></span>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <div className="sticky bottom-0 -mx-4 border-t border-line bg-paper px-4 pb-5 pt-3">
        <Link
          href={`/boss/${subject}/${exam}/run`}
          className="press key-gold block w-full rounded-2xl bg-gradient-to-br from-[#F6A31C] to-[#DE8A00] p-3.5 text-center text-[15px] font-extrabold text-ink"
        >
          ⚔️ Start the boss run — no hints, no Diya
        </Link>
      </div>
    </Shell>
  );
}
