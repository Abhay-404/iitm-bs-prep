/** Hand-drawn-feeling SVG diagrams for the recurring economics pictures.
 *  Economics is a visual subject; a lesson that describes a curve in words has
 *  already failed. Every diagram is inline SVG — no images, no layout shift,
 *  scales to any phone. */

const C = {
  ink: "#122B29",
  teal: "#0E7C74",
  gold: "#F6A31C",
  coral: "#F4633A",
  line: "#D9D5CB",
  muted: "#75807E",
};

function Frame({
  children,
  x = "quantity",
  y = "cost",
}: {
  children: React.ReactNode;
  x?: string;
  y?: string;
}) {
  return (
    <svg viewBox="0 0 300 210" className="w-full" role="img">
      {/* axes */}
      <line x1="40" y1="175" x2="285" y2="175" stroke={C.ink} strokeWidth="2" />
      <line x1="40" y1="175" x2="40" y2="15" stroke={C.ink} strokeWidth="2" />
      <polygon points="285,175 278,171 278,179" fill={C.ink} />
      <polygon points="40,15 36,22 44,22" fill={C.ink} />
      <text x="288" y="190" fontSize="10" fill={C.muted} textAnchor="end">
        {x}
      </text>
      <text x="34" y="14" fontSize="10" fill={C.muted} textAnchor="end">
        {y}
      </text>
      {children}
    </svg>
  );
}

/** Isoquant + isocost tangency — the picture behind cost minimisation. */
export function IsoquantIsocost({ highlight = true }: { highlight?: boolean }) {
  return (
    <Frame x="labour (L)" y="capital (K)">
      {/* isocost lines, the outer two dashed */}
      <line x1="60" y1="175" x2="40" y2="150" stroke={C.line} strokeWidth="2" strokeDasharray="4 4" />
      <line x1="150" y1="175" x2="40" y2="60" stroke={C.line} strokeWidth="2" strokeDasharray="4 4" />
      <line x1="245" y1="175" x2="40" y2="30" stroke={C.gold} strokeWidth="2.5" />
      <text x="250" y="168" fontSize="9" fill={C.gold} fontWeight="700">
        isocost
      </text>
      {/* isoquant */}
      <path d="M70,160 C110,80 150,55 240,45" fill="none" stroke={C.teal} strokeWidth="2.5" />
      <text x="196" y="38" fontSize="9" fill={C.teal} fontWeight="700">
        isoquant
      </text>
      {highlight && (
        <>
          <circle cx="128" cy="90" r="6" fill={C.coral} />
          <circle cx="128" cy="90" r="11" fill="none" stroke={C.coral} strokeWidth="1.5" opacity=".45" />
          <line x1="128" y1="90" x2="128" y2="175" stroke={C.coral} strokeWidth="1" strokeDasharray="3 3" />
          <line x1="128" y1="90" x2="40" y2="90" stroke={C.coral} strokeWidth="1" strokeDasharray="3 3" />
          <text x="132" y="82" fontSize="10" fill={C.coral} fontWeight="700">
            cheapest
          </text>
          <text x="120" y="190" fontSize="10" fill={C.coral} fontWeight="700">
            L*
          </text>
          <text x="26" y="94" fontSize="10" fill={C.coral} fontWeight="700">
            K*
          </text>
        </>
      )}
    </Frame>
  );
}

/** Budget line with the two intercepts labelled. */
export function BudgetLine({
  xLabel = "fish",
  yLabel = "coconut",
  shift,
}: {
  xLabel?: string;
  yLabel?: string;
  shift?: "pivot" | "parallel";
}) {
  return (
    <Frame x={xLabel} y={yLabel}>
      {shift === "parallel" && (
        <line x1="150" y1="175" x2="40" y2="95" stroke={C.line} strokeWidth="2" strokeDasharray="4 4" />
      )}
      {shift === "pivot" && (
        <line x1="150" y1="175" x2="40" y2="35" stroke={C.line} strokeWidth="2" strokeDasharray="4 4" />
      )}
      <line x1="245" y1="175" x2="40" y2="35" stroke={C.teal} strokeWidth="3" />
      <circle cx="245" cy="175" r="4.5" fill={C.gold} />
      <circle cx="40" cy="35" r="4.5" fill={C.gold} />
      <text x="228" y="192" fontSize="10" fill={C.gold} fontWeight="700">
        I / Pₓ
      </text>
      <text x="46" y="32" fontSize="10" fill={C.gold} fontWeight="700">
        I / P_y
      </text>
      <text x="140" y="95" fontSize="9.5" fill={C.teal} fontWeight="700">
        slope = −Pₓ/P_y
      </text>
    </Frame>
  );
}

/** MC cutting ATC and AVC at their minimum — the "marginal cuts average" idea. */
/** MC, ATC and AVC, PLOTTED from a real cost function rather than drawn by eye.
 *
 *  The previous version was hand-authored bezier paths, and the geometry was
 *  wrong: MC crossed ATC well before ATC's minimum, and MC never met AVC at
 *  all. That matters more than usual here, because lesson 3 uses this picture
 *  to demonstrate the very thing it was contradicting.
 *
 *  A quadratic total cost cannot produce this diagram — it makes AVC a straight
 *  line with no minimum to cut. The textbook shape needs a cubic:
 *      TC  = F + aq - bq^2 + cq^3
 *      AVC = a - bq + cq^2      minimum at q = b/2c
 *      MC  = a - 2bq + 3cq^2
 *      ATC = F/q + AVC
 *  Setting MC = AVC gives 2cq^2 = bq, i.e. q = b/2c — exactly AVC's minimum.
 *  So the crossings are guaranteed by the algebra, not by careful drawing. */
const COST = { F: 60, a: 10, b: 1.2, c: 0.05 };
const avcAt = (q: number) => COST.a - COST.b * q + COST.c * q * q;
const mcAt = (q: number) => COST.a - 2 * COST.b * q + 3 * COST.c * q * q;
const atcAt = (q: number) => COST.F / q + avcAt(q);

export function CostCurves() {
  const Q0 = 4;
  const Q1 = 20;
  const YMAX = 24;
  // plot box inside the Frame's axes
  const px = (q: number) => 60 + ((q - Q0) / (Q1 - Q0)) * 195;
  const py = (v: number) => 170 - (v / YMAX) * 150;

  const plot = (f: (q: number) => number) => {
    const pts: string[] = [];
    for (let i = 0; i <= 60; i++) {
      const q = Q0 + ((Q1 - Q0) * i) / 60;
      const v = f(q);
      if (v > YMAX || v < 0) continue;
      pts.push(`${px(q).toFixed(1)},${py(v).toFixed(1)}`);
    }
    return pts.join(" ");
  };

  // AVC bottoms where MC = AVC; ATC bottoms where MC = ATC. Found numerically
  // so the dots sit on the real crossings whatever the constants become.
  const avcMinQ = COST.b / (2 * COST.c);
  let atcMinQ = Q0;
  for (let i = 1; i <= 2000; i++) {
    const q = Q0 + ((Q1 - Q0) * i) / 2000;
    if (atcAt(q) < atcAt(atcMinQ)) atcMinQ = q;
  }

  return (
    <Frame x="quantity (q)" y="₹ per unit">
      <polyline points={plot(mcAt)} fill="none" stroke={C.coral} strokeWidth="2.5" />
      <polyline points={plot(atcAt)} fill="none" stroke={C.teal} strokeWidth="2.5" />
      <polyline points={plot(avcAt)} fill="none" stroke={C.gold} strokeWidth="2.5" />

      <text x={px(19.2)} y={py(mcAt(19.2)) - 4} fontSize="9" fill={C.coral} fontWeight="700">
        MC
      </text>
      <text x={px(19.4)} y={py(atcAt(19.4)) - 5} fontSize="9" fill={C.teal} fontWeight="700">
        ATC
      </text>
      <text x={px(19.4)} y={py(avcAt(19.4)) + 11} fontSize="9" fill={C.gold} fontWeight="700">
        AVC
      </text>

      {/* the two crossings, each at the bottom of the curve being crossed */}
      <circle cx={px(atcMinQ)} cy={py(atcAt(atcMinQ))} r="4.5" fill={C.teal} />
      <circle cx={px(avcMinQ)} cy={py(avcAt(avcMinQ))} r="4.5" fill={C.gold} />
      <text x={px(atcMinQ) + 7} y={py(atcAt(atcMinQ)) - 6} fontSize="8.5" fill={C.ink} fontWeight="700">
        lowest ATC
      </text>
      <text x={px(avcMinQ) - 4} y={py(avcAt(avcMinQ)) + 15} fontSize="8.5" fill={C.ink} fontWeight="700">
        lowest AVC
      </text>
    </Frame>
  );
}

/** Perfect substitutes vs Leontief vs Cobb-Douglas isoquant shapes. */
export function TechnologyShapes() {
  return (
    <svg viewBox="0 0 300 120" className="w-full" role="img">
      {[
        { x: 0, label: "linear", d: "M20,90 L80,25" },
        { x: 100, label: "Leontief", d: "M120,25 L120,72 L180,72" },
        { x: 200, label: "Cobb-Douglas", d: "M220,90 C240,45 250,32 280,25" },
      ].map((s) => (
        <g key={s.label}>
          <line x1={s.x + 18} y1="92" x2={s.x + 88} y2="92" stroke={C.ink} strokeWidth="1.5" />
          <line x1={s.x + 18} y1="92" x2={s.x + 18} y2="22" stroke={C.ink} strokeWidth="1.5" />
          <path d={s.d} fill="none" stroke={C.teal} strokeWidth="2.5" />
          <text x={s.x + 52} y="112" fontSize="9.5" fill={C.muted} textAnchor="middle" fontWeight="600">
            {s.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

export const DIAGRAMS = {
  "isoquant-isocost": IsoquantIsocost,
  "budget-line": BudgetLine,
  "budget-line-pivot": () => <BudgetLine shift="pivot" />,
  "budget-line-parallel": () => <BudgetLine shift="parallel" />,
  "cost-curves": CostCurves,
  "technology-shapes": TechnologyShapes,
} as const;

export type DiagramName = keyof typeof DIAGRAMS;

export function Diagram({ name }: { name: string }) {
  const Cmp = DIAGRAMS[name as DiagramName];
  if (!Cmp) return null;
  return (
    <div className="rounded-[20px] border border-line bg-card p-3">
      <Cmp />
    </div>
  );
}
