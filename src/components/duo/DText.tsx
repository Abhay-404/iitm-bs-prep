"use client";

import katex from "katex";
import { Fragment, type ReactNode } from "react";

/** Inline text for duo slides: `\$` literal dollar, `$math$`, `**bold**`,
 *  `*italic*`, `` `code` ``, and `[[term]]` — a tappable glossary word.
 *  Order matters: math before italics so `$L^*$` can never be eaten. */
export function DText({
  text,
  onTerm,
}: {
  text: string;
  onTerm?: (term: string) => void;
}) {
  const parts: ReactNode[] = [];
  const re =
    /(\\\$)|(\$[^$]+\$)|(\[\[[^\]]+\]\])|(\*\*[^*]+\*\*)|(\*[^*\n]+\*)|(`[^`]+`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;

  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(<Fragment key={k++}>{text.slice(last, m.index)}</Fragment>);
    const tok = m[0];
    if (tok === "\\$") {
      parts.push(<Fragment key={k++}>$</Fragment>);
    } else if (tok.startsWith("$")) {
      const html = katex.renderToString(tok.slice(1, -1), { throwOnError: false, displayMode: false });
      parts.push(<span key={k++} dangerouslySetInnerHTML={{ __html: html }} />);
    } else if (tok.startsWith("[[")) {
      const term = tok.slice(2, -2);
      parts.push(
        <button key={k++} type="button" className="gloss" onClick={() => onTerm?.(term)}>
          {term}
        </button>,
      );
    } else if (tok.startsWith("**")) {
      // recurse: "**\$500/month**" carries \$ and [[term]]s INSIDE the bold
      // span — rendering the slice as raw text printed the backslash on screen
      parts.push(
        <b key={k++} className="font-bold">
          <DText text={tok.slice(2, -2)} onTerm={onTerm} />
        </b>,
      );
    } else if (tok.startsWith("*")) {
      parts.push(
        <i key={k++} className="italic">
          <DText text={tok.slice(1, -1)} onTerm={onTerm} />
        </i>,
      );
    } else {
      parts.push(
        <code key={k++} className="rounded bg-paper px-1 py-0.5 font-mono text-[.9em]">
          {tok.slice(1, -1)}
        </code>,
      );
    }
    last = m.index + tok.length;
  }
  if (last < text.length) parts.push(<Fragment key={k++}>{text.slice(last)}</Fragment>);
  return <>{parts}</>;
}

/** A widget "piece" (chunk, chip, cell): math/code render modes for formulas
 *  and program text, plain DText otherwise. */
export function Piece({ text, render }: { text: string; render?: "text" | "math" | "code" }) {
  if (render === "math") {
    const html = katex.renderToString(text, { throwOnError: false, displayMode: false });
    return <span dangerouslySetInnerHTML={{ __html: html }} />;
  }
  if (render === "code")
    return <code className="whitespace-pre font-mono text-[.95em]">{text}</code>;
  return <DText text={text} />;
}
