"use client";

import { splitEdge, type DuoGraph } from "@/lib/duo";

/** Draws a small teaching graph. Start node = teal ring, goal = gold ring,
 *  h-values as small badges under the node. Directed edges get an arrowhead. */
export function Graph({ g }: { g: DuoGraph }) {
  const CELL = 64;
  const PAD = 34;
  const xs = g.nodes.map((n) => n.x);
  const ys = g.nodes.map((n) => n.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const w = (Math.max(...xs) - minX) * CELL + PAD * 2;
  const h = (Math.max(...ys) - minY) * CELL + PAD * 2 + 8;
  const px = (n: { x: number; y: number }) => ({
    x: (n.x - minX) * CELL + PAD,
    y: (n.y - minY) * CELL + PAD,
  });
  const byId = new Map(g.nodes.map((n) => [n.id, n]));
  const R = 15;
  // wide labels get a pill-shaped node: half-width grows with the id, height stays R
  const rxOf = (id: string) => Math.min(32, Math.max(R, id.length * 3.9 + 5));
  // ellipse radius along a direction (dx, dy) — how far the border sits from centre
  const rAt = (rx: number, dx: number, dy: number) => {
    const len = Math.hypot(dx, dy) || 1;
    const c = dx / len;
    const s = dy / len;
    return (rx * R) / Math.hypot(R * c, rx * s);
  };

  return (
    <div className="mb-3 rounded-2xl border border-line bg-card p-2">
      <svg viewBox={`0 0 ${w} ${h}`} className="mx-auto w-full" style={{ maxWidth: w * 1.4 }} role="img">
        <defs>
          <marker id="dgarrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0,0 L8,4 L0,8 z" fill="#5B6663" />
          </marker>
        </defs>
        {g.edges.map((e, i) => {
          const m = splitEdge(e);
          if (!m) return null;
          const a = byId.get(m[0]);
          const b = byId.get(m[2]);
          if (!a || !b) return null;
          const pa = px(a);
          const pb = px(b);
          // self-loop: a small arc leaving and re-entering the node's top edge
          if (a.id === b.id) {
            return (
              <path
                key={i}
                d={`M ${pa.x + R * 0.7} ${pa.y - R * 0.65} a 9 9 0 1 0 -13 -5`}
                fill="none"
                stroke="#5B6663"
                strokeWidth="2"
                markerEnd={m[1] === ">" ? "url(#dgarrow)" : undefined}
              />
            );
          }
          const dx = pb.x - pa.x;
          const dy = pb.y - pa.y;
          const len = Math.hypot(dx, dy) || 1;
          // trim the line so it meets each node's border, not the centre
          const trim = (p: { x: number; y: number }, s: number) => ({
            x: p.x + (dx / len) * s,
            y: p.y + (dy / len) * s,
          });
          const s = trim(pa, rAt(rxOf(a.id), dx, dy) + 2);
          const t = trim(pa, len - rAt(rxOf(b.id), dx, dy) - 2);
          return (
            <line
              key={i}
              x1={s.x} y1={s.y} x2={t.x} y2={t.y}
              stroke="#5B6663" strokeWidth="2"
              markerEnd={m[1] === ">" ? "url(#dgarrow)" : undefined}
            />
          );
        })}
        {g.nodes.map((n) => {
          const p = px(n);
          const ring = n.id === g.start ? "#0F8A7D" : n.id === g.goal ? "#C99312" : "#5B6663";
          const fill = n.id === g.start ? "#E3F1EF" : n.id === g.goal ? "#FAF0D7" : "#FFFFFF";
          return (
            <g key={n.id}>
              <ellipse cx={p.x} cy={p.y} rx={rxOf(n.id)} ry={R} fill={fill} stroke={ring} strokeWidth={n.id === g.start || n.id === g.goal ? 3 : 2} />
              <text x={p.x} y={p.y + 4.5} textAnchor="middle" fontSize="13" fontWeight="800" fill="#233230" fontFamily="ui-monospace, monospace">
                {n.id}
              </text>
              {n.h !== undefined && (
                <text x={p.x} y={p.y + R + 12} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#8A948F" fontFamily="ui-monospace, monospace">
                  {/* a string badge carries its own label; a bare number gets the h= prefix */}
                  {typeof n.h === "number" ? `h=${n.h}` : n.h}
                </text>
              )}
            </g>
          );
        })}
        {(g.start || g.goal) && (
          <text x={4} y={h - 4} fontSize="9" fontWeight="700" fill="#8A948F" fontFamily="ui-monospace, monospace">
            {g.start ? `start ${g.start}` : ""}{g.start && g.goal ? "  ·  " : ""}{g.goal ? `goal ${g.goal}` : ""}
          </text>
        )}
      </svg>
    </div>
  );
}
