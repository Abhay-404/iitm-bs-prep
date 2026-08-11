"use client";

/** Soft-lock for sections that aren't ready yet: the page still opens and the
 *  real content shows through a blur (a teaser, not a wall), but nothing is
 *  clickable — and a note explains, in Diya's voice, that it's running late. */
export function ComingLate({
  children,
  emoji,
  line,
  sub,
}: {
  children: React.ReactNode;
  emoji: string;
  line: string;
  sub: string;
}) {
  return (
    <div className="relative flex-1">
      <div aria-hidden className="pointer-events-none select-none opacity-80 blur-[5px]">
        {children}
      </div>
      <div className="absolute inset-0 z-10 flex items-center justify-center p-6">
        <div className="-rotate-2 rounded-[24px] border border-line bg-card px-5 py-6 text-center shadow-[0_18px_44px_rgba(18,43,41,.22)]">
          <div className="mb-2 text-[40px]">{emoji}</div>
          <div className="font-display text-[19px] font-extrabold leading-tight">{line}</div>
          <p className="mx-auto mt-2 max-w-[230px] text-[12.5px] leading-relaxed text-muted">{sub}</p>
          <span className="mt-3 inline-block rounded-full border border-[#F4DFB4] bg-goldsoft px-3 py-1 font-mono text-[10.5px] font-bold uppercase tracking-[.12em] text-golddeep">
            coming late&trade;
          </span>
        </div>
      </div>
    </div>
  );
}
