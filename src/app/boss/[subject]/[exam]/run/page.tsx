import { notFound } from "next/navigation";
import { SUBJECTS, allQuestions, bossRunFor, hasBoss, type SubjectSlug } from "@/lib/content";
import type { ExamCategory } from "@/lib/types";
import { duoQids } from "@/lib/duo";
import { renderMarkdown } from "@/lib/markdown";
import { DuoPlayer } from "@/components/duo/DuoPlayer";
import { Shell } from "@/components/Shell";

const EXAMS: Record<string, ExamCategory> = {
  "quiz-1": "Quiz-1",
  "quiz-2": "Quiz-2",
  "end-term": "End-Term",
};

export function generateStaticParams() {
  const out: { subject: string; exam: string }[] = [];
  for (const { slug } of SUBJECTS)
    for (const [dir, exam] of Object.entries(EXAMS))
      if (hasBoss(exam, slug)) out.push({ subject: slug, exam: dir });
  return out;
}

export default async function BossRunPage({ params }: { params: Promise<{ subject: string; exam: string }> }) {
  const { subject, exam } = await params;
  const examCat = EXAMS[exam];
  const slug = SUBJECTS.find((s) => s.slug === subject)?.slug as SubjectSlug | undefined;
  if (!examCat || !slug) notFound();
  const run = bossRunFor(examCat, slug);
  if (!run) notFound();

  const bank = allQuestions();
  const solutions: Record<string, { html: string; marks: number; images?: string[] }> = {};
  for (const qid of duoQids(run)) {
    const q = bank.get(qid);
    if (q)
      solutions[qid] = {
        html: q.explanation ? renderMarkdown(q.explanation) : "",
        marks: q.marks ?? 1,
        images: q.images ?? [],
      };
  }

  return (
    <Shell nav={false}>
      <DuoPlayer lesson={run} solutions={solutions} boss />
    </Shell>
  );
}
