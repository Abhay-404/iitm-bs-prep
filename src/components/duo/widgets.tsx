"use client";

import { useState } from "react";
import type { Slide } from "@/lib/duo";
import { DText, Piece } from "./DText";

/** Every widget reports exactly once; the player owns the feedback sheet. */
export type Settle = (r: { ok: boolean; correctDisplay?: string; neutral?: boolean }) => void;

type Of<T extends Slide["t"]> = Extract<Slide, { t: T }>;
interface P<T extends Slide["t"]> {
  s: Of<T>;
  settle: Settle;
  onTerm: (t: string) => void;
}

const CARD = "press key-line rounded-2xl border-2 border-line bg-card p-3.5 text-left text-[14.5px] font-medium";
const GOOD = "key-correct border-correct bg-correctsoft";
const BAD = "key-wrong border-wrong bg-wrongsoft";
const CHECK_BTN = "press key-teal mt-1 w-full rounded-2xl bg-teal p-3.5 text-[15px] font-bold text-white disabled:opacity-40";

function Hint({ text, onTerm }: { text: string; onTerm: (t: string) => void }) {
  return (
    <p className="mb-3 font-display text-[17px] font-semibold leading-snug">
      <DText text={text} onTerm={onTerm} />
    </p>
  );
}

/* ---------------- taps: multi-select against a criterion ---------------- */
export function Taps({ s, settle, onTerm }: P<"taps">) {
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [done, setDone] = useState(false);
  return (
    <div className="flex flex-col gap-2.5">
      <Hint text={s.hint} onTerm={onTerm} />
      {s.items.map((it, i) => {
        const on = sel.has(i);
        const cls = done ? (it.ok ? GOOD : on ? BAD : "opacity-50") : on ? "border-teal bg-tealsoft" : "";
        return (
          <button
            key={i}
            disabled={done}
            className={`${CARD} ${cls}`}
            onClick={() => {
              const next = new Set(sel);
              if (on) next.delete(i); else next.add(i);
              setSel(next);
            }}
          >
            <DText text={it.txt} onTerm={onTerm} />
          </button>
        );
      })}
      <button
        className={CHECK_BTN}
        disabled={done || sel.size === 0}
        onClick={() => {
          setDone(true);
          settle({ ok: s.items.every((it, i) => it.ok === sel.has(i)) });
        }}
      >
        Check
      </button>
    </div>
  );
}

/* ---------------- contrast: two cards, tap one ---------------- */
export function Contrast({ s, settle, onTerm }: P<"contrast">) {
  const [pick, setPick] = useState<number | null>(null);
  // authors habitually put the right card in `a` — shuffle at render like
  // every other widget, or "always tap the first card" passes the lesson
  const [cards] = useState(() => (Math.random() < 0.5 ? [s.a, s.b] : [s.b, s.a]));
  return (
    <div className="flex flex-col gap-2.5">
      <Hint text={s.hint} onTerm={onTerm} />
      <div className="grid grid-cols-2 gap-2.5">
        {cards.map((c, i) => (
          <button
            key={i}
            disabled={pick !== null}
            className={`${CARD} min-h-[92px] ${pick !== null ? (c.ok ? GOOD : i === pick ? BAD : "opacity-50") : ""}`}
            onClick={() => { setPick(i); settle({ ok: c.ok }); }}
          >
            <DText text={c.txt} onTerm={onTerm} />
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- classify: one item at a time into buckets ---------------- */
export function Classify({ s, settle, onTerm }: P<"classify">) {
  const [i, setI] = useState(0);
  const [flash, setFlash] = useState<"good" | "bad" | null>(null);
  const [misses, setMisses] = useState(0);
  const item = s.items[i];

  function pick(k: number) {
    if (!item || flash) return;
    const ok = k === item.k;
    setFlash(ok ? "good" : "bad");
    setTimeout(() => {
      setFlash(null);
      const missed = misses + (ok ? 0 : 1);
      if (!ok) setMisses(missed);
      if (i + 1 >= s.items.length) settle({ ok: missed === 0 });
      else setI(i + 1);
    }, 550);
  }

  return (
    <div className="flex flex-col gap-3">
      <Hint text={s.hint} onTerm={onTerm} />
      <div className="flex justify-center gap-1.5">
        {s.items.map((_, k) => (
          <span key={k} className={`h-2 w-2 rounded-full ${k < i ? "bg-teal" : k === i ? "bg-gold" : "bg-line"}`} />
        ))}
      </div>
      <div
        className={`anim-pop rounded-2xl border-2 p-5 text-center text-[15.5px] font-semibold
          ${flash === "good" ? GOOD : flash === "bad" ? BAD : "border-line bg-card"}`}
      >
        {item ? <DText text={item.txt} onTerm={onTerm} /> : "…"}
      </div>
      <div className={`grid gap-2.5 ${s.buckets.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
        {s.buckets.map((b, k) => (
          <button key={k} className={`${CARD} text-center font-bold`} onClick={() => pick(k)}>
            <DText text={b} onTerm={onTerm} />
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- chunks: tap piece(s) of an expression ---------------- */
export function Chunks({ s, settle, onTerm }: P<"chunks">) {
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [done, setDone] = useState(false);

  function tapSingle(i: number) {
    setSel(new Set([i]));
    setDone(true);
    settle({ ok: s.chunks[i].ok, correctDisplay: s.chunks.find((c) => c.ok)?.txt });
  }

  return (
    <div className="flex flex-col gap-3">
      <Hint text={s.hint} onTerm={onTerm} />
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-card p-4">
        {s.pre && <span className="font-mono text-[15px] font-bold"><Piece text={s.pre} render={s.render} /></span>}
        {s.chunks.map((c, i) => {
          const on = sel.has(i);
          const cls = done ? (c.ok ? GOOD : on ? BAD : "opacity-50") : on ? "border-teal bg-tealsoft" : "border-line";
          return (
            <button
              key={i}
              disabled={done}
              className={`press rounded-xl border-2 bg-paper px-3 py-2 font-mono text-[15px] font-bold ${cls}`}
              onClick={() => {
                if (!s.multi) return tapSingle(i);
                const next = new Set(sel);
                if (on) next.delete(i); else next.add(i);
                setSel(next);
              }}
            >
              <Piece text={c.txt} render={s.render} />
            </button>
          );
        })}
      </div>
      {s.multi && (
        <button
          className={CHECK_BTN}
          disabled={done || sel.size === 0}
          onClick={() => {
            setDone(true);
            settle({ ok: s.chunks.every((c, i) => c.ok === sel.has(i)) });
          }}
        >
          Check
        </button>
      )}
    </div>
  );
}

/* ---------------- build: assemble from a chip bank ---------------- */
export function Build({ s, settle, onTerm }: P<"build">) {
  const [fill, setFill] = useState<string[]>([]);
  const [fails, setFails] = useState(0);
  const [state, setState] = useState<"live" | "shake" | "done">("live");

  function tap(chip: string) {
    if (state !== "live") return;
    const next = [...fill, chip];
    setFill(next);
    if (next.length < s.slots) return;
    const ok = s.ans.every((a, i) => next[i] === a);
    if (ok) { setState("done"); settle({ ok: true }); return; }
    // wrong assembly resets for another go; after 3 misses, reveal
    setState("shake");
    setTimeout(() => {
      if (fails + 1 >= 3) {
        setFill([...s.ans]);
        setState("done");
        // the sheet renders via DText — re-wrap math/code so the answer
        // doesn't show raw KaTeX source
        const disp = s.ans.join(` ${s.sep.trim()} `.replace(/\s+/g, " "));
        settle({
          ok: false,
          correctDisplay: s.render === "math" ? `$${disp}$` : s.render === "code" ? `\`${disp}\`` : disp,
        });
      } else {
        setFails(fails + 1);
        setFill([]);
        setState("live");
      }
    }, 550);
  }

  return (
    <div className="flex flex-col gap-3">
      <Hint text={s.hint} onTerm={onTerm} />
      <div className={`flex flex-wrap items-center gap-2 rounded-2xl border-2 p-4 ${state === "shake" ? BAD : state === "done" ? GOOD : "border-line bg-card"}`}>
        {s.pre && <span className="text-[15px] font-bold"><Piece text={s.pre} render={s.render} /></span>}
        {Array.from({ length: s.slots }, (_, i) => (
          <span key={i} className="flex items-center gap-2">
            <span className="grid min-w-[86px] place-items-center rounded-xl border-2 border-dashed border-line bg-paper px-3 py-2 font-mono text-[14px] font-bold">
              {fill[i] !== undefined ? <Piece text={fill[i]} render={s.render} /> : " "}
            </span>
            {i < s.slots - 1 && <span className="font-mono text-[15px] font-bold">{s.sep.trim()}</span>}
          </span>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {s.bank.map((chip, i) => (
          <button
            key={i}
            disabled={state !== "live" || fill.includes(chip)}
            className={`press key-line rounded-xl border-2 border-line bg-card px-3.5 py-2.5 text-[14px] font-bold disabled:opacity-35`}
            onClick={() => tap(chip)}
          >
            <Piece text={chip} render={s.render} />
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- order: tap into sequence ---------------- */
export function Order({ s, settle, onTerm }: P<"order">) {
  const [scrambled] = useState(() => {
    const idx = s.items.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    // a scramble that lands in the right order teaches nothing — rotate it
    return idx.every((v, i) => v === i) ? idx.map((_, i) => idx[(i + 1) % idx.length]) : idx;
  });
  const [placed, setPlaced] = useState<number[]>([]);
  const [fails, setFails] = useState(0);
  const [state, setState] = useState<"live" | "shake" | "done">("live");

  function check(next: number[]) {
    if (next.length < s.items.length) return;
    const ok = next.every((v, i) => v === i);
    if (ok) { setState("done"); settle({ ok: true }); return; }
    setState("shake");
    setTimeout(() => {
      if (fails + 1 >= 3) {
        setPlaced(s.items.map((_, i) => i));
        setState("done");
        settle({ ok: false });
      } else {
        setFails(fails + 1);
        setPlaced([]);
        setState("live");
      }
    }, 600);
  }

  return (
    <div className="flex flex-col gap-3">
      <Hint text={s.hint} onTerm={onTerm} />
      <ol className={`flex min-h-[54px] flex-col gap-1.5 rounded-2xl border-2 p-3 ${state === "shake" ? BAD : state === "done" ? GOOD : "border-line bg-card"}`}>
        {placed.map((v, i) => (
          <li key={i} className="flex items-start gap-2 text-[13.5px] font-medium">
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-teal font-mono text-[10px] font-bold text-white">{i + 1}</span>
            <Piece text={s.items[v]} render={s.render} />
          </li>
        ))}
        {!placed.length && <li className="text-[12.5px] text-muted">tap the steps below, in order</li>}
      </ol>
      <div className="flex flex-col gap-2">
        {scrambled.map((v) => (
          <button
            key={v}
            disabled={state !== "live" || placed.includes(v)}
            className={`${CARD} text-[13.5px] disabled:opacity-35`}
            onClick={() => { const next = [...placed, v]; setPlaced(next); check(next); }}
          >
            <Piece text={s.items[v]} render={s.render} />
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- story: the one passive slide — narration that introduces
   a concept and its WHY at an act boundary. Reads, then continues. -------- */
export function Story({ s, onDone, onTerm }: { s: Of<"story">; onDone: () => void; onTerm: (t: string) => void }) {
  return (
    <div className="flex flex-col gap-3">
      {s.title && <div className="font-display text-[19px] font-bold leading-snug"><DText text={s.title} onTerm={onTerm} /></div>}
      {s.text.split(/\n\n+/).map((para, i) => (
        <p key={i} className="text-[14.5px] leading-relaxed"><DText text={para} onTerm={onTerm} /></p>
      ))}
      <button className={`${CHECK_BTN} mt-1`} onClick={onDone}>Got it — keep going</button>
    </div>
  );
}

/* ---------------- worked: predict each step, reveal after ---------------- */
export function Worked({ s, onDone, onTerm }: { s: Of<"worked">; onDone: () => void; onTerm: (t: string) => void }) {
  const [step, setStep] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [log, setLog] = useState<{ prompt: string; reveal: string; right: boolean }[]>([]);
  const cur = s.steps[step];

  return (
    <div className="flex flex-col gap-3">
      <div className="font-mono text-[10px] uppercase tracking-[.13em] text-teal">{s.h}</div>
      <p className="text-[14px] leading-relaxed"><DText text={s.intro} onTerm={onTerm} /></p>
      {log.map((l, i) => (
        <div key={i} className="rounded-2xl border border-line bg-card p-3 text-[13px] leading-snug">
          <b><DText text={l.prompt} onTerm={onTerm} /></b>
          <div className={`mt-1 ${l.right ? "text-correct" : "text-wrong"}`}>
            <DText text={l.reveal} onTerm={onTerm} />
          </div>
        </div>
      ))}
      {cur && (
        <div className="anim-pop flex flex-col gap-2.5">
          <p className="font-display text-[16px] font-semibold"><DText text={cur.prompt} onTerm={onTerm} /></p>
          {cur.opts.map((o, i) => (
            <button
              key={i}
              disabled={pick !== null}
              className={`${CARD} ${pick !== null ? (i === cur.ans ? GOOD : i === pick ? BAD : "opacity-50") : ""}`}
              onClick={() => setPick(i)}
            >
              <DText text={o} onTerm={onTerm} />
            </button>
          ))}
          {pick !== null && (
            <>
              <div className="anim-pop rounded-2xl border-2 border-teal bg-tealsoft p-3 text-[13.5px] font-semibold leading-snug">
                <DText text={cur.reveal} onTerm={onTerm} />
              </div>
              <button
                className={CHECK_BTN}
                onClick={() => {
                  setLog([...log, { prompt: cur.prompt, reveal: cur.reveal, right: pick === cur.ans }]);
                  setPick(null);
                  if (step + 1 >= s.steps.length) onDone();
                  else setStep(step + 1);
                }}
              >
                {step + 1 >= s.steps.length ? "Got the recipe" : "Next step"}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------- tablefill: complete the grid ---------------- */
export function TableFill({ s, settle, onTerm }: P<"tablefill">) {
  const blanks: { r: number; c: number; ans: string }[] = [];
  s.rows.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (typeof cell === "object") blanks.push({ r, c, ans: String(cell.ans) });
    }),
  );
  const [vals, setVals] = useState<string[]>(Array(blanks.length).fill(""));
  const [done, setDone] = useState(false);
  const norm = (x: string) => x.replace(/[,\s]/g, "").toLowerCase();

  function fillNext(chip: string) {
    const i = vals.findIndex((v) => !v);
    if (i === -1) return;
    const next = [...vals];
    next[i] = chip;
    setVals(next);
  }

  return (
    <div className="flex flex-col gap-3">
      <Hint text={s.hint} onTerm={onTerm} />
      <table className="w-full border-collapse overflow-hidden rounded-xl text-[13.5px]">
        <thead>
          <tr>{s.cols.map((c, i) => <th key={i} className="border border-line bg-paper px-2 py-1.5 text-left font-bold"><DText text={c} onTerm={onTerm} /></th>)}</tr>
        </thead>
        <tbody>
          {s.rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, c) => {
                if (typeof cell !== "object")
                  return <td key={c} className="border border-line px-2 py-1.5"><DText text={String(cell)} onTerm={onTerm} /></td>;
                const bi = blanks.findIndex((b) => b.r === r && b.c === c);
                const ok = done && norm(vals[bi]) === norm(blanks[bi].ans);
                return (
                  <td key={c} className={`border px-1 py-1 ${done ? (ok ? "border-correct bg-correctsoft" : "border-wrong bg-wrongsoft") : "border-line"}`}>
                    {s.bank ? (
                      <span className="font-mono font-bold">{vals[bi] || "…"}</span>
                    ) : (
                      <input
                        className="w-full bg-transparent font-mono font-bold outline-none"
                        inputMode="decimal"
                        disabled={done}
                        value={vals[bi]}
                        onChange={(e) => {
                          const next = [...vals];
                          next[bi] = e.target.value;
                          setVals(next);
                        }}
                      />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {s.bank && (
        <div className="flex flex-wrap gap-2">
          {s.bank.map((chip, i) => (
            // disable by SUPPLY, not by value: a bank may list the same chip
            // twice when two blanks need it — includes() bricked such slides
            <button
              key={i}
              disabled={done || vals.filter((v) => v === chip).length >= s.bank!.filter((c) => c === chip).length}
              className="press key-line rounded-xl border-2 border-line bg-card px-3.5 py-2.5 font-mono text-[14px] font-bold disabled:opacity-35"
              onClick={() => fillNext(chip)}
            >
              {chip}
            </button>
          ))}
        </div>
      )}
      <button
        className={CHECK_BTN}
        disabled={done || vals.some((v) => !v)}
        onClick={() => {
          setDone(true);
          settle({
            ok: blanks.every((b, i) => norm(vals[i]) === norm(b.ans)),
            correctDisplay: blanks.map((b) => b.ans).join(" · "),
          });
        }}
      >
        Check
      </button>
    </div>
  );
}

/* ---------------- annotate: tap the right region ----------------
 * v1 fallback: regions render as tappable labels (no diagrams expose
 * geometry yet; the registry is empty so no current lesson reaches this). */
export function Annotate({ s, settle, onTerm }: P<"annotate">) {
  const [pick, setPick] = useState<number | null>(null);
  return (
    <div className="flex flex-col gap-2.5">
      <Hint text={s.hint} onTerm={onTerm} />
      {s.regions.map((r, i) => (
        <button
          key={r.id}
          disabled={pick !== null}
          className={`${CARD} ${pick !== null ? (r.ok ? GOOD : i === pick ? BAD : "opacity-50") : ""}`}
          onClick={() => { setPick(i); settle({ ok: r.ok }); }}
        >
          {r.id.replace(/-/g, " ")}
        </button>
      ))}
    </div>
  );
}

/* ---------------- guess: pretest, never scored ---------------- */
export function Guess({ s, settle, onTerm }: P<"guess">) {
  const [pick, setPick] = useState<number | null>(null);
  return (
    <div className="flex flex-col gap-2.5">
      <div className="font-mono text-[10px] uppercase tracking-[.13em] text-gold">
        gut check · wrong costs nothing
      </div>
      <p className="font-display text-[18px] font-semibold leading-snug"><DText text={s.q} onTerm={onTerm} /></p>
      {s.opts.map((o, i) => (
        <button
          key={i}
          disabled={pick !== null}
          className={`${CARD} ${pick !== null ? (i === s.ans ? GOOD : i === pick ? BAD : "opacity-50") : ""}`}
          onClick={() => { setPick(i); settle({ ok: i === s.ans, neutral: true }); }}
        >
          <DText text={o} onTerm={onTerm} />
        </button>
      ))}
    </div>
  );
}

/* ---------------- compare: two quantities, three verdicts ---------------- */
export function Compare({ s, settle, onTerm }: P<"compare">) {
  const [pick, setPick] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <p className="font-display text-[17px] font-semibold leading-snug"><DText text={s.q} onTerm={onTerm} /></p>
      <div className="flex items-center justify-center gap-3 text-[16px] font-bold">
        <span className="rounded-2xl border-2 border-line bg-card px-4 py-3"><DText text={s.a} onTerm={onTerm} /></span>
        <span className="font-mono text-[18px] text-muted">?</span>
        <span className="rounded-2xl border-2 border-line bg-card px-4 py-3"><DText text={s.b} onTerm={onTerm} /></span>
      </div>
      <div className="grid grid-cols-3 gap-2.5">
        {(["<", "=", ">"] as const).map((op) => (
          <button
            key={op}
            disabled={pick !== null}
            className={`${CARD} text-center font-mono text-[20px] font-bold ${pick !== null ? (op === s.ans ? GOOD : op === pick ? BAD : "opacity-50") : ""}`}
            onClick={() => { setPick(op); settle({ ok: op === s.ans, correctDisplay: `${s.a} ${s.ans} ${s.b}` }); }}
          >
            {op}
          </button>
        ))}
      </div>
    </div>
  );
}
