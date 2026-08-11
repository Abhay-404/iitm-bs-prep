// One-shot addendum generator for the 2026-08 bank-errata batch (items 20–21:
// CF S25-q227 and CF J26-q16). Same method as gen-errata-fragment.mjs: reads
// the CURRENT bank, applies reviewer-proven corrections with exactly-once
// find verification, and inserts the entries into the builder's errata block.
import fs from "node:fs";

const bank = JSON.parse(fs.readFileSync("src/content/corporate-finance/questions.json", "utf8"));

const FIXES = [
  {
    id: "corporate-finance-quiz-2-2025-sep-q227",
    note: "the 18-from-half-mishandling story is irreproducible (half dropped gives A=6.25, half doubled gives A=25); replaced with the reviewer plug-back anchor (U(Y)=0.0104; none of A=10/15/18 hit 0.05)",
    repl: [[
      "- **(D) 18.0** — gives $U(Y)=0.14-0.1296=0.010$, far below 5%; this comes from mis-cancelling the ½ (using $A\\sigma^2$ instead of $\\frac12A\\sigma^2$ would double 12.5 to 25, while $2\\times9/1$ arithmetic slips give 18).",
      "- **(D) 18.0** — gives $U(Y)=0.14-0.1296=0.0104$, far below 5%; it reconciles with no clean mishandling of the formula (dropping the ½ entirely gives $A=6.25$; halving the penalty twice gives $A=25$ — neither lands on 18). The plug-back check settles every option: only $A=12.5$ makes $U(Y)$ exactly 0.05.",
    ]],
  },
  {
    id: "corporate-finance-quiz-2-2026-jan-q16",
    note: "75% de-attributed (raw-numerator 0.13/0.16 = 81.25%, not 75%); 25% and 100% pinned to their real half-mishandling routes (A doubled to 8 / halved to 2)",
    repl: [[
      "- **(A) 25%** - the result of using **sigma = 0.04** as if it were already the variance-squared, e.g. dividing by A*sigma^2 with sigma^2 = 0.08, or forgetting the risk premium and using 0.05 in the numerator (0.05/0.16 = 31%). Another route: doubling A to 8 by mishandling the 1/2 in the utility function. Note the 1/2 **cancels** in the first-order condition - do not divide by 2 again.\n- **(C) 75%** - would require A = 8/3 or a risk premium of 0.12, i.e. using the full expected return 0.13 rather than the excess 0.08 combined with other slips.\n- **(D) 100%** - the result of using the raw expected return 0.13 without subtracting rf and rounding, or of A = 2.",
      "- **(A) 25%** - the divide-by-2-again error: mishandling the 1/2 in the utility doubles A to 8, and 0.08/(8 x 0.04) = 25%. Note the 1/2 **cancels** in the first-order condition - do not divide by 2 again.\n- **(C) 75%** - reconciles with no clean slip (even the raw-numerator error 0.13/(4 x 0.04) gives 81.25%, not 75%).\n- **(D) 100%** - the mirror slip: halving A to 2 gives 0.08/(2 x 0.04) = 1.00, i.e. betting everything on the risky asset.",
    ]],
  },
];

let out = "";
for (const fx of FIXES) {
  const q = bank.find((x) => x.id === fx.id);
  if (!q) throw new Error("missing " + fx.id);
  let e = q.explanation;
  for (const [find, repl] of fx.repl) {
    const n = e.split(find).length - 1;
    if (n !== 1) throw new Error(`${fx.id}: find occurs ${n}x :: ${find.slice(0, 80)}`);
    e = e.replace(find, repl);
  }
  out += `  // ERRATUM (2026-08 reviewer batch, addendum): ${fx.note}\n`;
  out += `  ${JSON.stringify(fx.id)}: {\n    explanation: ${JSON.stringify(e)},\n  },\n`;
}

let src = fs.readFileSync("scripts/build-bank-from-solutions.mjs", "utf8");
const marker = "};\nfor (const q of bank) {\n  const p = PATCHES[q.id];";
if (!src.includes(marker)) throw new Error("marker missing");
if (src.includes("corporate-finance-quiz-2-2025-sep-q227")) throw new Error("q227 entry already present — refusing to duplicate");
src = src.replace(marker, out + marker);
fs.writeFileSync("scripts/build-bank-from-solutions.mjs", src, "utf8");
console.log("inserted 2 addendum entries,", out.length, "chars");
