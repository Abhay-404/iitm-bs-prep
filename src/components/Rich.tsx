"use client";

import katex from "katex";
import { Fragment, type ReactNode } from "react";

/** Tiny inline formatter for step text: **bold**, `code`, $math$, and
 *  [term](gloss) which becomes a tappable glossary word.
 *  Deliberately not full markdown — steps are one or two sentences. */
export function Rich({
  text,
  onGloss,
}: {
  text: string;
  onGloss?: (term: string) => void;
}) {
  const parts: ReactNode[] = [];
  // `\$` is a literal dollar sign. Without it, prices collide with maths:
  // "costs $300 in wages and $80 in supplies" made "$300 in wages and $" a
  // KaTeX span, which silently mangled the sentence.
  // `**bold**` must be tried before `*italic*` or the italic rule eats the
  // opening pair. Authors kept reaching for single-asterisk emphasis and it was
  // rendering as a literal asterisk on the phone, so support it rather than ban it.
  const re =
    /(\\\$)|(\$[^$]+\$)|(\*\*[^*]+\*\*)|(\*[^*\n]+\*)|(`[^`]+`)|(\[[^\]]+\]\([^)]*\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;

  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(<Fragment key={k++}>{text.slice(last, m.index)}</Fragment>);
    const tok = m[0];
    if (tok === "\\$") {
      parts.push(<Fragment key={k++}>$</Fragment>);
    } else if (tok.startsWith("$")) {
      const html = katex.renderToString(tok.slice(1, -1), {
        throwOnError: false,
        displayMode: false,
      });
      parts.push(<span key={k++} dangerouslySetInnerHTML={{ __html: html }} />);
    } else if (tok.startsWith("**")) {
      // recurse: bold spans carry \$ and $math$ inside them; raw-slicing
      // printed the escape character on screen
      parts.push(
        <b key={k++} className="font-bold">
          <Rich text={tok.slice(2, -2)} onGloss={onGloss} />
        </b>,
      );
    } else if (tok.startsWith("*")) {
      parts.push(
        <i key={k++} className="italic">
          <Rich text={tok.slice(1, -1)} onGloss={onGloss} />
        </i>,
      );
    } else if (tok.startsWith("`")) {
      parts.push(
        <code key={k++} className="rounded bg-paper px-1 py-0.5 font-mono text-[.9em]">
          {tok.slice(1, -1)}
        </code>,
      );
    } else {
      const label = tok.slice(1, tok.indexOf("]"));
      parts.push(
        <button key={k++} className="gloss" onClick={() => onGloss?.(label)}>
          {label}
        </button>,
      );
    }
    last = m.index + tok.length;
  }
  if (last < text.length) parts.push(<Fragment key={k++}>{text.slice(last)}</Fragment>);
  return <>{parts}</>;
}

export function BlockMath({ tex }: { tex: string }) {
  const html = katex.renderToString(tex, { throwOnError: false, displayMode: true });
  return (
    <div
      className="my-1 overflow-x-auto rounded-xl bg-paper px-3 py-2.5 text-center"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
