import type { ReactNode } from "react";
import { Bindu } from "./Bindu";
import { GlossTerm } from "./GlossTerm";

/* These are deliberately server components. Only GlossTerm is interactive, so
   only it crosses the client boundary — a lesson body ships almost no JS. */

export function Hook({ children }: { children: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-[20px] bg-ink p-4 text-white">
      <span className="pointer-events-none absolute -bottom-8 right-1 font-display text-[110px] font-extrabold text-[#1CAB9E] opacity-[.12]">
        ƒ
      </span>
      <div className="font-mono text-[9.5px] uppercase tracking-[.13em] opacity-60">
        the idea · 40 sec
      </div>
      <div className="relative mt-1.5 text-[13.5px] leading-relaxed opacity-95 [&_b]:text-gold [&_strong]:text-gold">
        {children}
      </div>
    </div>
  );
}

export function Idea({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[20px] border border-line bg-card p-4 text-[13.5px] leading-relaxed">
      {children}
    </div>
  );
}

export function Recipe({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="rounded-[20px] border-2 border-teal/25 bg-tealsoft/50 p-4">
      <div className="mb-2 font-mono text-[9.5px] uppercase tracking-[.13em] text-teal">
        {title ?? "the recipe"}
      </div>
      <div className="text-[13.5px] leading-relaxed [&_ol]:list-decimal [&_ol]:pl-5 [&_ol>li]:mb-1.5 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </div>
    </div>
  );
}

export function Worked({ children }: { qid?: string; children: ReactNode }) {
  return (
    <details className="rounded-[20px] border border-line bg-card p-4" open>
      <summary className="cursor-pointer font-mono text-[9.5px] uppercase tracking-[.13em] text-muted">
        worked from a real past question
      </summary>
      <div className="mt-2.5 text-[13px] leading-relaxed [&_ol]:list-decimal [&_ol]:pl-5 [&_ol>li]:mb-1.5">
        {children}
      </div>
    </details>
  );
}

export function Trap({ children }: { children: ReactNode }) {
  return (
    <div className="flex gap-2.5">
      <Bindu mini />
      <div className="flex-1 rounded-[4px_16px_16px_16px] border border-coral/30 bg-[#FFF3EF] p-3 text-[12.5px] leading-relaxed">
        <b className="text-coraldeep">the trap · </b>
        {children}
      </div>
    </div>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-paper p-3 text-[11.5px] leading-relaxed text-muted">
      {children}
    </div>
  );
}

/** Lessons end with <Practice />. LessonRunner runs the questions as a separate
 *  stage, so here this is just the hand-off marker. */
export function Practice() {
  return (
    <div className="rounded-[20px] border border-dashed border-teal/40 bg-tealsoft/40 p-3.5 text-center text-[12.5px] font-semibold text-teal">
      ↓ practice questions next
    </div>
  );
}

export const mdxComponents = {
  T: GlossTerm,
  Hook,
  Idea,
  Recipe,
  Worked,
  Trap,
  Note,
  Practice,
  h2: (p: { children?: ReactNode }) => (
    <h2 className="mt-1 font-display text-[17px] font-extrabold">{p.children}</h2>
  ),
  h3: (p: { children?: ReactNode }) => (
    <h3 className="mt-1 font-display text-[15px] font-bold">{p.children}</h3>
  ),
  p: (p: { children?: ReactNode }) => <p className="text-[13.5px] leading-relaxed">{p.children}</p>,
  ul: (p: { children?: ReactNode }) => (
    <ul className="list-disc pl-5 text-[13.5px] leading-relaxed [&>li]:mb-1">{p.children}</ul>
  ),
  ol: (p: { children?: ReactNode }) => (
    <ol className="list-decimal pl-5 text-[13.5px] leading-relaxed [&>li]:mb-1">{p.children}</ol>
  ),
  strong: (p: { children?: ReactNode }) => <b className="font-bold">{p.children}</b>,
  code: (p: { children?: ReactNode }) => (
    <code className="rounded bg-paper px-1 py-0.5 font-mono text-[12px]">{p.children}</code>
  ),
};
