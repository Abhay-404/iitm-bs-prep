"use client";

import { useState, type ReactNode } from "react";

/** A hard word. Tap once for a plain-English gloss; tap again to hand the term
 *  and its context to the AI. The only genuinely interactive piece of a lesson
 *  body, so it is the only client component inside MDX. */
export function GlossTerm({ children, gloss }: { children: ReactNode; gloss?: string }) {
  const [open, setOpen] = useState(false);
  const term = String(children);
  return (
    <span className="relative">
      <button className="gloss" onClick={() => setOpen((v) => !v)}>
        {children}
      </button>
      {open && (
        <span className="anim-pop mt-1 mb-2 block rounded-xl border border-line bg-card p-2.5 text-[12.5px] font-normal not-italic leading-relaxed text-[#4C5553]">
          {gloss ?? "No gloss written for this term yet."}
          <a
            href={`/ask?q=${encodeURIComponent(`Explain "${term}" simply, like I'm new to economics.`)}`}
            className="mt-1.5 block font-bold text-teal"
          >
            still stuck? ask Diya →
          </a>
        </span>
      )}
    </span>
  );
}
