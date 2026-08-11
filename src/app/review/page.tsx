import { allLessons } from "@/lib/content";
import { ReviewScreen } from "@/components/ReviewScreen";

export default function ReviewPage() {
  // One review entry per concept, with the pool of questions that can test it.
  const byConcept = new Map<
    string,
    { concept: string; title: string; week: number; exam: string; questionIds: string[] }
  >();

  for (const l of allLessons()) {
    const key = l.concept ?? l.id;
    const prev = byConcept.get(key);
    if (prev) prev.questionIds.push(...l.questionIds);
    else
      byConcept.set(key, {
        concept: key,
        title: l.title,
        week: l.week,
        exam: l.exam,
        questionIds: [...l.questionIds],
      });
  }

  return <ReviewScreen concepts={[...byConcept.values()]} />;
}
