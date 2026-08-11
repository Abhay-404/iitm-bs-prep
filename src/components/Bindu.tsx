/** Purely presentational, so it stays a server component and can be used
 *  inside MDX without dragging the whole mascot across the client boundary. */
export function Bindu({ mini = false }: { mini?: boolean }) {
  const s = mini ? 36 : 52;
  return (
    <span
      className="relative inline-block rounded-full bg-teal anim-float shrink-0 align-middle"
      style={{
        width: s,
        height: s,
        boxShadow: "0 4px 0 var(--color-tealdeep), inset -4px -6px 0 rgba(255,255,255,.12)",
      }}
      aria-hidden
    >
      <span
        className="absolute rounded-full bg-white"
        style={{
          top: mini ? 13 : 19,
          left: mini ? 8 : 12,
          width: mini ? 6 : 8,
          height: mini ? 7 : 10,
          boxShadow: `${mini ? 14 : 20}px 0 0 #fff`,
        }}
      />
      <span
        className="absolute border-b-[2.5px] border-white rounded-b-[10px]"
        style={{
          top: mini ? 23 : 33,
          left: mini ? 14 : 20,
          width: mini ? 8 : 12,
          height: mini ? 4 : 6,
        }}
      />
    </span>
  );
}
