// One-shot generator for the 2026-08 bank-errata batch. Reads the CURRENT
// built banks, applies reviewer-proven prose corrections, verifies each find
// string occurs exactly once, and emits the PATCHES entries to paste into
// build-bank-from-solutions.mjs. Not part of the build; kept for provenance.
import fs from "node:fs";

const FIXES = [
  {
    subj: "software-testing",
    id: "software-testing-quiz-2-2025-may-q25",
    note: "the (2,5) pair is not CACC/GACC-legal either: b = T in both rows (reviewer-proven)",
    repl: [[
      "(This pair is legal for the looser **CACC/GACC**, which is exactly the trap.)",
      "(It is not even a CACC/GACC pair: `b` = T in both rows, so the major clause never flips.)",
    ]],
  },
  {
    subj: "software-testing",
    id: "software-testing-end-term-2026-jan-fn-q11",
    note: "exam figure self-contradicts (code gives deviceId 18, output says 8) — erratum note",
    repl: [[
      "- `configureId(8)` → `deviceId = 18`? No — the accompanying figure states the observed output is `Device = 8`, so the version invoked writes `deviceId`; either way `deviceId` lives only in MasterController, so it is set correctly and printed correctly.",
      "- `configureId(8)` → **erratum in the exam's own figure**: the printed code (`deviceId = id + 10`) would give 18, yet the figure's reported output is `Device = 8` — the two cannot both hold. Either way `deviceId` lives only in MasterController, so it is defined and read consistently; the anomaly being graded does not involve `deviceId`.",
    ]],
  },
  {
    subj: "software-engineering",
    id: "software-engineering-end-term-2024-sep-an-q21",
    note: "0.9 is NOT the highest assessed risk — the figure's maximum is 1.0 (reviewer-noted)",
    repl: [[
      "- **(A) Schedule Slippage**: it has the **highest assessed risk (0.9)**, which is why most candidates pick it. But 0.9 is the *exposure*, inflated by a large impact of 3; its probability is only 0.3. Highest exposure does not mean most likely - it means most damaging overall.",
      "- **(A) Schedule Slippage**: its assessed risk of 0.9 looks dominant (though the figure's true maximum, 1.0, belongs to Insufficient domain knowledge), which is why most candidates pick it. But 0.9 is the *exposure*, inflated by a large impact of 3; its probability is only 0.3. High exposure does not mean most likely - it means most damaging overall.",
    ]],
  },
  {
    subj: "software-engineering",
    id: "software-engineering-quiz-2-2025-jan-q63",
    note: "mis-evaluated exponents: 100^1.05 = 125.9 (not 112.2/269) and semi-detached = 521 = option C (not 426/498)",
    repl: [[
      "- **(A) 303 person-months** is the **organic** result: 2.4 x 100^1.05 = 2.4 x 112.2 = 269 (and near this range), i.e. it comes from picking the wrong, most relaxed mode.\n- **(B) 426 person-months** is the **semi-detached** result: 3.0 x 100^1.12 = 3.0 x 166.0 = 498; values in this band come from using a = 3.0, b = 1.12, again the wrong mode.\n- **(C) 522 person-months** matches no consistent (a, b) pair for 100 KLOC; it is the kind of figure obtained by mixing coefficients (e.g. a = 3.6 with b = 1.12, giving 598) or mis-evaluating the exponent.",
      "- **(A) 303 person-months** is the **organic** result: 2.4 x 100^1.05 = 2.4 x 125.9 = 302, i.e. it comes from picking the wrong, most relaxed mode.\n- **(B) 426 person-months** follows from no consistent (a, b) pair for 100 KLOC; it sits between the organic (302) and semi-detached (521) results and comes from mixing coefficients or mis-evaluating an exponent.\n- **(C) 522 person-months** is the **semi-detached** result: 3.0 x 100^1.12 = 3.0 x 173.8 = 521, again the wrong mode.",
    ]],
  },
  {
    subj: "software-engineering",
    id: "software-engineering-quiz-2-2024-sep-q16",
    note: "same COCOMO family: 523 pm IS the semi-detached result (3.0 x 173.8), not coefficient-mixing; organic = 302 exactly",
    repl: [[
      "- **(A) Rs. 2,61,50,000** corresponds to about 523 person-months - obtained by mixing coefficients (e.g. a = 3.6 with b = 1.12) rather than using a consistent embedded pair.\n- **(B) Rs. 1,51,50,000** corresponds to about 303 person-months, i.e. treating the project as **organic** (2.4 x 100^1.05 ~= 269-303 band). But a sensor/motor-driven controller is never organic.",
      "- **(A) Rs. 2,61,50,000** corresponds to about 523 person-months - the **semi-detached** result (3.0 x 100^1.12 = 3.0 x 173.8 = 521), i.e. the wrong, middle mode for hardware-coupled software.\n- **(B) Rs. 1,51,50,000** corresponds to about 303 person-months, i.e. treating the project as **organic** (2.4 x 100^1.05 = 2.4 x 125.9 = 302). But a sensor/motor-driven controller is never organic.",
    ]],
  },
  {
    subj: "deep-learning",
    id: "deep-learning-quiz-1-2025-may-q47",
    note: "sign slip: dropping the x factor leaves (-1/ln3)*8*0.1875 = -1.365, not +1.365",
    repl: [[
      "- Forgetting the input factor `x` gives `1.365`, wrong.",
      "- Forgetting the input factor `x` gives `-1.365`, wrong (and negative - the sign alone flags the slip).",
    ]],
  },
  {
    subj: "managerial-economics",
    id: "managerial-economics-quiz-2-2025-jan-q234",
    note: "broken trap claim: 9 - Q = Q - 4 gives 6.5 (the KEY), not 6; the true route to 6 is double-wedging both curves",
    extra: { images: [] }, // MERGE: keeps the Ageless image strip from the q223-q239 range entry
    repl: [[
      "- Answering 6 by adding the full Rs 1 to the demand intercept and solving 9 - Q = Q - 4, which double-counts the wedge relative to the correct algebra.",
      "- Answering 6 by imposing the Rs 1 wedge on BOTH curves at once and solving 9 - Q = Q - 3, which double-counts it. (Note that shifting only the demand intercept, 9 - Q = Q - 4, is algebraically identical to the correct wedge and still gives 6.5.)",
    ]],
  },
  {
    subj: "corporate-finance",
    id: "corporate-finance-quiz-1-2025-sep-q58",
    note: "false undiscounted ranking: B (60) is the SMALLEST total; true order C (100) > A (70) > B (60)",
    repl: [[
      "Note the trap: B has the largest **undiscounted** total (Rs 60 lakh vs A's Rs 70 lakh vs C's Rs 100 lakh), and PI ranking can also mislead;",
      "Note that **undiscounted** totals would rank the projects C (Rs 100 lakh) > A (Rs 70 lakh) > B (Rs 60 lakh) - a different order entirely - and PI ranking can also mislead;",
    ]],
  },
  {
    subj: "corporate-finance",
    id: "corporate-finance-quiz-1-2024-sep-q275",
    note: "wrong row: 7000/1.9487171 = 3,592.11 (not 3,591.62); total 8,950.66 rounds to the key 8,951 exactly",
    repl: [
      ["| 7 | 7,000 | 1/1.948717 = 0.513158 | 3,591.62 |", "| 7 | 7,000 | 1/1.948717 = 0.513158 | 3,592.11 |"],
      ["**Total PV** | **8,950.17**", "**Total PV** | **8,950.66**"],
      ["-> 7000/1.9487171 = 3,591.62", "-> 7000/1.9487171 = 3,592.11"],
      [
        "PV = 2,253.94 + 3,104.61 + 3,591.62 = **Rs 8,950** (~ Rs 8,951)\n\nThe closest option is **(D) Rs 8,951**. (The one-rupee gap is rounding in the paper's intermediate factors; no other option is anywhere near.)",
        "PV = 2,253.94 + 3,104.61 + 3,592.11 = **Rs 8,950.66 ~= Rs 8,951**\n\nThis rounds exactly to option **(D) Rs 8,951**; no other option is anywhere near.",
      ],
    ],
  },
  {
    subj: "corporate-finance",
    id: "corporate-finance-quiz-1-2025-sep-q52",
    note: "arithmetic slip: 3 x 0.2 x 0.8^2 = 0.384; the true decomposition of 0.128 is 0.2 x 0.8^2",
    repl: [[
      "- **(B) 0.128** — this is 3 x 0.2 x 0.8^2 (mis-set binomial term for exactly one default), again assuming independence.",
      "- **(B) 0.128** — this is 0.2 x 0.8^2 (a specific bond defaults while the other two survive, under independence), again the wrong dependence assumption.",
    ]],
  },
  {
    subj: "corporate-finance",
    id: "corporate-finance-quiz-1-2024-sep-q277",
    note: "option-B explanation argued the statement true then keyed it false; realigned with the pessimist-SHORT-selling reading (lesson-reviewer adjudicated)",
    repl: [[
      '- **(B)** "A bubble is **less** likely where people can easily switch from buying to selling." The opposite is true, and this is the classic short-selling argument: when pessimists can easily sell (or short), their negative information gets into the price and the overvaluation is corrected. Bubbles are **more** likely where selling/shorting is *restricted*, so prices reflect only the optimists\' views. Easy switching makes bubbles *less* likely - so the statement as written contradicts standard theory.',
      '- **(B)** "A bubble is **less** likely where people can easily switch from buying to selling." Keyed false, and the distinction it blurs is the classic short-selling argument: what curbs a bubble is pessimists being able to **short** - only then does negative information enter the price; bubbles thrive where shorting is *restricted*, so prices reflect only the optimists\' views. Mere ease of *switching between buying and selling* is just liquidity, and liquidity feeds the flippers as much as the sellers - history\'s biggest bubbles lived in the most liquid markets. So easy switching by itself does not make bubbles less likely, and the statement fails.',
    ]],
  },
  {
    subj: "corporate-finance",
    id: "corporate-finance-end-term-2025-sep-fn-q5",
    note: "false route: 1.06 x 1.03 - 1 = 9.18%, not 5.94% — no consistent route produces 5.94%",
    repl: [[
      "- **(C) 5.94%** ≈ 1.06 × 1.03 − 1 arises from *multiplying* the two gross rates instead of dividing — that is the Fisher-style compounding formula, not parity.",
      "- **(C) 5.94%** follows from no consistent parity computation with these rates (multiplying the gross rates, 1.06 × 1.03 − 1, gives 9.18%, not this figure).",
    ]],
  },
  {
    subj: "corporate-finance",
    id: "corporate-finance-end-term-2025-jan-an-q56",
    note: "mis-attribution: 1.09/1.04 - 1 = +4.81%, not +4.59%; +4.59% is the sign-dropped twin of the key",
    repl: [[
      "- **(D) +4.59%** has the correct magnitude but the wrong sign — it is the answer you get by computing `1.09/1.04 - 1` (i.e. treating the *high*-rate currency as the appreciating one, exactly backwards) or by quoting the CNY's appreciation instead of the THB's.",
      "- **(D) +4.59%** has the correct magnitude but the wrong sign — the depreciation quoted as if it were an appreciation. (Note that `1.09/1.04 - 1` is +4.81%, a different number: the reverse-ratio slip does not produce this option.)",
    ]],
  },
  {
    subj: "corporate-finance",
    id: "corporate-finance-end-term-2026-jan-an-q19",
    note: "±4.81% IS 1.09/1.04 - 1 (the sibling sitting's 9%/4% numbers), not a 'mis-specified' computation",
    repl: [[
      "- **(A) -4.81% / (D) 4.81%** - these come from a mis-specified Fisher-style computation, e.g. dividing the differential by a wrong base. The correct exact differential is 0.03/1.05 = 2.857%, not 4.81%.",
      "- **(A) -4.81% / (D) 4.81%** - these are the sibling sitting's numbers: with rates 9% and 4%, 1.09/1.04 - 1 = ±4.81%. No computation with THIS question's 5% and 8% produces them; the correct exact differential is 0.03/1.05 = 2.857%.",
    ]],
  },
  {
    subj: "corporate-finance",
    id: "corporate-finance-quiz-2-2025-jan-q259",
    note: "invented '240 - 200' route; even the no-limited-liability slip gives 95.6, not 40",
    repl: [[
      "- **(D) 40 thousand** — arises from wrongly giving equity $240 - 200$ in the flood state or forgetting limited liability and netting a negative $-250 \\times 0.04 = -10$ against the good state. Under limited liability the flood-state equity payoff is exactly **0**, never negative.",
      "- **(D) 40 thousand** — follows from no consistent claim-splitting with these numbers (even forgetting limited liability gives $0.04(240-490) + 0.96(110) = 95.6$, not 40). Under limited liability the flood-state equity payoff is exactly **0**, never negative.",
    ]],
  },
  {
    subj: "corporate-finance",
    id: "corporate-finance-quiz-2-2026-jan-q22",
    note: "false rounding claim: the forget-recovery route gives 57.14%, which does not 'round to' 58.57%",
    repl: [[
      "- **(D) 58.57%** - the answer when you **forget the 100 recovery** in the failure state: 0.70 D = 440 -> D = 628.57 -> 57.1%; with slightly different rounding of the same error you land near 58.6%. The lender does recover 100, which lowers the promised rate needed.",
      "- **(D) 58.57%** - a near-miss echoing the digits of the correct D = 585.71; note that fully forgetting the 100 recovery gives 0.70 D = 440 -> D = 628.57, i.e. a 57.1% promised rate - a different number. The lender does recover 100, which lowers the promised rate needed.",
    ]],
  },
  {
    subj: "corporate-finance",
    id: "corporate-finance-quiz-2-2025-jan-q256",
    note: "false shortcut: 19% ALSO beats 18%, so beta>1 eliminates only two options, not three",
    repl: [[
      "Since $\\beta > 1$, the required return must exceed the market's 18%. Only 23% does. This is a fast way to eliminate three options immediately.",
      "Since $\\beta > 1$, the required return must exceed the market's 18%, which eliminates 7% and 15% on sight. Of the two survivors, 19% and 23%, only 23% matches scaling the full 10% premium by 1.5.",
    ]],
  },
  {
    subj: "corporate-finance",
    id: "corporate-finance-end-term-2025-sep-fn-q2",
    note: "16,350 hand-wave neutralised: double-discounting both flows gives 17,801, not 16,350",
    repl: [[
      "- **(B) Rs 16,350** is roughly what you get if you (incorrectly) discounted *both* cash flows by two years, or used a much higher rate. Discounting the year-1 flow twice over-penalises it.",
      "- **(B) Rs 16,350** follows from no clean discounting route with these numbers (even discounting *both* flows by two full years gives 17,801) - it is simply a low decoy.",
    ]],
  },
];

const bySubj = {};
for (const f of FIXES) (bySubj[f.subj] ??= []).push(f);
let out = "";
for (const [subj, fixes] of Object.entries(bySubj)) {
  const bank = JSON.parse(fs.readFileSync(`src/content/${subj}/questions.json`, "utf8"));
  for (const fx of fixes) {
    const q = bank.find((x) => x.id === fx.id);
    if (!q) throw new Error(`missing ${fx.id}`);
    let e = q.explanation;
    for (const [find, repl] of fx.repl) {
      const n = e.split(find).length - 1;
      if (n !== 1) throw new Error(`${fx.id}: find-string occurs ${n} times: ${find.slice(0, 60)}`);
      e = e.replace(find, repl);
    }
    out += `  // ERRATUM (2026-08 reviewer batch): ${fx.note}\n`;
    out += `  ${JSON.stringify(fx.id)}: {\n`;
    if (fx.extra) for (const [k, v] of Object.entries(fx.extra)) out += `    ${k}: ${JSON.stringify(v)},\n`;
    out += `    explanation: ${JSON.stringify(e)},\n  },\n`;
  }
}
fs.writeFileSync("scripts/errata-fragment.txt", out, "utf8");
console.log("fragment written:", out.length, "chars,", FIXES.length, "entries");
