import Link from "next/link";
import { notFound } from "next/navigation";
import { compileMDX } from "next-mdx-remote/rsc";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { allLessons, allQuestions, duoLessonById, lessonById, stepLessonById } from "@/lib/content";
import { duoQids } from "@/lib/duo";
import { renderMarkdown } from "@/lib/markdown";
import { DuoPlayer } from "@/components/duo/DuoPlayer";
import { LessonRunner } from "@/components/LessonRunner";
import { StepRunner } from "@/components/StepRunner";
import { mdxComponents } from "@/components/mdx";
import { GlossTerm } from "@/components/GlossTerm";
import { Shell } from "@/components/Shell";
import type { GlossaryTerm, Question } from "@/lib/types";

export function generateStaticParams() {
  return allLessons().map((l) => ({ id: l.id }));
}

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const header = (
    <div className="mb-2 flex items-center justify-between">
      <Link href="/" className="text-[13px] font-bold text-muted">
        ← path
      </Link>
      <Link
        href={`/ask?lesson=${id}`}
        className="rounded-full bg-tealsoft px-3 py-1 text-[11.5px] font-bold text-teal"
      >
        ✦ Ask Diya
      </Link>
    </div>
  );

  // Duo lessons (agent-generated, fully interactive) take precedence over all.
  const duo = duoLessonById(id);
  if (duo) {
    const bank = allQuestions();
    // Worked solutions are markdown+LaTeX in the bank; render on the server so
    // the player only ever touches finished HTML.
    const solutions: Record<string, { html: string; marks: number; images?: string[] }> = {};
    for (const qid of duoQids(duo)) {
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
        <DuoPlayer lesson={duo} solutions={solutions} />
      </Shell>
    );
  }

  // New step format takes precedence.
  const step = stepLessonById(id);
  if (step) {
    const bank = allQuestions();
    const needed: Record<string, Question> = {};
    // Explanations are markdown + LaTeX; render them here on the server so the
    // student sees a worked solution rather than raw source.
    const solutions: Record<string, string> = {};
    for (const s of step.steps) {
      if (s.kind === "question") {
        const q = bank.get(s.qid);
        if (q) {
          needed[s.qid] = q;
          if (q.explanation) solutions[s.qid] = renderMarkdown(q.explanation);
        }
      }
    }
    return (
      <Shell nav={false}>
        <StepRunner lesson={step} questions={needed} solutions={solutions} />
      </Shell>
    );
  }

  const lesson = lessonById(id);
  if (!lesson) notFound();

  const glossary = new Map(
    (lesson.glossary ?? []).map((g: GlossaryTerm) => [g.term.toLowerCase(), g.gloss]),
  );

  const components = {
    ...mdxComponents,
    T: ({ children }: { children: React.ReactNode }) => (
      <GlossTerm gloss={glossary.get(String(children).toLowerCase())}>{children}</GlossTerm>
    ),
  };

  const { content: teaching } = await compileMDX({
    source: lesson.body,
    components,
    options: {
      mdxOptions: { remarkPlugins: [remarkMath], rehypePlugins: [rehypeKatex] },
    },
  });

  return (
    <Shell nav={false}>
      {header}
      <LessonRunner lesson={lesson} teaching={teaching} />
    </Shell>
  );
}
