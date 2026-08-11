export type ExamCategory = "Quiz-1" | "Quiz-2" | "End-Term";

export type QuestionType =
  | "mcq" | "msq" | "numeric" | "truefalse" | "tf" | "match" | "order" | "shorttext";

export interface QuestionOption {
  text: string;
  /** The paper's own key. Stored as a flag, never as a letter — three question
   *  pairs in this corpus share a stem with swapped option order, so a stored
   *  letter would be wrong for the twin. */
  correct: boolean;
  hasImage?: boolean;
  /** why a reasonable student picks this wrong option */
  trap?: string;
}

export interface Question {
  id: string;
  subject: string;
  exam: ExamCategory;
  term: string;
  qno?: number | string;
  type: QuestionType;
  marks: number;
  stem: string;
  context?: string | null;
  options: QuestionOption[];
  /** the published answer — always the paper's key */
  answer: string;
  hasKey?: boolean;
  figures?: string[];
  /** figure files served from public/duo-assets/<subject>/ */
  images?: string[];
  explanation: string | null;
  confidence?: string | null;
  source: { paper: string; pdf?: string | null };
  week?: number | null;
  concept?: string | null;
  confusableWith?: string[];
}

export interface GlossaryTerm {
  term: string;
  gloss: string;
}

export interface LessonMeta {
  id: string;
  title: string;
  exam: ExamCategory;
  week: number;
  order: number;
  marksPerSitting?: number;
  recurs?: string;
  concept?: string;
  prereqs?: string[];
  questionIds: string[];
  glossary?: GlossaryTerm[];
}

export interface Lesson extends LessonMeta {
  body: string;
  questions: Question[];
}
