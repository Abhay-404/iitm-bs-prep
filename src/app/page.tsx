import { hasBoss, lessonsFor, SUBJECTS, trackStats } from "@/lib/content";
import { LearnPath } from "@/components/LearnPath";

export default function Home() {
  const subjects = SUBJECTS.map(({ slug, title, glyph }) => ({
    slug,
    title,
    glyph,
    tracks: (["Quiz-1", "Quiz-2", "End-Term"] as const).map((exam) => ({
      ...trackStats(exam, slug),
      hasBoss: hasBoss(exam, slug),
      lessons: lessonsFor(exam, slug).map((l) => ({
        id: l.id,
        title: l.title,
        week: l.week,
        order: l.order,
        marksPerSitting: l.marksPerSitting ?? null,
        recurs: l.recurs ?? null,
        questionCount: l.questions.length,
      })),
    })),
  }));

  return <LearnPath subjects={subjects} />;
}
