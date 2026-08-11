"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  type Card,
} from "ts-fsrs";

const scheduler = fsrs(generatorParameters({ enable_fuzz: true }));

export const XP = {
  correctFirstTry: 10,
  correctRetry: 4,
  lessonComplete: 25,
  boss: 50,
} as const;

/** One scheduled card per CONCEPT, never per question instance.
 *  Scheduling an instance would let a student pass by recognising the wording;
 *  the concept card forces a fresh question from the pool each time. */
interface ConceptState {
  card: Card;
  lastSeen: string;
  lapses: number;
}

interface Progress {
  xp: number;
  streak: number;
  lastActiveDay: string | null;
  completedLessons: string[];
  concepts: Record<string, ConceptState>;
  /** per-question outcome, only so the UI can show "you got this wrong before" */
  seen: Record<string, { correct: boolean; at: string }>;

  award: (n: number) => void;
  completeLesson: (lessonId: string) => void;
  gradeConcept: (concept: string, correct: boolean, hesitated: boolean) => void;
  recordAnswer: (questionId: string, correct: boolean) => void;
  touchDay: () => void;
  reset: () => void;
}

const today = () => new Date().toISOString().slice(0, 10);

function daysBetween(a: string, b: string) {
  const ms = new Date(b).getTime() - new Date(a).getTime();
  return Math.round(ms / 86_400_000);
}

export const useProgress = create<Progress>()(
  persist(
    (set, get) => ({
      xp: 0,
      streak: 0,
      lastActiveDay: null,
      completedLessons: [],
      concepts: {},
      seen: {},

      award: (n) => set((s) => ({ xp: s.xp + n })),

      completeLesson: (lessonId) =>
        set((s) =>
          s.completedLessons.includes(lessonId)
            ? s
            : {
                completedLessons: [...s.completedLessons, lessonId],
                xp: s.xp + XP.lessonComplete,
              },
        ),

      // Correct+fast grows the interval most; correct+slow still grows but less,
      // because hesitation is a real signal that the concept is not fluent yet.
      gradeConcept: (concept, correct, hesitated) => {
        const now = new Date();
        const prev = get().concepts[concept];
        const card = prev?.card ?? createEmptyCard(now);
        const rating = !correct
          ? Rating.Again
          : hesitated
            ? Rating.Hard
            : Rating.Good;
        const next = scheduler.next(card, now, rating);
        set((s) => ({
          concepts: {
            ...s.concepts,
            [concept]: {
              card: next.card,
              lastSeen: now.toISOString(),
              lapses: (prev?.lapses ?? 0) + (correct ? 0 : 1),
            },
          },
        }));
      },

      recordAnswer: (questionId, correct) =>
        set((s) => ({
          seen: { ...s.seen, [questionId]: { correct, at: new Date().toISOString() } },
        })),

      // A day counts once the student has actually answered something.
      touchDay: () =>
        set((s) => {
          const d = today();
          if (s.lastActiveDay === d) return s;
          const gap = s.lastActiveDay ? daysBetween(s.lastActiveDay, d) : null;
          return {
            lastActiveDay: d,
            streak: gap === 1 ? s.streak + 1 : gap === null ? 1 : gap === 0 ? s.streak : 1,
          };
        }),

      reset: () =>
        set({ xp: 0, streak: 0, lastActiveDay: null, completedLessons: [], concepts: {}, seen: {} }),
    }),
    { name: "iitm-prep-progress", version: 1 },
  ),
);

/** How well a concept is currently retained, for the Review screen. */
export function retention(state: ConceptState | undefined): {
  label: "new" | "fading" | "warm" | "strong";
  pct: number;
} {
  if (!state) return { label: "new", pct: 0 };
  const due = new Date(state.card.due).getTime();
  const last = new Date(state.lastSeen).getTime();
  const span = Math.max(due - last, 1);
  const elapsed = Date.now() - last;
  const r = Math.max(0, Math.min(1, 1 - elapsed / span));
  const pct = Math.round(r * 100);
  if (r < 0.4) return { label: "fading", pct };
  if (r < 0.75) return { label: "warm", pct };
  return { label: "strong", pct };
}

export function isDue(state: ConceptState | undefined) {
  if (!state) return false;
  return new Date(state.card.due).getTime() <= Date.now();
}
