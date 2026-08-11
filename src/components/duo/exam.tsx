"use client";

import { useState } from "react";
import type { Slide } from "@/lib/duo";
import { DText, Piece } from "./DText";
import type { Settle } from "./widgets";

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

function shuffle<T>(a: T[]): T[] {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
}

function NotSure({ onPick }: { onPick: () => void }) {
  return (
    <button className="press mt-0.5 rounded-2xl border-2 border-dashed border-line bg-paper p-3 text-[13px] font-semibold text-muted" onClick={onPick}>
      🤔 I&apos;m not sure — show me
    </button>
  );
}

function Q({ text, onTerm }: { text: string; onTerm: (t: string) => void }) {
  return (
    <p className="font-display text-[17px] font-semibold leading-snug">
      <DText text={text} onTerm={onTerm} />
    </p>
  );
}

/* ---------------- mcq ---------------- */
export function Mcq({ s, settle, onTerm }: P<"mcq">) {
  // shuffle once per mount; ans keeps indexing the canonical list
  const [opts] = useState(() => shuffle(s.opts.map((txt, i) => ({ txt, ok: i === s.ans }))));
  const [pick, setPick] = useState<number | null>(null);
  const done = pick !== null;
  return (
    <div className="flex flex-col gap-2.5">
      <Q text={s.q} onTerm={onTerm} />
      {opts.map((o, i) => (
        <button
          key={i}
          disabled={done}
          className={`${CARD} ${done ? (o.ok ? GOOD : i === pick ? BAD : "opacity-50") : ""}`}
          onClick={() => { setPick(i); settle({ ok: o.ok, correctDisplay: s.opts[s.ans] }); }}
        >
          <DText text={o.txt} onTerm={onTerm} />
        </button>
      ))}
      {s.notSure && !done && (
        <NotSure onPick={() => { setPick(-1); settle({ ok: false, neutral: true, correctDisplay: s.opts[s.ans] }); }} />
      )}
    </div>
  );
}

/* ---------------- msq: select all that apply ---------------- */
export function Msq({ s, settle, onTerm }: P<"msq">) {
  const [opts] = useState(() => shuffle(s.opts.map((txt, i) => ({ txt, ok: s.ans.includes(i) }))));
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [done, setDone] = useState(false);
  return (
    <div className="flex flex-col gap-2.5">
      <Q text={s.q} onTerm={onTerm} />
      <div className="font-mono text-[10px] uppercase tracking-[.13em] text-muted">select ALL that apply</div>
      {opts.map((o, i) => {
        const on = sel.has(i);
        const cls = done ? (o.ok ? GOOD : on ? BAD : "opacity-50") : on ? "border-teal bg-tealsoft" : "";
        return (
          <button key={i} disabled={done} className={`${CARD} ${cls}`}
            onClick={() => { const n = new Set(sel); if (on) n.delete(i); else n.add(i); setSel(n); }}>
            <DText text={o.txt} onTerm={onTerm} />
          </button>
        );
      })}
      <button className={CHECK_BTN} disabled={done || sel.size === 0}
        onClick={() => {
          setDone(true);
          settle({
            ok: opts.every((o, i) => o.ok === sel.has(i)),
            correctDisplay: s.ans.map((i) => s.opts[i]).join(" · "),
          });
        }}>
        Check
      </button>
    </div>
  );
}

/* ---------------- numeric: typed answer ---------------- */
export function Numeric({ s, settle, onTerm }: P<"numeric">) {
  const [val, setVal] = useState("");
  const [done, setDone] = useState<null | boolean>(null);

  function submit() {
    if (done !== null || !val.trim()) return;
    const x = parseFloat(val.replace(/[,\s₹]/g, "").replace(/^\$|\$$/g, ""));
    const ok = Number.isFinite(x)
      ? s.range
        ? x >= s.range[0] && x <= s.range[1]
        : Math.abs(x - s.ans) < 1e-9 + Math.abs(s.ans) * 1e-9
      : false;
    setDone(ok);
    settle({ ok, correctDisplay: String(s.ans) });
  }

  return (
    <div className="flex flex-col gap-3">
      <Q text={s.q} onTerm={onTerm} />
      {s.eq && (
        <div className="rounded-xl bg-paper px-3 py-2.5 text-center font-mono text-[15px] font-bold">
          <Piece text={s.eq} render={s.render ?? "text"} />
        </div>
      )}
      <div className="flex items-center gap-2">
        {s.unit && <span className="text-[15px] font-bold text-muted"><DText text={s.unit} /></span>}
        <input
          id="duo-nat"
          className={`w-full rounded-2xl border-2 p-3.5 font-mono text-[16px] font-bold outline-none
            ${done === null ? "border-line bg-card focus:border-teal" : done ? GOOD : BAD}`}
          inputMode="decimal"
          placeholder="type your answer"
          disabled={done !== null}
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
      </div>
      <button className={CHECK_BTN} disabled={done !== null || !val.trim()} onClick={submit}>
        Check
      </button>
    </div>
  );
}

/* ---------------- tf ---------------- */
export function Tf({ s, settle, onTerm }: P<"tf">) {
  const [pick, setPick] = useState<boolean | null>(null);
  const done = pick !== null;
  return (
    <div className="flex flex-col gap-3">
      <Q text={s.q} onTerm={onTerm} />
      <div className="grid grid-cols-2 gap-2.5">
        {[true, false].map((v) => (
          <button key={String(v)} disabled={done}
            className={`${CARD} text-center font-bold ${done ? (v === s.ans ? GOOD : v === pick ? BAD : "opacity-50") : ""}`}
            onClick={() => { setPick(v); settle({ ok: v === s.ans, correctDisplay: s.ans ? "True" : "False" }); }}>
            {v ? "True" : "False"}
          </button>
        ))}
      </div>
      {s.notSure && !done && (
        <NotSure onPick={() => { setPick(!s.ans); settle({ ok: false, neutral: true, correctDisplay: s.ans ? "True" : "False" }); }} />
      )}
    </div>
  );
}

/* ---------------- shorttext: typed text ---------------- */
export function Shorttext({ s, settle, onTerm }: P<"shorttext">) {
  const [val, setVal] = useState("");
  const [done, setDone] = useState<null | boolean>(null);
  function submit() {
    if (done !== null || !val.trim()) return;
    // Strip ALL whitespace before comparing: "S, B, A, C" must match "S,B,A,C"
    // and "N - 2" must match "N-2" — both sides get the same treatment, so
    // free-text keys are unaffected.
    const norm = (x: string) => {
      const t = x.replace(/\s+/g, "");
      return s.caseSensitive ? t : t.toLowerCase();
    };
    const ok = [s.ans, ...(s.accept ?? [])].some((a) => norm(a) === norm(val));
    setDone(ok);
    settle({ ok, correctDisplay: s.ans });
  }
  return (
    <div className="flex flex-col gap-3">
      <Q text={s.q} onTerm={onTerm} />
      {s.eq && (
        <div className="rounded-xl bg-paper px-3 py-2.5 font-mono text-[14px] font-bold">
          <Piece text={s.eq} render={s.render ?? "code"} />
        </div>
      )}
      <input
        className={`w-full rounded-2xl border-2 p-3.5 font-mono text-[15px] font-bold outline-none
          ${done === null ? "border-line bg-card focus:border-teal" : done ? GOOD : BAD}`}
        placeholder="type your answer"
        disabled={done !== null}
        value={val}
        onChange={(e) => setVal(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && submit()}
      />
      <button className={CHECK_BTN} disabled={done !== null || !val.trim()} onClick={submit}>
        Check
      </button>
    </div>
  );
}

/* ---------------- match: pair the columns ---------------- */
export function Match({ s, settle, onTerm }: P<"match">) {
  // right side shuffled; pairing is by original index (left[i] ↔ right[i])
  const [right] = useState(() => shuffle(s.right.map((txt, i) => ({ txt, i }))));
  const [pickL, setPickL] = useState<number | null>(null);
  const [lockedL, setLockedL] = useState<Set<number>>(new Set());
  const [lockedR, setLockedR] = useState<Set<number>>(new Set());
  const [flashR, setFlashR] = useState<number | null>(null);
  const [misses, setMisses] = useState(0);

  function pickRight(rIdx: number) {
    if (pickL === null || lockedR.has(rIdx) || flashR !== null) return;
    if (right[rIdx].i === pickL) {
      const nl = new Set(lockedL).add(pickL);
      const nr = new Set(lockedR).add(rIdx);
      setLockedL(nl); setLockedR(nr); setPickL(null);
      if (nl.size === s.left.length) settle({ ok: misses === 0 });
    } else {
      setMisses(misses + 1);
      setFlashR(rIdx);
      setTimeout(() => setFlashR(null), 450);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <Q text={s.q} onTerm={onTerm} />
      <div className="grid grid-cols-2 gap-2.5">
        <div className="flex flex-col gap-2">
          {s.left.map((txt, i) => (
            <button key={i} disabled={lockedL.has(i)}
              className={`${CARD} text-[13px] ${lockedL.has(i) ? GOOD : pickL === i ? "border-teal bg-tealsoft" : ""}`}
              onClick={() => setPickL(i)}>
              <DText text={txt} onTerm={onTerm} />
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          {right.map((r, i) => (
            <button key={i} disabled={lockedR.has(i)}
              className={`${CARD} text-[13px] ${lockedR.has(i) ? GOOD : flashR === i ? BAD : ""}`}
              onClick={() => pickRight(i)}>
              <DText text={r.txt} onTerm={onTerm} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
