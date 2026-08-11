"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bindu, Shell } from "./Shell";
import { DText } from "./duo/DText";

type Msg = { role: "user" | "model"; text: string };

/** Render Diya's markdown: paragraphs, bullets, numbered lists and headings
 *  as blocks; bold/italic/`code`/$math$ inline via DText. Raw asterisks were
 *  showing up in chat bubbles before this existed. */
function ChatText({ text }: { text: string }) {
  // display math becomes inline math — a chat bubble has no room for blocks
  const lines = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, m) => `$${String(m).trim()}$`).split("\n");
  const blocks: React.ReactNode[] = [];
  let k = 0;
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) continue;
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    const numbered = /^\s*(\d+)[.)]\s+(.*)$/.exec(line);
    const heading = /^#{1,4}\s+(.*)$/.exec(line);
    if (bullet) {
      blocks.push(
        <div key={k++} className="flex gap-1.5 pl-1">
          <span className="text-teal">•</span>
          <span className="flex-1"><DText text={bullet[1]} /></span>
        </div>,
      );
    } else if (numbered) {
      blocks.push(
        <div key={k++} className="flex gap-1.5 pl-1">
          <span className="font-bold text-teal">{numbered[1]}.</span>
          <span className="flex-1"><DText text={numbered[2]} /></span>
        </div>,
      );
    } else if (heading) {
      blocks.push(<div key={k++} className="font-bold"><DText text={heading[1]} /></div>);
    } else {
      blocks.push(<div key={k++}><DText text={line} /></div>);
    }
  }
  return <div className="flex flex-col gap-1.5">{blocks}</div>;
}

const QUICK = [
  "explain like i'm 10",
  "show me a PYQ on this",
  "why am i weak here?",
  "give me one more like it",
];

export function AskScreen() {
  const params = useSearchParams();
  const lessonId = params.get("lesson") ?? undefined;
  const seeded = params.get("q") ?? "";
  // Deep context from the player: the exact question and slide the student
  // tapped "ask Diya" on. Sent to the model, never rendered here.
  const qid = params.get("qid") ?? undefined;
  const slideParam = params.get("slide");
  const slideIdx = slideParam !== null ? Number(slideParam) : undefined;

  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState(seeded);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, busy]);

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    setInput("");
    setError(null);
    const history = msgs;
    setMsgs((m) => [...m, { role: "user", text: q }]);
    setBusy(true);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: q, lessonId, qid, slideIdx, history }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      setMsgs((m) => [...m, { role: "model", text: data.text }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell>
      <div className="mb-3.5 flex items-center gap-3">
        <Bindu />
        <div>
          <h3 className="font-display text-[19px] font-extrabold">Ask Diya</h3>
          <small className="block text-[11.5px] font-medium text-muted">
            knows your syllabus, your weeks, your weak spots
          </small>
        </div>
      </div>

      {lessonId && (
        <div className="mb-3.5 flex items-center gap-2 rounded-xl bg-tealsoft px-3 py-2 text-[11.5px] font-bold text-teal">
          📍 {qid ? "she can see the exact question you're on" : `context: ${lessonId.replace(/-/g, " ")}`}
        </div>
      )}

      <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto pb-2">
        {msgs.length === 0 && (
          <div className="rounded-[4px_16px_16px_16px] border border-line bg-card p-3.5 text-[13px] leading-relaxed">
            Ask me anything about your course — a formula you keep forgetting,
            a past question that made no sense, or a slide that looks hard.
            I&apos;ll keep it short.
          </div>
        )}

        {msgs.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="key-teal max-w-[86%] self-end whitespace-pre-wrap rounded-[16px_16px_4px_16px] bg-teal p-3 text-[13px] leading-relaxed text-white">
              {m.text}
            </div>
          ) : (
            <div key={i} className="max-w-[86%] self-start rounded-[4px_16px_16px_16px] border border-line bg-card p-3 text-[13px] leading-relaxed">
              <ChatText text={m.text} />
            </div>
          ),
        )}

        {busy && (
          <div className="self-start rounded-[4px_16px_16px_16px] border border-line bg-card px-4 py-3">
            <span className="inline-flex gap-1">
              <i className="h-2 w-2 animate-bounce rounded-full bg-teal [animation-delay:-.3s]" />
              <i className="h-2 w-2 animate-bounce rounded-full bg-teal [animation-delay:-.15s]" />
              <i className="h-2 w-2 animate-bounce rounded-full bg-teal" />
            </span>
          </div>
        )}

        {error && (
          <div className="self-start rounded-2xl border border-wrong/30 bg-wrongsoft p-3 text-[12px] text-wrong">
            {error}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="no-bar -mx-4 my-2.5 flex gap-2 overflow-x-auto px-4">
        {QUICK.map((q) => (
          <button
            key={q}
            onClick={() => send(q)}
            className="press shrink-0 rounded-full border border-line bg-card px-3 py-1.5 text-[11.5px] font-semibold text-[#4C5553]"
          >
            {q}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="mb-3 flex items-center gap-2 rounded-full border-[1.5px] border-line bg-card py-1.5 pl-4 pr-1.5"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="ask anything…"
          className="flex-1 bg-transparent text-[13px] outline-none placeholder:text-[#B3B8B2]"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="press key-teal grid h-9 w-9 shrink-0 place-items-center rounded-full bg-teal text-[15px] text-white disabled:opacity-40"
        >
          ➤
        </button>
      </form>
    </Shell>
  );
}
