"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useProgress } from "@/lib/store";
import { MemePop, type MemeKind } from "./MemePop";

const NAV = [
  { href: "/", icon: "learn", label: "Learn" },
  { href: "/review", icon: "review", label: "Review" },
  { href: "/league", icon: "league", label: "League" },
  { href: "/ask", icon: "ask", label: "Ask" },
];

/** Gradient-shaded nav glyphs: light-to-dark fill, a soft top highlight and a
 *  drop shadow give them depth — the flat emoji they replace read as clutter. */
function NavIcon({ name, on }: { name: string; on: boolean }) {
  const uid = `ni-${name}-${on ? "a" : "i"}`;
  // active = teal body (gold for the league shield); inactive = cool grey
  const [top, bot] = on
    ? name === "league" ? ["#FFCE6B", "#DE9A17"] : ["#3EC3B1", "#0E8478"]
    : ["#C9CFCC", "#9AA39F"];
  const shadow = on ? "drop-shadow(0 2.5px 2px rgba(18,43,41,.30))" : "drop-shadow(0 1px 1px rgba(18,43,41,.12))";
  const grad = (
    <defs>
      <linearGradient id={uid} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={top} />
        <stop offset="1" stopColor={bot} />
      </linearGradient>
    </defs>
  );
  const common = { width: 24, height: 24, viewBox: "0 0 24 24", style: { filter: shadow } };
  switch (name) {
    case "learn": // house
      return (
        <svg {...common}>
          {grad}
          <path d="M12 2.6 21.4 10.2 A1.2 1.2 0 0 1 20.6 12.3 H19.6 V19.8 A1.6 1.6 0 0 1 18 21.4 H14.4 V15.2 A1.1 1.1 0 0 0 13.3 14.1 H10.7 A1.1 1.1 0 0 0 9.6 15.2 V21.4 H6 A1.6 1.6 0 0 1 4.4 19.8 V12.3 H3.4 A1.2 1.2 0 0 1 2.6 10.2 Z" fill={`url(#${uid})`} />
          <path d="M12 4.4 18.6 9.7 H5.4 Z" fill="#fff" opacity=".28" />
        </svg>
      );
    case "review": // circular arrows
      return (
        <svg {...common}>
          {grad}
          <path d="M12 3.2 a8.8 8.8 0 0 1 8.4 6.2 l2-.6 -2.9 4.8 -4.4-3.3 2.2-.7 A5.9 5.9 0 0 0 6.6 8.1 L4.3 6.3 A8.8 8.8 0 0 1 12 3.2 Z" fill={`url(#${uid})`} />
          <path d="M12 20.8 a8.8 8.8 0 0 1 -8.4-6.2 l-2 .6 2.9-4.8 4.4 3.3 -2.2.7 a5.9 5.9 0 0 0 10.7 1.5 l2.3 1.8 A8.8 8.8 0 0 1 12 20.8 Z" fill={`url(#${uid})`} opacity=".82" />
        </svg>
      );
    case "league": // shield + star
      return (
        <svg {...common}>
          {grad}
          <path d="M12 2 20 4.8 V11.2 C20 16.3 16.6 19.9 12 21.6 C7.4 19.9 4 16.3 4 11.2 V4.8 Z" fill={`url(#${uid})`} />
          <path d="M12 3.6 18.5 5.9 V8.2 H5.5 V5.9 Z" fill="#fff" opacity=".25" />
          <path d="M12 8.2 13.2 10.7 15.9 11.1 13.9 13 14.4 15.7 12 14.4 9.6 15.7 10.1 13 8.1 11.1 10.8 10.7 Z" fill="#fff" opacity=".92" />
        </svg>
      );
    default: // ask — chat bubble + sparkle
      return (
        <svg {...common}>
          {grad}
          <path d="M5.4 3.6 H18.6 A2.8 2.8 0 0 1 21.4 6.4 V13.8 A2.8 2.8 0 0 1 18.6 16.6 H12.8 L8.6 20.6 A.8.8 0 0 1 7.2 20 V16.6 H5.4 A2.8 2.8 0 0 1 2.6 13.8 V6.4 A2.8 2.8 0 0 1 5.4 3.6 Z" fill={`url(#${uid})`} />
          <path d="M5.6 4.9 H18.4 A1.6 1.6 0 0 1 20 6.5 V7.6 H4 V6.5 A1.6 1.6 0 0 1 5.6 4.9 Z" fill="#fff" opacity=".22" />
          <path d="M12 6.6 12.9 9 15.3 9.9 12.9 10.8 12 13.2 11.1 10.8 8.7 9.9 11.1 9 Z" fill="#fff" opacity=".95" />
        </svg>
      );
  }
}

/** Persisted state must not render on the server, or hydration mismatches. */
export function useHydrated() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready;
}

export function TopBar({ hello, name }: { hello: string; name: string }) {
  const { xp, streak } = useProgress();
  const ready = useHydrated();
  // tapping a chip pops a random meme — a tiny reward for curiosity
  const [meme, setMeme] = useState<MemeKind | null>(null);
  const pop = (kind: MemeKind) => setMeme(kind);
  return (
    <div className="flex items-center justify-between mb-3">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-full grid place-items-center text-white font-bold text-[15px] bg-gradient-to-br from-teal to-[#31A79C] key-teal">
          D
        </div>
        <div>
          <div className="text-[11px] text-muted leading-none">{hello}</div>
          <div className="text-sm font-bold">{name}</div>
        </div>
      </div>
      <div className="flex gap-1.5">
        <button
          onClick={() => pop("streak")}
          className="press flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-bold font-mono bg-goldsoft text-golddeep border border-[#F4DFB4]"
        >
          <span className="relative inline-block">
            <span className="absolute -inset-1 rounded-full anim-glow bg-[radial-gradient(circle,rgba(246,163,28,.55),transparent_70%)]" />
            🔥
          </span>
          {ready ? streak : 0}
        </button>
        <button
          onClick={() => pop("coins")}
          className="press flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-bold font-mono bg-tealsoft text-teal border border-[#C9E2DF]"
        >
          ◆ {ready ? xp.toLocaleString("en-IN") : 0}
        </button>
      </div>
      {meme && <MemePop kind={meme} onClose={() => setMeme(null)} />}
    </div>
  );
}

export function BottomNav() {
  const path = usePathname();
  // z-20: the nav floats over page content when stuck, so it must sit above
  // in-page overlays like ComingLate's z-10 scrim or taps never reach it
  return (
    <nav className="sticky bottom-0 z-20 -mx-4 mt-auto flex justify-around border-t border-line bg-card pt-2.5 pb-5">
      {NAV.map((n) => {
        const on = n.href === "/" ? path === "/" : path.startsWith(n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            className={`flex flex-col items-center gap-0.5 text-[10px] font-bold ${
              on ? "text-teal" : "text-muted"
            }`}
          >
            <span className={`transition-transform ${on ? "-translate-y-0.5 scale-110" : ""}`}>
              <NavIcon name={n.icon} on={on} />
            </span>
            {n.label}
            {on && <span className="w-3.5 h-[3px] rounded-full bg-teal" />}
          </Link>
        );
      })}
    </nav>
  );
}

/** Mobile-first: full-bleed on a phone, framed as a device on a wide screen. */
export function Shell({ children, nav = true }: { children: React.ReactNode; nav?: boolean }) {
  return (
    <div className="min-h-dvh flex justify-center sm:py-8 sm:px-4">
      {/* overflow-hidden only on the desktop frame: on mobile it would break
          the bottom nav's position:sticky (nav then only shows after a full
          scroll), and the rounded corners it clips exist only at sm+. */}
      <div className="w-full sm:max-w-[380px] sm:rounded-[40px] sm:border-8 sm:border-[#142523] sm:shadow-[0_26px_64px_rgba(18,43,41,.28)] bg-paper sm:overflow-hidden flex flex-col">
        <div className="flex-1 flex flex-col px-4 pt-4 min-h-dvh sm:min-h-[740px]">
          {children}
          {nav && <BottomNav />}
        </div>
      </div>
    </div>
  );
}

export { Bindu } from "./Bindu";
