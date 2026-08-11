/** Build a subject's question bank straight from its solutions/ markdown.
 *
 *  The solution files are the richest source we have: full stems, options with
 *  the key marked, worked explanations, figure images already extracted to
 *  assets/, and — crucially — "Shared context" blocks that preserve the
 *  multi-part preambles the PDF parser used to drop (72 questions needed hand
 *  repair in Managerial Economics because the bank was built before these
 *  files existed).
 *
 *  Usage:
 *    node scripts/build-bank-from-solutions.mjs <solutions-subject-dir> <subject-slug> [exam-filter]
 *  e.g.
 *    node scripts/build-bank-from-solutions.mjs "../solutions/AI-Search-Methods-for-Problem-Solving" ai-search Quiz-1
 *
 *  Writes:  src/content/<slug>/questions.json
 *  Copies:  referenced figures -> public/duo-assets/<slug>/
 */
import fs from "node:fs";
import path from "node:path";

const [, , srcDirArg, slug, examFilter] = process.argv;
if (!srcDirArg || !slug) {
  console.error("usage: node build-bank-from-solutions.mjs <solutions-dir> <slug> [exam]");
  process.exit(1);
}
const SRC = path.resolve(srcDirArg);
const OUT_DIR = path.resolve("src", "content", slug);
const ASSET_OUT = path.resolve("public", "duo-assets", slug);
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(ASSET_OUT, { recursive: true });

const files = [];
for (const term of fs.readdirSync(SRC)) {
  const dir = path.join(SRC, term);
  if (!fs.statSync(dir).isDirectory() || term === "assets") continue;
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith(".md")) continue;
    // "<Exam>__<label>.md"; End-Term labels start FN_/AN_ for the session
    const exam = f.split("__")[0];
    if (examFilter && exam !== examFilter) continue;
    const session = /__(FN|AN)[_-]/.exec(f)?.[1]?.toLowerCase() ?? null;
    files.push({ term, exam, session, file: path.join(dir, f) });
  }
}
files.sort((a, b) => a.term.localeCompare(b.term));

const bank = [];
const copied = new Set();
let imgTotal = 0;

// UTF-8-read-as-cp1252 artifacts pervade the SE/ST source extracts; purely
// cosmetic, keys unaffected. Applied to every text field of every subject.
function demojibake(s) {
  return String(s)
    .replace(/â€™/g, "'").replace(/â€˜/g, "'")
    .replace(/â€œ/g, '"').replace(/â€/g, '"').replace(/â€/g, '"')
    .replace(/â†’/g, "→").replace(/â€¢/g, "•").replace(/â€"/g, "—")
    .replace(/Â»/g, "»").replace(/Â°/g, "°").replace(/Â½/g, "½")
    .replace(/Â /g, " ").replace(/Â/g, "");
}

function harvestImages(text) {
  const imgs = [];
  const clean = text.replace(/!\[[^\]]*\]\(\.\.\/assets\/([^)]+)\)/g, (_, name) => {
    imgs.push(name.trim());
    return "";
  });
  return { clean: clean.replace(/\n{3,}/g, "\n\n").trim(), imgs };
}

function copyAsset(name) {
  if (copied.has(name)) return;
  const from = path.join(SRC, "assets", name);
  if (!fs.existsSync(from)) {
    console.warn(`  MISSING asset: ${name}`);
    return;
  }
  fs.copyFileSync(from, path.join(ASSET_OUT, name));
  copied.add(name);
}

for (const { term, exam, session, file } of files) {
  // some solution files are CRLF; without this, stems carry literal \r
  const md = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const sections = md.split(/\n(?=## )/);

  // shared context carries forward over the questions that follow it
  let ctx = null; // { text, imgs }

  for (const sec of sections) {
    const shared = /^## Shared context/.exec(sec);
    if (shared) {
      const body = sec.replace(/^## [^\n]*\n/, "");
      const { clean, imgs } = harvestImages(body.split(/\n---\s*$/)[0]);
      ctx = { text: clean, imgs };
      continue;
    }

    const qm = /^## Question (\d+)/.exec(sec);
    if (!qm) continue;
    const qnum = qm[1];

    const typeM = /\*\s*(MCQ|MSQ|NAT|SA|True\/False|TF)\s*·\s*([\d.]+)\s*marks?\s*\*/i.exec(sec);
    const type = (typeM?.[1] ?? "MCQ").toLowerCase().replace("true/false", "tf");
    const marks = typeM ? parseFloat(typeM[2]) : 1;
    // 0-mark items are feedback/survey questions, not exam content
    if (marks === 0) continue;

    const ansIdx = sec.indexOf("### Answer");
    const explIdx = sec.indexOf("### Explanation");
    if (ansIdx === -1) { console.warn(`  ${term} Q${qnum}: no Answer section — skipped`); continue; }

    const head = sec.slice(0, ansIdx);
    const ansBlock = sec.slice(ansIdx, explIdx === -1 ? undefined : explIdx);
    let expl = explIdx === -1 ? "" : sec.slice(explIdx).replace(/^### Explanation\s*/, "");
    // strip the verification footer chrome; keep the reasoning
    expl = expl
      .replace(/✅ \*\*Verified\*\*[^\n]*\n?/g, "")
      .replace(/> ℹ️[^\n]*(\n>[^\n]*)*/g, "")
      .replace(/\n---\s*$/g, "")
      .trim();

    // options: "- **(A)** text" (multi-line option text runs to the next option)
    const optRe = /^- \*\*\(([A-Z])\)\*\*\s*([\s\S]*?)(?=^- \*\*\(|^###|\s*$)/gm;
    const options = [];
    let om;
    while ((om = optRe.exec(head)))
      options.push({
        letter: om[1],
        // option-embedded image refs never resolve in the app (../assets/ paths,
        // files not copied) — replace with a marker; the real content is always
        // transcribed inside the explanation
        text: om[2].trim().replace(/!\[[^\]]*\]\([^)]*\)/g, "[image option — see the worked solution]").replace(/\s+/g, " "),
      });

    // stem = header body minus the type line and the option list
    let stemRaw = head
      .replace(/^## [^\n]*\n/, "")
      .replace(/\*\s*(MCQ|MSQ|NAT|SA|True\/False|TF)\s*·[^*]*\*/i, "");
    const firstOpt = stemRaw.search(/^- \*\*\(/m);
    if (firstOpt !== -1) stemRaw = stemRaw.slice(0, firstOpt);
    const { clean: stem, imgs: stemImgs } = harvestImages(stemRaw);

    // answer: every "**(X)**" in the answer block; NAT/SA fall back to the raw text
    const ansLetters = [...ansBlock.matchAll(/\*\*\(([A-Z])\)\*\*/g)].map((m) => m[1]);
    const ansText = (ansBlock
      .replace(/^### Answer\s*/, "")
      .replace(/\*\*/g, "")
      .trim()
      .split("\n")[0]
      ?.trim() ?? "")
      .replace(/^`|`$/g, "");

    for (const o of options) o.correct = ansLetters.includes(o.letter);
    if (options.length && !ansLetters.length)
      console.warn(`  ${term} Q${qnum}: options present but no keyed letter — check by hand`);

    const images = [...(ctx?.imgs ?? []), ...stemImgs];
    images.forEach(copyAsset);
    imgTotal += images.length;

    const sess = session ? `-${session}` : "";
    for (const o of options) o.text = demojibake(o.text);
    expl = demojibake(expl);
    bank.push({
      id: `${slug}-${exam.toLowerCase()}-${term.toLowerCase()}${sess}-q${qnum}`,
      exam,
      term,
      // NAT answers are numbers; SA answers are strings (paths like "S,B,A,C")
      type: type === "nat" ? "numeric" : type === "sa" ? "shorttext" : type,
      marks,
      stem: demojibake(ctx ? `${ctx.text}\n\n${stem}`.trim() : stem),
      options: options.map(({ text, correct }) => ({ text, correct })),
      answer: options.length
        ? options.filter((o) => o.correct).map((o) => o.text).join(" | ")
        : demojibake(ansText),
      explanation: expl,
      images: images.map((n) => `/duo-assets/${slug}/${n}`),
      source: { paper: path.basename(file, ".md"), term, exam },
    });
  }
}

// Hand-recovered questions: truncated in the source PDFs but with content
// surviving in figures (viewed) and group context. Keys are DERIVED (no
// printed key exists) — each explanation says so and shows the derivation.
const ADDITIONS = [
  {
    id: "deep-learning-quiz-2-2024-sep-q91",
    exam: "Quiz-2", term: "2024-Sep", type: "shorttext", marks: 1,
    stem: "2024-Sep CNN stack (shared architecture): ConvLayer2 outputs a 56×56×64 volume; PoolLayer2 is 2×2 max-pooling with stride 2, no padding.\n\nWhat is the feature-map volume (total number of values) after applying PoolLayer2 to the output of ConvLayer2?",
    options: [], answer: "50176",
    explanation: "**Derived key — the source PDF truncated this question; its text survives in the figure and the answer follows from the shared architecture (no printed key exists).**\n\nA 2×2 pool with stride 2 halves each spatial axis and never touches depth: 56×56×64 → 28×28×64. Volume = 28 × 28 × 64 = **50,176**. The classic error is dropping the depth (28×28 = 784) or pooling the depth as well.",
    images: ["2024T3-Quiz2_p11_76a268ecd5.jpeg"],
    source: { paper: "Quiz-2__2024T3_Quiz2", term: "2024-Sep", exam: "Quiz-2" },
  },
  {
    id: "deep-learning-quiz-2-2025-jan-q89",
    exam: "Quiz-2", term: "2025-Jan", type: "shorttext", marks: 1,
    stem: "Layer (3.1) of the network is a Maxpooling layer with F = 3, S = 1, P = 1.\n\nWhat is the total number of parameters in this layer?",
    options: [], answer: "0",
    explanation: "**Derived key — the source PDF truncated this question; its text survives in the figure (no printed key exists).**\n\nPooling applies a fixed function (take the max); there is nothing to learn, whatever F, S and P are. Parameters = **0**.",
    images: ["2025T1-Quiz2_p13_b3660c65b1.jpeg"],
    source: { paper: "Quiz-2__2025T1_Quiz2", term: "2025-Jan", exam: "Quiz-2" },
  },
  {
    id: "deep-learning-quiz-2-2025-may-q248",
    exam: "Quiz-2", term: "2025-May", type: "shorttext", marks: 4,
    stem: "Continuation of the Q246–Q247 convolution setup: input X is convolved (no flip) with the 3×3 kernel W, giving the 2×2 feature map [[5,3],[3,4]]; max-pooling outputs ŷ = 5 (the top-left window wins); the true label is y = 4 and the loss is L = ½(ŷ − y)².\n\nCompute ∂L/∂W₁₃.",
    options: [], answer: "2",
    explanation: "**Derived key — the source PDF truncated this question; the ask survives in figure `2025T2-Quiz2_p10_bdbdf129bc.jpeg` and the data in the Q246/Q247 group (no printed key exists).**\n\n∂L/∂ŷ = ŷ − y = 1. Max-pooling routes the gradient only to the winning window (top-left). Within that window, W₁₃ multiplies X's entry at row 1, column 3, which equals 2. So ∂L/∂W₁₃ = 1 × 2 = **2**. Forgetting the max-pool routing (summing every window) or using the average-pool ¼ are the planted errors.",
    images: ["2025T2-Quiz2_p10_bdbdf129bc.jpeg"],
    source: { paper: "Quiz-2__2025T2_Quiz2", term: "2025-May", exam: "Quiz-2" },
  },
];
for (const q of ADDITIONS) {
  if (!q.id.startsWith(`${slug}-`)) continue; // additions are per-subject
  if (q.exam && examFilter && q.exam !== examFilter) continue;
  q.images.forEach(copyAsset);
  q.images = q.images.map((n) => `/duo-assets/${slug}/${n}`);
  bank.push(q);
}

// Hand-verified corrections for known extraction defects, applied after parse
// so they survive every rebuild. Each entry documents its evidence.
const PATCHES = {
  // 2025-Jan Deep-Learning context collapse: the shared image on q253–q265 is
  // ONLY the momentum context (β=0.8, η=0.1) — correct for q253/q254, wrong
  // and misleading for the PLA/sigmoid/FFN groups that follow. Their real
  // givens live in the explanations and are restated by the lessons.
  ...Object.fromEntries(
    [255, 256, 257, 258, 259, 260, 261, 262, 263, 264, 265].map((n) => [
      `deep-learning-quiz-1-2025-jan-q${n}`,
      { images: [] },
    ]),
  ),
  // answer field carried extraction junk ("Sub-Section Number :", ids…);
  // the real key is Nil — Hill Climbing stalls short of G (the explanation
  // and the four sibling sittings all agree).
  "ai-search-quiz-1-2024-jan-q32": { answer: "Nil" },
  // same junk; the real keys are the two PMX children. First child as the
  // canonical answer — lessons must offer the second via `accept`.
  "ai-search-quiz-1-2024-jan-q36": { answer: "E,L,D,F,H,A,C,K,G,I,J,B" },
  // ---- Deep-Learning Quiz-2 / End-Term repairs (2026-08 corpus analyses;
  // every claim verified against viewed figures and recomputation) ----
  // malformed band: source key "0.64 to 74" — upper bound lost its decimal
  // (soft-target CE ≈ 0.690); as stored, 5 or 50 would grade correct.
  "deep-learning-quiz-2-2025-may-q236": { answer: "0.64 to 0.74" },
  // shared-context collapse: the S24 AdaGrad setup image (L(w)=w², η=1, w₀=2)
  // belongs to q70–q72 only; q73–q81 are independent items mis-wearing it.
  ...Object.fromEntries([73, 74, 75, 76, 77, 78, 79, 80, 81].map((n) => [
    `deep-learning-quiz-2-2024-sep-q${n}`, { images: [] },
  ])),
  // J25 conv X/K matrices image belongs to q75–q77 only; q78–q88 (AdaGrad
  // trace + Inception group, whose givens live in their explanations) don't.
  ...Object.fromEntries([78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88].map((n) => [
    `deep-learning-quiz-2-2025-jan-q${n}`, { images: [] },
  ])),
  // M25 L2-regularization context belongs to q240–q242; the ReLU-chain group
  // q243–q245's own figure is missing everywhere (givens in explanations).
  ...Object.fromEntries([243, 244, 245].map((n) => [
    `deep-learning-quiz-2-2025-may-q${n}`, { images: [] },
  ])),
  // 2026-Jan End-Term group-parser collapse: wrong shared context prepended
  // to unrelated standalone questions (stem text kept; images stripped).
  ...Object.fromEntries([8, 9, 11, 12].map((n) => [
    `deep-learning-end-term-2026-jan-an-q${n}`, { images: [] },
  ])),
  ...Object.fromEntries([12, 13, 20, 21].map((n) => [
    `deep-learning-end-term-2026-jan-fn-q${n}`, { images: [] },
  ])),
  // M-q121 (skip connections) carries the toy-RNN group's preamble figure
  // (p12) — unrelated; the lesson restates the block equations in full.
  "deep-learning-end-term-2025-may-an-q121": { images: [] },
  // 2025-Sep FN Bahdanau group: official key bands are PROVABLY impossible for
  // the printed data (h₁=(2,0), h₂=(0,2), h₃=(1,3), s=(2,1), U=W=I, V=(1,1) —
  // figure FN-2025T3-FN_p10_d9c2b218d1.png). score(h₁)=tanh(4)+tanh(1)=1.76
  // (key band 1.84–1.92 unreachable); α₁=0.29 and MUST be < 1/3 as the smallest
  // score (key 0.39–0.47 impossible); sum(c)=2+2α₃ ∈ (2,4] (key 1.68–1.76
  // impossible for ANY score fn). Bands re-centred on the printed-data answers,
  // same width as the paper's own tolerance.
  "deep-learning-end-term-2025-sep-fn-q16": { answer: "1.72 to 1.80" },
  "deep-learning-end-term-2025-sep-fn-q17": { answer: "0.25 to 0.33" },
  "deep-learning-end-term-2025-sep-fn-q18": { answer: "2.68 to 2.76" },
  // the four option images are missing from assets (0 of 4 hashes exist), so
  // the options could never render. Rebuilt as text per the corpus analysis;
  // the recorded key ("None of these") is retained but was flagged shaky —
  // the lesson author must re-derive it from the problem-statement figure.
  "ai-search-quiz-1-2025-jan-q4": {
    options: [
      { text: "01/10", correct: false },
      { text: "10/10", correct: false },
      { text: "11/10", correct: false },
      { text: "None of these", correct: true },
    ],
    answer: "None of these",
  },
  // ---- Software-Engineering Quiz-2 / End-Term repairs (2026-08 corpus
  // analyses; every claim verified against viewed figures / raw extracts) ----
  // 2025-May Q110: option (A) is BLANK in the source extract (raw file shows
  // "- **(A)** " with no text). Key is (B)+(C); the empty option is undisplayable.
  "software-engineering-quiz-2-2025-may-q110": {
    options: [
      { text: "Seller and Inventory have an association relationship", correct: true },
      { text: "Inventory and InventoryInterface have a dependency relationship", correct: true },
      { text: "Seller and InventoryInterface have a composition relationship", correct: false },
    ],
    answer: "Seller and Inventory have an association relationship | Inventory and InventoryInterface have a dependency relationship",
  },
  // 2026-Jan q18: inline code tokens were extracted into 5 images
  // (Sw-Engg_p7_*: "Product", "price", "name", "getPrice()", "setPrice()"),
  // leaving gaps mid-sentence. Tokens viewed and restored; images no longer needed.
  "software-engineering-quiz-2-2026-jan-q18": {
    stem: "A developer designs a `Product` class with private data like `price` and `name`, and allows access only through methods such as `getPrice()` and `setPrice()`.\nThis describes which of the following object-oriented programming concepts?",
    images: [],
  },
  // 2026-Jan q20: the two code lines lived only in Sw-Engg_p8_1542a49629.png
  // ("interest = balance * 0.5") and Sw-Engg_p8_e288c32d6c.png
  // ("interest = balance * 0.05"). Both viewed; the item is meaningless without them.
  "software-engineering-quiz-2-2026-jan-q20": {
    stem: "A banking application calculates interest. Due to a wrong formula in the code, the system produces an incorrect interest amount for customers.\nIn the same banking application, the developer finds that the line\n`interest = balance * 0.5`\nwas written instead of\n`interest = balance * 0.05`\nThis incorrect line is an example of:",
    images: [],
  },
  // 2026-Jan q23: class name and method signature were extracted into
  // Sw-Engg_p9_e98f49443b.png ("OrderService", listed TWICE) and
  // Sw-Engg_p9_ac5316f8c0.png ("placeOrder(product, seller)"). Both viewed.
  "software-engineering-quiz-2-2026-jan-q23": {
    stem: "An e-commerce system performs the following steps when a customer places an order:\n1. Create an Order\n2. Notify the Seller\n3. Call Packaging\n4. Call Delivery\nOriginally, every client had to call all these classes in the correct sequence.\nTo simplify this, a new class `OrderService` was created with a method:\n`placeOrder(product, seller)`\nThis method internally creates all required objects and executes all steps in order.\nWhich design pattern is being used?",
    images: [],
  },
  // 2026-Jan q24: interface name + four method names were extracted into 8 image
  // refs (Sw-Engg_p9_e98f49443b "OrderService" twice, p9_14473aeebf "placeOrder()",
  // p9_662b12e631 "notifySeller()", p9/p10_dca2594b41 "packItem()",
  // p9/p10_c403837978 "shipItem()" — the last two duplicated across pages).
  // All viewed; the four bullet points in the stem were empty without them.
  "software-engineering-quiz-2-2026-jan-q24": {
    stem: "A software company builds a system to process both physical books and e-books.\nThe interface `OrderService` contains the following methods:\n- `placeOrder()`\n- `notifySeller()`\n- `packItem()`\n- `shipItem()`\nThe e-book module must implement `packItem()` and `shipItem()` even though they do nothing.\nWhich principle is violated?",
    images: [],
  },
  // SE ET 2024-Sep q31: option D extracted as "907 person-month Sw Testing" —
  // "Sw Testing" is a page-header fragment glued during extraction (raw file
  // End-Term__AN_2024T3_AN.md, Question 31). Real option: "907 person-month".
  "software-engineering-end-term-2024-sep-an-q31": {
    options: [
      { text: "1467 person-month", correct: true },
      { text: "491 person-month", correct: false },
      { text: "524 person-month", correct: false },
      { text: "907 person-month", correct: false },
    ],
  },
  // ---- Software-Testing Quiz-1 repairs (2026-08 corpus analysis; every claim
  // verified against viewed figures and recomputation) ----
  // 2025-Jan group collapse: q33–q41 all wear the QueueBuffer figure, which is
  // correct ONLY for q33/q34. q35–q38 (x/y/z data-flow group) and q39–q41
  // (6-node CFG group) have their real data only in the explanations; the
  // per-question ask-line images (p10/p11) are kept where they carry the ask.
  "software-testing-quiz-1-2025-jan-q35": { images: ["/duo-assets/software-testing/2025T1-Quiz1_p10_f3e9764652.jpeg"] },
  "software-testing-quiz-1-2025-jan-q36": { images: ["/duo-assets/software-testing/2025T1-Quiz1_p10_f2f3579c58.jpeg"] },
  "software-testing-quiz-1-2025-jan-q37": { images: ["/duo-assets/software-testing/2025T1-Quiz1_p11_d69067907c.jpeg"] },
  "software-testing-quiz-1-2025-jan-q38": { images: ["/duo-assets/software-testing/2025T1-Quiz1_p11_c78988553f.jpeg"] },
  ...Object.fromEntries([39, 40].map((n) => [
    `software-testing-quiz-1-2025-jan-q${n}`, { images: [] },
  ])),
  // q41: same figure strip as q39/q40, PLUS option D carries extraction junk
  // "Sem2 English2" glued from an adjacent booklet page; text otherwise verbatim.
  "software-testing-quiz-1-2025-jan-q41": {
    images: [],
    options: [
      { text: "It satisfies node coverage, but not edge coverage.", correct: false },
      { text: "It satisfies node coverage and edge coverage, but not edge-pair coverage.", correct: true },
      { text: "It satisfies node edge-pair coverage, but not prime path coverage.", correct: false },
      { text: "It satisfies prime path coverage.", correct: false },
    ],
  },
  // J-q34 options were images (0 texts stored); transcribed in the explanation
  // and consistent with the QueueBuffer code figure (viewed).
  "software-testing-quiz-1-2025-jan-q34": {
    options: [
      { text: "isEmpty() method does not result in a change of state.", correct: true },
      { text: "(!isEmpty()) is the precondition for the transition {[null],[obj],[obj]} -> {[obj],[obj],[obj]}.", correct: false },
      { text: "The transition {[null],[obj],[obj]} -> {[obj],[obj],[obj]} is triggered by dequeue().", correct: false },
      { text: "The transition {[null],[null],[null]} -> {[null],[null],[obj]} is triggered by enqueue().", correct: true },
    ],
    answer: "isEmpty() method does not result in a change of state. | The transition {[null],[null],[null]} -> {[null],[null],[obj]} is triggered by enqueue().",
  },
  // 2025-May q30 (edge-pair TR count): official key 10 is figure-PROVEN wrong —
  // the viewed figure (2025T2-Quiz1_p10_2ca00b1bca.jpeg) has a self-loop 5→5,
  // so Σ indeg×outdeg = 11 including the pair [5,5,5]. The course's own
  // doctrine (S-q192, JA-q8, MY-q7) requires [n,n,n]; 10 is derivable only by
  // dropping it. Key corrected to 11 (option B).
  "software-testing-quiz-1-2025-may-q30": {
    options: [
      { text: "12", correct: false },
      { text: "11", correct: true },
      { text: "9", correct: false },
      { text: "10", correct: false },
    ],
    answer: "11",
  },
  // S-q200 options were images; texts transcribed in the explanation.
  "software-testing-quiz-1-2025-sep-q200": {
    options: [
      { text: "defined at vi, used at vj, and there exists a path to reach vj from vi", correct: false },
      { text: "defined at vi, used at vj, and there exists a def-clear path to reach vj from vi", correct: true },
      { text: "defined at vj, used at vi, and there exists a def-clear path to reach vj from vi", correct: false },
      { text: "defined at vj, used at vi, and there exists a path to reach vj from vi", correct: false },
    ],
    answer: "defined at vi, used at vj, and there exists a def-clear path to reach vj from vi",
  },
  // S-q201 options were images; texts transcribed. NOTE: the stem is missing
  // from the source PDF and the key (D, "at most k") contradicts the bank's own
  // derivation (B, "at least k") — correct-flag left ON THE PAPER'S KEY pending
  // a coordinator ruling.
  "software-testing-quiz-1-2025-sep-q201": {
    options: [
      { text: "There are exactly k test requirements for All-Uses Coverage.", correct: false },
      { text: "There are at least k test requirements for All-Uses Coverage.", correct: false },
      { text: "There are k-1 test requirements for All-Uses Coverage.", correct: false },
      { text: "There are at most k test requirements for All-Uses Coverage.", correct: true },
    ],
    answer: "There are at most k test requirements for All-Uses Coverage.",
  },
  // S-q204 options were images; the four are testCase1()–testCase4(); key 2 & 4
  // (recomputed from the addVectors off-by-one trace).
  "software-testing-quiz-1-2025-sep-q204": {
    options: [
      { text: "testCase1()", correct: false },
      { text: "testCase2()", correct: true },
      { text: "testCase3()", correct: false },
      { text: "testCase4()", correct: true },
    ],
    answer: "testCase2() | testCase4()",
  },
  // JA-q15 options were images; key 3 & 4 (hasEven trace recomputed).
  "software-testing-quiz-1-2026-jan-q15": {
    options: [
      { text: "testCase1()", correct: false },
      { text: "testCase2()", correct: false },
      { text: "testCase3()", correct: true },
      { text: "testCase4()", correct: true },
    ],
    answer: "testCase3() | testCase4()",
  },
  // MY-q15 options were images; key 1 & 4 (sumPositiveNumbers trace recomputed;
  // the bank explanation itself records the option→testCase alignment).
  "software-testing-quiz-1-2026-may-q15": {
    options: [
      { text: "testCase1()", correct: true },
      { text: "testCase2()", correct: false },
      { text: "testCase3()", correct: false },
      { text: "testCase4()", correct: true },
    ],
    answer: "testCase1() | testCase4()",
  },
  // JA-q13: numeric glyphs were stripped from the option texts (0, >= 3, >= 2);
  // full texts recovered in the explanation.
  "software-testing-quiz-1-2026-jan-q13": {
    options: [
      { text: "It consists of a single vertex with in-degree 0 (initial vertex).", correct: true },
      { text: "It consists of a single vertex with in-degree or out-degree >= 3.", correct: false },
      { text: "It consists of a single vertex with in-degree and out-degree as 1.", correct: true },
      { text: "It is a maximal chain of length >= 2.", correct: false },
    ],
    answer: "It consists of a single vertex with in-degree 0 (initial vertex). | It consists of a single vertex with in-degree and out-degree as 1.",
  },
  // MY-q14: ">= 2" glyph stripped from option B.
  "software-testing-quiz-1-2026-may-q14": {
    options: [
      { text: "Every chain is also a valid DD-path.", correct: false },
      { text: "It can be a single vertex with out-degree >= 2.", correct: true },
      { text: "It cannot consist of only the final vertex.", correct: false },
      { text: "It can consist of only the initial vertex.", correct: true },
    ],
    answer: "It can be a single vertex with out-degree >= 2. | It can consist of only the initial vertex.",
  },
  // MY-q11: the variable glyph "x" was stripped from the stem and all options;
  // the 5 attached images are 5 copies of the same one-glyph picture — useless.
  "software-testing-quiz-1-2026-may-q11": {
    stem: "Which of the following options correctly describes All-Uses Coverage criterion for a variable x?",
    images: [],
    options: [
      { text: "At least one definition of x must reach at least one use.", correct: false },
      { text: "Each definition of x must reach at least one possible use.", correct: false },
      { text: "At least one definition of x must reach every possible use.", correct: false },
      { text: "Each definition of x must reach every possible use.", correct: true },
    ],
    answer: "Each definition of x must reach every possible use.",
  },
  // MY-q8: stem glyph dropped and the same figure attached 4×; the ask is fully
  // textual once "G" is restored.
  "software-testing-quiz-1-2026-may-q8": {
    stem: "Consider a control flow graph G. In which of the following types of testing, the number of test requirements (TRs) is equal to the cyclomatic complexity of G?",
    images: [],
  },
  // JA-q16–q18: stems are fragment-shredded ("Set of vertices • Set of edges…")
  // with the actual V/E sets living in five formula images (viewed). Restate as
  // text; keep images empty since the stem now carries everything.
  ...Object.fromEntries([
    ["q16", "How many test requirements are there for edge-pair coverage?"],
    ["q18", "What is the cyclomatic complexity of the given CFG?"],
  ].map(([q, ask]) => [
    `software-testing-quiz-1-2026-jan-${q}`,
    {
      stem: `Consider the control flow graph (CFG) G = {V, E}, where V = {1, 2, 3, 4, 5, 6}, E = {(1,2), (2,3), (2,4), (3,5), (4,5), (5,2), (5,6)}, initial vertex 1, final vertex 6.\n\n${ask}`,
      images: [],
    },
  ])),
  // JA-q17 (prime path TR count): same fragment-shredded stem restore as
  // q16/q18, PLUS the official key 12 is figure-PROVEN wrong — the viewed
  // figure formulas give E={(1,2),(2,3),(2,4),(3,5),(4,5),(5,2),(5,6)} and
  // exhaustive enumeration yields exactly 10 prime paths (6 cycle rotations +
  // [3,5,2,4] + [4,5,2,3] + [1,2,3,5,6] + [1,2,4,5,6]); no derivation reaches
  // 12. Key corrected to 10 (option C).
  "software-testing-quiz-1-2026-jan-q17": {
    stem: "Consider the control flow graph (CFG) G = {V, E}, where V = {1, 2, 3, 4, 5, 6}, E = {(1,2), (2,3), (2,4), (3,5), (4,5), (5,2), (5,6)}, initial vertex 1, final vertex 6.\n\nHow many test requirements are there for prime path coverage?",
    images: [],
    options: [
      { text: "11", correct: false },
      { text: "12", correct: false },
      { text: "10", correct: true },
      { text: "13", correct: false },
    ],
    answer: "10",
  },
  // Variable names dropped from the 26J/26M data-flow stems (glyph images were
  // extractor-deduplicated; MY-q20/q21 even carry the WRONG x-glyph on
  // questions whose keys only close for y). Variables pinned by the keys:
  // JA q19/q20/q21 = x, x, x; MY q19/q20/q21 = x, y, y.
  "software-testing-quiz-1-2026-jan-q19": {
    stem: "Consider the following data flow graph, and answer the subsequent questions.\nSub questions\n\nHow many test requirements are there for All-Defs-Coverage for variable x?",
    images: [],
  },
  "software-testing-quiz-1-2026-jan-q20": {
    stem: "Consider the following data flow graph, and answer the subsequent questions.\nSub questions\n\nHow many test requirements are there for All-Uses-Coverage for variable x?",
    images: [],
  },
  "software-testing-quiz-1-2026-jan-q21": {
    stem: "Consider the following data flow graph, and answer the subsequent questions.\nSub questions\n\nHow many unique du-paths are there for variable x?\nNote: Do not consider subsumption for the du-paths.",
    images: [],
  },
  "software-testing-quiz-1-2026-may-q19": {
    stem: "Consider the following data flow graph, and answer the subsequent questions.\nSub questions\n\nHow many test requirements are there for All-Defs-Coverage for variable x?",
    images: ["/duo-assets/software-testing/Sw-Testing_p9_38c923c0e5.jpeg"],
  },
  "software-testing-quiz-1-2026-may-q20": {
    stem: "Consider the following data flow graph, and answer the subsequent questions.\nSub questions\n\nHow many test requirements are there for All-Uses-Coverage for variable y?",
    images: ["/duo-assets/software-testing/Sw-Testing_p9_38c923c0e5.jpeg"],
  },
  "software-testing-quiz-1-2026-may-q21": {
    stem: "Consider the following data flow graph, and answer the subsequent questions.\nSub questions\n\nHow many unique du-paths are there for variable y?\nNote: Do not consider subsumption for the du-paths.",
    images: ["/duo-assets/software-testing/Sw-Testing_p9_38c923c0e5.jpeg"],
  },
  // FOREIGN (excluded from all lessons) — J-q22 has a malformed two-alternative
  // key with stray backticks ("C,B,A,D,E`, `C,E,D,A,B"); while the item stays
  // in the bank, make the canonical key gradeable.
  "software-testing-quiz-1-2025-jan-q22": { answer: "C,B,A,D,E" },
  // ---- Software-Testing Quiz-2 repairs (2026-08 corpus analysis) ----
  // S24 shared-context glue: q40–q42 are CFG questions but carry the q38/q39
  // truth-table image (viewed: 2024T3-Quiz2_p11_236c71b0da.jpeg contains ONLY
  // the (a∧b)∨(c∧¬b) table); their V/E specs live in the explanations.
  ...Object.fromEntries([40, 41, 42].map((n) => [
    `software-testing-quiz-2-2024-sep-q${n}`, { images: [] },
  ])),
  // J25 glue: q28–q32 all inherit the q26/q27 truth-table image (viewed:
  // 2025T1-Quiz2_p6_ad61c42876.jpeg = a∧¬b∧(a∨c) table only). Keep each
  // question's own real figure; drop the irrelevant table.
  "software-testing-quiz-2-2025-jan-q28": { images: ["/duo-assets/software-testing/2025T1-Quiz2_p8_7a486dc7cb.jpeg"] },
  // q29 asks about the SAME code as q28 (concrete inputs over f/g/h) — give it
  // the code figure instead of the unrelated truth table.
  // q29: reviewer verdict — the p8 file is q28's DART-abort ask, wrong for q29; strip.
  "software-testing-quiz-2-2025-jan-q29": { images: [] },
  "software-testing-quiz-2-2025-jan-q30": { images: ["/duo-assets/software-testing/2025T1-Quiz2_p9_feb3233027.jpeg"] },
  "software-testing-quiz-2-2025-jan-q31": { images: ["/duo-assets/software-testing/2025T1-Quiz2_p9_88ede45b36.jpeg"] },
  // q32 (edge-pair CFG, V={1..5}) has no surviving figure of its own; the graph
  // spec is restated in the explanation and by the lesson.
  "software-testing-quiz-2-2025-jan-q32": { images: [] },
  // M25 glue: q28–q30 are graph-G questions but carry the q25–q27 truth-table
  // image (viewed: 2025T2-Quiz2_p7_c8e0f35883.jpeg = (a∧c)∨¬b table only);
  // G's V/E (7 nodes, 8 edges incl. back-edge (5,3)) lives in the explanations.
  ...Object.fromEntries([28, 29, 30].map((n) => [
    `software-testing-quiz-2-2025-may-q${n}`, { images: [] },
  ])),
  // S25-q36 MSQ: stored answer ends with a dangling empty entry ("… | ") because
  // the paper keys a third option whose text/image is blank in the source.
  // Exact-set graders would require selecting an empty option. Keep the two
  // readable keyed entries only.
  "software-testing-quiz-2-2025-sep-q36": { answer: "The predicate is in CNF. There are 23 possible valuations for this predicate. | The predicate is in DNF. There are 26 possible valuations for this predicate." },
  // S25-q46: the paper carries NO key (answer "") and options C/D are truncated
  // out of the source PDF; only two (both wrong) options survive. The correct
  // next-execution PC is fully derived and certain (negation of the > 0 form).
  // Setting the answer makes the intended key durable; the served options still
  // need hand re-typesetting (reuse q45's four constraint variants) before this
  // item is playable as an MCQ.
  "software-testing-quiz-2-2025-sep-q46": { answer: "⟨((a₀+b₀)/2)·((a₀+b₀)/2) − a₀·b₀ ≤ 0⟩" },
  // ---- Software-Testing End-Term repairs (2026-08 corpus analysis) ----
  // M-q76: source has NO options and NO key ("_not marked in paper_"); answer 3
  // derived and triple-cross-checked (E−N+2 = 8−7+2, decisions+1 = 2+1,
  // basis-path enumeration). The attached figure is the q74/q75 predicate truth
  // table — the graph G lives only in the explanation text, so the image is
  // wrong/misleading for this question.
  "software-testing-end-term-2025-may-an-q76": { answer: "3", images: [] },
  // ---- Managerial-Economics Quiz-1 repairs (2026-08 corpus analysis; every
  // claim verified against viewed figures and recomputation) ----
  // 2025-Jan context collapse: figure p7 (Q=10L+2K, w=$5, r=$2 — viewed) belongs
  // to q218–q222 only; the TC=200+50q+q² cost group and the definition/MC=ATC
  // items mis-wear it. q226's real figure is p10 (F=K^pL^q) — keep only that.
  ...Object.fromEntries([223, 224, 225, 227, 228].map((n) => [
    `managerial-economics-quiz-1-2025-jan-q${n}`, { images: [] },
  ])),
  "managerial-economics-quiz-1-2025-jan-q226": {
    images: ["/duo-assets/managerial-economics/2025T1-Quiz1_p10_ce8286684f.jpeg"],
  },
  // 2025-May context collapse: figure p6_fbc4683ce5 (Q=50√LK, w=$20, r=$5 —
  // viewed) belongs to q263–q265 only; the TC=300+50q+q² group (q266–q268) and
  // the Q=5L+2K linear group (q269–q273, own figure never captured; givens live
  // in the explanations) mis-wear it.
  ...Object.fromEntries([266, 267, 268, 269, 270, 271, 272, 273].map((n) => [
    `managerial-economics-quiz-1-2025-may-q${n}`, { images: [] },
  ])),
  // 2026-May q9/q10: extraction displaced the option texts one slot (paper's
  // option A lost its text; extracted D is empty), so the keyed-correct TEXT is
  // mathematically wrong. True MPL = (L^0.5+K^0.5)·L^(−0.5), MPK the K-mirror
  // (chain rule on Q=(L^0.5+K^0.5)²; the bank explanations document the shift).
  // Fourth distractor reconstructed symmetrically (original lost).
  "managerial-economics-quiz-1-2026-may-q9": {
    options: [
      { text: "(L^0.5 + K^0.5)L^-0.5", correct: true },
      { text: "(L^0.5 + K^0.5)K^-0.5", correct: false },
      { text: "(L^0.5 + K^0.5)K", correct: false },
      { text: "(L^0.5 + K^0.5)L", correct: false },
    ],
    answer: "(L^0.5 + K^0.5)L^-0.5",
  },
  "managerial-economics-quiz-1-2026-may-q10": {
    options: [
      { text: "(L^0.5 + K^0.5)K^-0.5", correct: true },
      { text: "(L^0.5 + K^0.5)L^-0.5", correct: false },
      { text: "(L^0.5 + K^0.5)L", correct: false },
      { text: "(L^0.5 + K^0.5)K", correct: false },
    ],
    answer: "(L^0.5 + K^0.5)K^-0.5",
  },
  // Image-option placeholders rebuilt as text (transcriptions carried inside the
  // bank explanations; keys match the paper's colour-coded key).
  "managerial-economics-quiz-1-2024-may-q176": {
    options: [
      { text: "-2", correct: true },
      { text: "+2", correct: false },
      { text: "-1/2", correct: false },
      { text: "+1/2", correct: false },
    ],
    answer: "-2",
  },
  "managerial-economics-quiz-1-2024-may-q178": {
    options: [
      { text: "-2", correct: false },
      { text: "+1", correct: false },
      { text: "-1", correct: true },
      { text: "+2", correct: false },
    ],
    answer: "-1",
  },
  "managerial-economics-quiz-1-2025-jan-q213": {
    options: [
      { text: "4", correct: false },
      { text: "1/4", correct: true },
      { text: "5", correct: false },
      { text: "1/5", correct: false },
    ],
    answer: "1/4",
  },
  "managerial-economics-quiz-1-2025-may-q263": {
    options: [
      { text: "4", correct: true },
      { text: "1/4", correct: false },
      { text: "5", correct: false },
      { text: "1/5", correct: false },
    ],
    answer: "4",
  },
  // 2026-Jan q19 stem collapse: the coconut/fish budget preamble was glued in
  // front of the unrelated chips MRTS question. Restated stem = real ask only.
  "managerial-economics-quiz-1-2026-jan-q19": {
    stem: "The marginal product of labour in the production of chips is 50 kg chips per hour. The marginal rate of technical substitution of hours of labour for hours of machine capital is 1/4.\nWhat is the marginal product of capital in kg per hour? (only write the no.) __________",
  },
  // ---- Managerial-Economics Quiz-2 repairs (2026-08 corpus analysis; figure
  // claims verified by viewing) ----
  // Shared-image collapse: each sitting's parser attached ONE group image to
  // every "Based on the above data" question.
  // 2024-Jan: the attached image is the Airbus/Boeing payoff matrix — correct
  // only for q236/q237; wrong for the Ageless (q238/q239), Narendra utility
  // (q240–q243), TA monopsony (q244/q245) and price-ceiling (q246–q249) groups.
  ...Object.fromEntries(
    [238, 239, 240, 241, 242, 243, 244, 245, 246, 247, 248, 249].map((n) => [
      `managerial-economics-quiz-2-2024-jan-q${n}`,
      { images: [] },
    ]),
  ),
  // 2024-May: attached image is the Mohan U = xy + 10x stem — correct for
  // q108–q111; wrong for TA monopsony (q112/q113) and price-floor (q114–q117).
  ...Object.fromEntries(
    [112, 113, 114, 115, 116, 117].map((n) => [
      `managerial-economics-quiz-2-2024-may-q${n}`,
      { images: [] },
    ]),
  ),
  // 2025-Jan: attached image is the Ageless stem — correct for q221/q222 only;
  // wrong for monopsony (q223/q224), competitive firm (q225/q226/q228…),
  // Narendra (q228–q231) and the whole cigarette block (q232–q240).
  ...Object.fromEntries(
    [223, 224, 225, 226, 228, 229, 230, 231, 232, 233, 234, 235, 236, 237, 238, 239].map((n) => [
      `managerial-economics-quiz-2-2025-jan-q${n}`,
      { images: [] },
    ]),
  ),
  // 2025-Jan q227: keep ONLY its second image (the real AVC = 3 + q / FC = ₹3
  // data, viewed: 2025T1-Quiz2_p7_989abbe810.jpeg); drop the glued Ageless page.
  "managerial-economics-quiz-2-2025-jan-q227": {
    images: ["/duo-assets/managerial-economics/2025T1-Quiz2_p7_989abbe810.jpeg"],
  },
  // 2025-Jan q240: the source lost the final sub-question's ask; keyed 7.5. By
  // exact analogy with 25M-q66 and 26J-q21 (each subsidy block ends with the
  // government's bill) the ask is the subsidy outlay = 1 × 7.5 = 7.5 thousand
  // rupees; Q_s is also 7.5, so the key holds under either reading. Restating
  // the stem pins the units and makes the item servable. (Also part of the
  // Ageless image strip above — merged here.)
  "managerial-economics-quiz-2-2025-jan-q240": {
    stem: "Based on the above data, answer the given subquestions.\nSub questions\nSuppose, the government acts weird and removes the tax to provide a subsidy of INR 1 per unit to cigarette producers.\nTotal cost to the government will be (in thousands of rupees) _____________",
    images: [],
  },
  // 2025-May: airline-demand image glued to the nurse-monopsony pair; cigarette
  // image glued to the six standalone True/False items.
  ...Object.fromEntries(
    [48, 49, 67, 68, 69, 70, 71].map((n) => [
      `managerial-economics-quiz-2-2025-may-q${n}`,
      { images: [] },
    ]),
  ),
  // 2025-May q72: image strip as above, PLUS the source PDF cut the option list
  // after "(A) True" — the bank carries a single-option MCQ. It is a standard
  // True/False item (P > MR for a monopolist — verified: MR = P(1 − 1/|e|) < P);
  // restore the missing option.
  "managerial-economics-quiz-2-2025-may-q72": {
    images: [],
    options: [
      { text: "True", correct: true },
      { text: "False", correct: false },
    ],
  },
  // 2026-Jan: competitive-firm image (MC = 3 + 2q, ₹9) glued to the labor-
  // monopsony pair; the monopsony data (Q = 5L, $10, w = 2 + 2L) exists in no
  // served figure and is restated by the lessons from the explanations.
  ...Object.fromEntries(
    [27, 28].map((n) => [
      `managerial-economics-quiz-2-2026-jan-q${n}`,
      { images: [] },
    ]),
  ),
  // ---- Managerial-Economics End-Term repairs (2026-08 corpus analysis; every
  // claim verified against viewed figures and the raw solution files) ----
  // 2025-May AN group collapse: q314–q321 are the BALL-PEN import/tariff group
  // but wear the WARRANTY context image (AN-2025T2-AN_p3_5fee73be9f.jpeg,
  // which belongs to q307–q313 only). Their givens (Qd=100−P, Qs=P, world
  // price 20, tariff 10) survive in the explanations and in the 2025-May FN
  // twin's viewed context figure.
  ...Object.fromEntries([314, 315, 316, 317, 318, 319, 320, 321].map((n) => [
    `managerial-economics-end-term-2025-may-an-q${n}`, { images: [] },
  ])),
  // 2025-May AN: standalone concept MCQs q340–q344 wear the APARTMENTS context
  // image (AN-2025T2-AN_p14_9200911762.jpeg, belongs to q336–q339 only).
  ...Object.fromEntries([340, 341, 342, 343, 344].map((n) => [
    `managerial-economics-end-term-2025-may-an-q${n}`, { images: [] },
  ])),
  // 2026-Jan AN group collapse: the PAPER-MILL context image
  // (AN-Managerial-Economics_p2_0859e4fac3.png) belongs to q2–q5 only but is
  // glued to q6–q19. q6–q15 keep their own one-line ask figures (viewed:
  // "Q₁*=", "Q₂*=", "P*=", "π₁=", "π₂=") — the only thing distinguishing the
  // five identical Stackelberg stems; q16–q19 (marmite/honey) carry ONLY the
  // wrong image, so they drop to none (their payoff table is restated by the
  // lessons and exists as text in the 2026-Jan FN twins).
  "managerial-economics-end-term-2026-jan-an-q6":  { images: ["/duo-assets/managerial-economics/AN-Managerial-Economics_p4_a4329b8e04.png"] },
  "managerial-economics-end-term-2026-jan-an-q7":  { images: ["/duo-assets/managerial-economics/AN-Managerial-Economics_p4_74d0bf10a4.png"] },
  "managerial-economics-end-term-2026-jan-an-q8":  { images: ["/duo-assets/managerial-economics/AN-Managerial-Economics_p5_50dc523a97.png"] },
  "managerial-economics-end-term-2026-jan-an-q9":  { images: ["/duo-assets/managerial-economics/AN-Managerial-Economics_p5_3f39814358.png"] },
  "managerial-economics-end-term-2026-jan-an-q10": { images: ["/duo-assets/managerial-economics/AN-Managerial-Economics_p5_a7a47e0b2f.png"] },
  "managerial-economics-end-term-2026-jan-an-q11": { images: ["/duo-assets/managerial-economics/AN-Managerial-Economics_p6_00282e842b.png"] },
  "managerial-economics-end-term-2026-jan-an-q12": { images: ["/duo-assets/managerial-economics/AN-Managerial-Economics_p6_adc4d8acbc.png"] },
  "managerial-economics-end-term-2026-jan-an-q13": { images: ["/duo-assets/managerial-economics/AN-Managerial-Economics_p7_ed389c46c4.png"] },
  "managerial-economics-end-term-2026-jan-an-q14": { images: ["/duo-assets/managerial-economics/AN-Managerial-Economics_p7_2727a265fb.png"] },
  "managerial-economics-end-term-2026-jan-an-q15": { images: ["/duo-assets/managerial-economics/AN-Managerial-Economics_p7_7ce20eefd5.png"] },
  ...Object.fromEntries([16, 17, 18, 19].map((n) => [
    `managerial-economics-end-term-2026-jan-an-q${n}`, { images: [] },
  ])),
  // Option-image blackout (4 questions): options render as "[image option —
  // see the worked solution]". Every option text is transcribed in the raw
  // explanation ("The option images read (A) …"); rebuilt as text, keys
  // unchanged and verified by recomputation (pizza equilibrium 220/80; post-tax
  // Q=75; MBA indifference at p=1/6, AN asks NOT-get ⇒ p≤1/6, FN asks get ⇒
  // p≥1/6).
  "managerial-economics-end-term-2025-may-an-q322": {
    options: [
      { text: "P* = 80 INR, Q* = 220 units", correct: false },
      { text: "P* = 220 INR, Q* = 80 units", correct: true },
      { text: "P* = 180 INR, Q* = 60 units", correct: false },
      { text: "P* = 60 INR, Q* = 180 units", correct: false },
    ],
    answer: "P* = 220 INR, Q* = 80 units",
  },
  "managerial-economics-end-term-2025-may-an-q325": {
    options: [
      { text: "Q* = 60 units", correct: false },
      { text: "Q* = 80 units", correct: false },
      { text: "Q* = 75 units", correct: true },
      { text: "Q* = 180 units", correct: false },
    ],
    answer: "Q* = 75 units",
  },
  "managerial-economics-end-term-2025-may-an-q334": {
    options: [
      { text: "p ≥ 1/4", correct: false },
      { text: "p ≥ 1/6", correct: false },
      { text: "p ≤ 1/4", correct: false },
      { text: "p ≤ 1/6", correct: true },
    ],
    answer: "p ≤ 1/6",
  },
  "managerial-economics-end-term-2025-may-fn-q326": {
    options: [
      { text: "p ≥ 1/4", correct: false },
      { text: "p ≥ 1/6", correct: true },
      { text: "p ≤ 1/4", correct: false },
      { text: "p ≤ 1/6", correct: false },
    ],
    answer: "p ≥ 1/6",
  },
  // ---- Corporate-Finance Quiz-1 repairs (2026-08 corpus analysis) ----
  // options were image-only (../assets/2025T3-Quiz1_p2_2e29eec2f6.jpeg etc.,
  // never copied to duo-assets); all four images viewed 2026-08 and rebuilt
  // as text. Correct option A = log(2)/log(1.05) ≈ 14.21 years, matching the
  // worked solution and the paper's green-coded key.
  "corporate-finance-quiz-1-2025-sep-q46": {
    options: [
      { text: "log(2) / log(1.05)", correct: true },
      { text: "log(1.05) / log(2)", correct: false },
      { text: "log(2) / log(0.05)", correct: false },
      { text: "log(0.05) / log(2)", correct: false },
    ],
    answer: "log(2) / log(1.05)",
  },
  // same defect (../assets/Corporate-Finance_p7_d3ae85a9b0.png etc.); all four
  // images viewed 2026-08 and rebuilt as text. Correct option A is the
  // FV-of-ordinary-annuity formula with daily rate 0.073/365 (≈ Rs 18,930),
  // matching the worked solution and the paper's key.
  "corporate-finance-quiz-1-2026-jan-q15": {
    options: [
      { text: "50 × [(1 + 0.073/365)^365 − 1] / (0.073/365)", correct: true },
      { text: "50 × (1 + 0.073)^365", correct: false },
      { text: "50 × 365 × (1 + 0.073)", correct: false },
      { text: "50 × 0.073 / [1 − (1 + 0.073)^(−365)]", correct: false },
    ],
    answer: "50 × [(1 + 0.073/365)^365 − 1] / (0.073/365)",
  },
  // ---- Corporate-Finance Quiz-2 repairs (2026-08 corpus analysis) ----
  // 2024-Sep group collapse: q244–q248 (Asset 1/Asset 2 portfolio questions)
  // carry the Monica stuntwoman figure (2024T3-Quiz2_p7_b1a0479ba6.jpeg), which
  // is the q242/q243 context only. The asset-pair data figure was never captured
  // (verified: no other p7 image on disk); givens live in the explanations and
  // are confirmed by all five option keys. Strip the wrong figure.
  "corporate-finance-quiz-2-2024-sep-q244": { images: [] },
  "corporate-finance-quiz-2-2024-sep-q245": { images: [] },
  "corporate-finance-quiz-2-2024-sep-q246": { images: [] },
  "corporate-finance-quiz-2-2024-sep-q247": { images: [] },
  // q248: image strip as above, PLUS option D carries booklet-header junk from
  // the adjacent "Design Thinking" section ("17.78% Design Thinking" in bank
  // AND raw file line 1244); real option is 17.78%. Key (12.22%) unaffected.
  "corporate-finance-quiz-2-2024-sep-q248": {
    images: [],
    options: [
      { text: "12.22%", correct: true },
      { text: "14.44%", correct: false },
      { text: "15.56%", correct: false },
      { text: "17.78%", correct: false },
    ],
  },
  // 2025-Jan group collapse (same pattern): q262–q264 carry the Nikita figure
  // (2025T1-Quiz2_p8_01f24a9828.jpeg) which belongs to q260/q261 only; the
  // asset-pair data figure was never captured. Strip.
  "corporate-finance-quiz-2-2025-jan-q262": { images: [] },
  "corporate-finance-quiz-2-2025-jan-q263": { images: [] },
  "corporate-finance-quiz-2-2025-jan-q264": { images: [] },
  // Cosmetic: S25-q241's images array repeats fragment p10_16fe7a0ba6.png four
  // times; dedupe (keeps p9_06462f009c.png = utility fn, p10_16fe7a0ba6.png =
  // "1600 - p", p10_e8b48263e4.png = "p").
  "corporate-finance-quiz-2-2025-sep-q241": {
    images: [
      "/duo-assets/corporate-finance/2025T3-Quiz2-QP1-2025T3-Quiz2-QP2_p9_06462f009c.png",
      "/duo-assets/corporate-finance/2025T3-Quiz2-QP1-2025T3-Quiz2-QP2_p10_16fe7a0ba6.png",
      "/duo-assets/corporate-finance/2025T3-Quiz2-QP1-2025T3-Quiz2-QP2_p10_e8b48263e4.png",
    ],
  },
  // ---- Corporate-Finance End-Term repairs (2026-08 corpus analysis) ----
  // Broken official key, 2025-jan-an-q69 option D: the printed "25% in A / 75%
  // in B" gives 0.25(14)+0.75(18) = 17%, not the asked 15%; the derivation gives
  // w_A = 0.75 (the bank explanation already documents the misprint). Option
  // text fixed to match the mathematics, preserving the 4-mark all-correct key
  // and the setter's evident intent.
  "corporate-finance-end-term-2025-jan-an-q69": {
    options: [
      { text: "The covariance of security A and security B is 4%.", correct: true },
      { text: "If an investor invests half of his wealth in security A and remaining half wealth in security B, then his portfolio's expected return is 16%.", correct: true },
      { text: "If an investor invests half of his wealth in security A and remaining half wealth in security B, then his portfolio's standard deviation is 21.36%.", correct: true },
      { text: "If an investor wants to build a portfolio with expected rate of return 15%, then he should invest 75% of wealth in security A and remaining 25% wealth in security B.", correct: true },
    ],
    answer: "The covariance of security A and security B is 4%. | If an investor invests half of his wealth in security A and remaining half wealth in security B, then his portfolio's expected return is 16%. | If an investor invests half of his wealth in security A and remaining half wealth in security B, then his portfolio's standard deviation is 21.36%. | If an investor wants to build a portfolio with expected rate of return 15%, then he should invest 75% of wealth in security A and remaining 25% wealth in security B.",
  },
  // Option-image blackout: option D's utility function was image
  // ..._p9_0751505402.png (exists only in solutions/Corporate-Finance/assets/,
  // viewed: U = μ − 2σ², identical file in both papers; never copied to
  // duo-assets). Option text restored; keys unchanged (expl derives A=4,
  // y* = 0.40 AN / 0.75 FN). Answers regenerated from the patched texts.
  "corporate-finance-end-term-2025-sep-an-q22": {
    options: [
      { text: "The Sharpe ratio of the asset is 0.4.", correct: true },
      { text: "The risk premium of the asset is 10%.", correct: true },
      { text: "The slope of the capital allocation line passing through this asset is 0.8.", correct: false },
      { text: "If an investor with utility function U = μ − 2σ² combines this asset with the risk-free asset, the optimal weight allocated to the risky asset is 0.40.", correct: true },
    ],
    answer: "The Sharpe ratio of the asset is 0.4. | The risk premium of the asset is 10%. | If an investor with utility function U = μ − 2σ² combines this asset with the risk-free asset, the optimal weight allocated to the risky asset is 0.40.",
  },
  "corporate-finance-end-term-2025-sep-fn-q22": {
    options: [
      { text: "The Sharpe ratio of the asset is 0.6.", correct: true },
      { text: "The risk premium of the asset is 12%.", correct: true },
      { text: "The slope of the capital allocation line passing through this asset is 0.8.", correct: false },
      { text: "If an investor with utility function U = μ − 2σ² combines this asset with the risk-free asset, the optimal weight allocated to the risky asset is 0.75.", correct: true },
    ],
    answer: "The Sharpe ratio of the asset is 0.6. | The risk premium of the asset is 12%. | If an investor with utility function U = μ − 2σ² combines this asset with the risk-free asset, the optimal weight allocated to the risky asset is 0.75.",
  },
  // Option-image blackout: option D collapsed to "The sum is equal to ." — two
  // formula images per paper were dropped (exist only in solutions/assets;
  // viewed). The same-looking option carries OPPOSITE keys across sittings:
  // AN pairs parity correctly (P₀+S₀ = C₀+Xe^{−rT}, keyed TRUE); FN mis-pairs
  // it (C₀+S₀ vs P₀+Xe^{−rT}, keyed FALSE: 130 ≠ 121.55).
  "corporate-finance-end-term-2025-sep-an-q26": {
    options: [
      { text: "A one-year call option with strike price of Rs 125 should have price less than Rs 15.", correct: true },
      { text: "A six-month call option with strike price of Rs 120 should have price more than Rs 15.", correct: false },
      { text: "The price of a one-year European put option on the same stock is approximately Rs 10.77.", correct: true },
      { text: "The sum P₀ + S₀ is equal to C₀ + Xe^{−rT}.", correct: true },
    ],
    answer: "A one-year call option with strike price of Rs 125 should have price less than Rs 15. | The price of a one-year European put option on the same stock is approximately Rs 10.77. | The sum P₀ + S₀ is equal to C₀ + Xe^{−rT}.",
  },
  "corporate-finance-end-term-2025-sep-fn-q26": {
    options: [
      { text: "A one-year call option with strike price of Rs 125 should have price more than Rs 15.", correct: false },
      { text: "A six-month call option with strike price of Rs 120 should have price less than Rs 15.", correct: true },
      { text: "The price of a one-year European put option on the same stock is approximately Rs 10.77.", correct: true },
      { text: "The sum C₀ + S₀ is equal to P₀ + Xe^{−rT}.", correct: false },
    ],
    answer: "A six-month call option with strike price of Rs 120 should have price less than Rs 15. | The price of a one-year European put option on the same stock is approximately Rs 10.77.",
  },
  // Cosmetic: duplicated inline-fragment image refs. 2026-jan-an-q30 lists the
  // identical 'x'-symbol fragment four times; the 2025-sep q20 twins repeat
  // fragment p8_50c3b4bc6c.png 4x after their two real figures. Dedupe.
  "corporate-finance-end-term-2026-jan-an-q30": { images: ["/duo-assets/corporate-finance/AN-Corporate-Finance_p10_db519e6e73.png"] },
  "corporate-finance-end-term-2025-sep-an-q20": {
    images: [
      "/duo-assets/corporate-finance/AN-Corporate-Finance-SEP2025-AN_p8_75137d7346.png",
      "/duo-assets/corporate-finance/AN-Corporate-Finance-SEP2025-AN_p8_ef8cc60b3e.png",
      "/duo-assets/corporate-finance/AN-Corporate-Finance-SEP2025-AN_p8_50c3b4bc6c.png",
    ],
  },
  "corporate-finance-end-term-2025-sep-fn-q20": {
    images: [
      "/duo-assets/corporate-finance/FN-Corporate-Finance-SEP2025-FN_p8_cdc72e400c.png",
      "/duo-assets/corporate-finance/FN-Corporate-Finance-SEP2025-FN_p8_ef8cc60b3e.png",
      "/duo-assets/corporate-finance/FN-Corporate-Finance-SEP2025-FN_p8_50c3b4bc6c.png",
    ],
  },
  // ---- 2026-08 BANK ERRATA BATCH (reviewer-proven prose corrections; each
  // entry freezes the full corrected explanation — evidence in the per-entry
  // comment; generator preserved at scripts/gen-errata-fragment.mjs) ----
  // ERRATUM (2026-08 reviewer batch): the (2,5) pair is not CACC/GACC-legal either: b = T in both rows (reviewer-proven)
  "software-testing-quiz-2-2025-may-q25": {
    explanation: "#### Reconstructing the truth table\n`p = (a ∧ c) ∨ ¬b`. Blank cells = F.\n\n| # | a | b | c | p | p_a | p_b | p_c |\n|---|---|---|---|---|---|---|---|\n| 1 | T | T | T | T | T | F | T |\n| 2 | T | T | F | F | F | **T** | T |\n| 3 | T | F | T | T | F | F | F |\n| 4 | T | F | F | T | F | **T** | F |\n| 5 | F | T | T | F | T | **T** | F |\n| 6 | F | T | F | F | F | **T** | F |\n| 7 | F | F | T | T | F | **T** | F |\n| 8 | F | F | F | T | F | **T** | F |\n\nThe determination column for `b` comes from\n`p_b = p(b=T) ⊕ p(b=F) = (a∧c) ⊕ ((a∧c) ∨ T) = (a∧c) ⊕ T = ¬(a ∧ c)`.\nSo `b` determines `p` in every row **except** those with `a = c = T`, i.e. except rows 1 and 3. That matches the table.\n\n#### What RACC demands\n**Restricted Active Clause Coverage** for major clause `b` needs a *pair* of rows such that:\n1. `p_b = TRUE` in **both** rows (b is active/determining),\n2. `b` is **T** in one row and **F** in the other,\n3. the **minor clauses `a` and `c` have identical values in both rows** (this is the \"restricted\" part — no variation allowed),\n4. consequently `p` differs between the two rows (automatic, since `b` determines `p`).\n\n#### Searching for the pair\nRows with `p_b = T`: {2, 4, 5, 6, 7, 8}. Group them by the minor-clause vector (a, c):\n- (a=T, c=F): rows **2** (b=T) and **4** (b=F) ✔ b flips, minors identical\n- (a=F, c=T): rows 5 (b=T) and 7 (b=F) ✔ also valid\n- (a=F, c=F): rows 6 (b=T) and 8 (b=F) ✔ also valid\n\nOnly one of these appears among the options: **(2, 4)**. Check it: row 2 = (T,T,F) with p=F; row 4 = (T,F,F) with p=T. Minors a=T, c=F in both; `b` flips; `p_b` is T in both; `p` flips. Perfect RACC pair.\n\n#### Why the distractors fail\n- **(B) (2, 5)** — row 2 has a=T, row 5 has a=F. The minor clause `a` changed, which RACC forbids. (It is not even a CACC/GACC pair: `b` = T in both rows, so the major clause never flips.)\n- **(C) (4, 6)** — row 4 is (T,F,F), row 6 is (F,T,F): `a` changes from T to F. Again minors vary -> not RACC.\n- **(D) (3, 8)** — row 3 has `p_b = F`, so `b` does not even determine `p` there. Requirement 1 fails outright.\n\n**Answer: A — (2, 4).**",
  },
  // ERRATUM (2026-08 reviewer batch): exam figure self-contradicts (code gives deviceId 18, output says 8) — erratum note
  "software-testing-end-term-2026-jan-fn-q11": {
    explanation: "#### The program (from the figure)\n```java\nclass MasterController {\n    protected int deviceId, temperature;      // A's temperature\n    public void updateReading(int val) { temperature = val; }\n    public void displayLogs() { print(deviceId + \", \" + temperature); }  // reads A's temperature\n}\nclass ZoneController extends MasterController {\n    protected int temperature;                // *** HIDES the inherited temperature ***\n    @Override public void updateReading(int val) { temperature = val; }   // writes ZoneController's copy\n}\nclass HighPrecisionSensor extends ZoneController {\n    @Override public void configureId(int id) { deviceId = id + 10; }\n    @Override public void updateReading(int val) { temperature = 2*val + 30; } // also ZoneController's copy\n}\nmain: sensor.configureId(8); sensor.updateReading(30); sensor.displayLogs();\n```\n\n#### Tracing the state\n- `configureId(8)` → **erratum in the exam's own figure**: the printed code (`deviceId = id + 10`) would give 18, yet the figure's reported output is `Device = 8` — the two cannot both hold. Either way `deviceId` lives only in MasterController, so it is defined and read consistently; the anomaly being graded does not involve `deviceId`.\n- `updateReading(30)` → the overriding method in HighPrecisionSensor executes `temperature = 2*30+30 = 90`. But the name `temperature` inside that class resolves to **ZoneController::temperature**, the *hiding* declaration.\n- `displayLogs()` is inherited unchanged from MasterController, and code compiled in MasterController sees **MasterController::temperature**, which nobody ever assigned after the constructor → still **0**.\n\nResult: `Device = 8, Temp = 0` instead of `Temp = 90` — exactly what the second figure reports.\n\n#### Naming the fault\nThe object holds **two different variables with the same name**. A descendant's method defines one of them while an ancestor's inherited method uses the other, so the state the ancestor sees is stale/inconsistent. In the inheritance-fault taxonomy this is **State Definition Inconsistency due to state-variable Hiding** — option (B), \"State Definition Inconsistency Anomaly (SDIA)\". The trigger word is *hiding*: the anomaly exists only because the child re-declared a variable that already existed in the parent.\n\n#### Why the other options are wrong\n- **(A) State Definition Anomaly (SDA)** — arises when an **overriding method fails to define** a state variable that the overridden (ancestor) method did define, creating a data-flow anomaly. Here the overriding method *does* define a `temperature`; the problem is that it defines the **wrong copy** because of hiding. No definition is missing.\n- **(C) Inconsistent Type Use (ITU)** — occurs when a descendant that does *not* override anything is used through a parent-typed reference and the parent's methods are called in an order/manner that violates the descendant's assumptions. There is no type-substitution/ordering issue here.\n- **(D) State Visibility Anomaly (SVA)** — arises when a **private** ancestor variable is not visible to a descendant, so an overriding method cannot correctly re-define it. Here the variables are `protected` and perfectly visible; the fault is duplication, not invisibility.\n\n**Answer: B.**",
  },
  // ERRATUM (2026-08 reviewer batch): 0.9 is NOT the highest assessed risk — the figure's maximum is 1.0 (reviewer-noted)
  "software-engineering-end-term-2024-sep-an-q21": {
    explanation: "#### Data from the figure\n| Risk | Impact | Assessed risk |\n|---|---|---|\n| Schedule Slippage | 3 | 0.9 |\n| Gold plating | 1 | 0.4 |\n| Shortcomings in external components | 3 | 0.6 |\n| Insufficient domain knowledge | 2 | 1.0 |\n\n#### The formula used in risk assessment\n**Assessed risk (risk exposure) = probability of occurrence x impact.**\nThe table gives the *assessed risk* and the *impact*, so the quantity the question asks for - the **probability** - must be recovered by rearranging:\n\n**probability = assessed risk / impact.**\n\n#### Substituting each row\n- Schedule Slippage: 0.9 / 3 = **0.30**\n- Gold plating: 0.4 / 1 = **0.40**\n- Shortcomings in external components: 0.6 / 3 = **0.20**\n- Insufficient domain knowledge: 1.0 / 2 = **0.50**\n\nThe largest probability is **0.50**, for **Insufficient domain knowledge**, so the answer is **(D)**.\n\n#### Why the tempting options are wrong\n- **(A) Schedule Slippage**: its assessed risk of 0.9 looks dominant (though the figure's true maximum, 1.0, belongs to Insufficient domain knowledge), which is why most candidates pick it. But 0.9 is the *exposure*, inflated by a large impact of 3; its probability is only 0.3. High exposure does not mean most likely - it means most damaging overall.\n- **(B) Gold plating**: probability 0.4 - second highest, but still below 0.5. Its impact of 1 makes its exposure small (0.4), so it looks minor, yet it is more likely than schedule slippage. This shows why you must divide rather than read the column directly.\n- **(C) Shortcomings in external components**: probability 0.2, the **least likely** of the four despite a high impact of 3.\n\n#### Take-away\nDistinguish clearly between the three quantities: *probability* (how likely), *impact* (how bad if it happens) and *assessed risk / risk exposure* (their product, used for prioritising mitigation effort). The question asked only about probability, so the impact column must be divided out.",
  },
  // ERRATUM (2026-08 reviewer batch): mis-evaluated exponents: 100^1.05 = 125.9 (not 112.2/269) and semi-detached = 521 = option C (not 426/498)
  "software-engineering-quiz-2-2025-jan-q63": {
    explanation: "#### Step 1: choose the COCOMO project mode\nBasic COCOMO classifies a project as organic, semi-detached or embedded, and the deciding property is the **degree of rigidity of constraints and hardware coupling**:\n- **Organic** - small, familiar in-house applications, relaxed requirements, experienced team, little hardware interaction.\n- **Semi-detached** - medium size, mixed experience, a blend of rigid and flexible requirements.\n- **Embedded** - the software is **tightly coupled to hardware**, operates under **strict/inflexible constraints** (real-time deadlines, safety, security, regulations), and changes are costly.\n\nThe stem describes a **real-time traffic monitoring and control** app for a government agency, requiring **integration with multiple hardware devices**, **real-time processing** and **strict security protocols**. Those are exactly the embedded-mode indicators, so a = 3.6, b = 1.20. (The highly skilled team does not change the mode; expertise is a cost driver in intermediate COCOMO, not a mode selector, and the hardware/real-time coupling dominates.)\n\n#### Step 2: apply the basic COCOMO effort equation\n**Effort = a x (KLOC)^b person-months**\n\nSource size = 1,00,000 lines = **100 KLOC**.\n\nEffort = 3.6 x (100)^1.20\n\n#### Step 3: evaluate the power\n100^1.20 = (10^2)^1.20 = 10^2.40 = 251.19\n\nEffort = 3.6 x 251.19 = **904.3 ~= 905 person-months** -> option **(D)**.\n\n#### Why the other options are wrong\n- **(A) 303 person-months** is the **organic** result: 2.4 x 100^1.05 = 2.4 x 125.9 = 302, i.e. it comes from picking the wrong, most relaxed mode.\n- **(B) 426 person-months** follows from no consistent (a, b) pair for 100 KLOC; it sits between the organic (302) and semi-detached (521) results and comes from mixing coefficients or mis-evaluating an exponent.\n- **(C) 522 person-months** is the **semi-detached** result: 3.0 x 100^1.12 = 3.0 x 173.8 = 521, again the wrong mode.\n\n#### Takeaway\nAlways fix the mode from the wording first (hardware-coupled + real-time + strict constraints = embedded), then substitute KLOC into a x KLOC^b.",
  },
  // ERRATUM (2026-08 reviewer batch): same COCOMO family: 523 pm IS the semi-detached result (3.0 x 173.8), not coefficient-mixing; organic = 302 exactly
  "software-engineering-quiz-2-2024-sep-q16": {
    explanation: "#### Step 1: identify the COCOMO mode\nBasic COCOMO's three modes are distinguished mainly by **rigidity of constraints and coupling to hardware**:\n- **Organic** - small, well-understood in-house software, experienced team, relaxed requirements, minimal hardware interaction.\n- **Semi-detached** - medium size, mixed experience, a blend of rigid and flexible requirements.\n- **Embedded** - software **tightly coupled to hardware** and operating under strict real-time/safety constraints.\n\nThe stem says the automated gardening system's software \"should be **strongly coupled with the hardware**, like sensors, controllers, motors\". That is the definition of **embedded mode**, so **a = 3.6, b = 1.20**.\n\n#### Step 2: effort equation\n**Effort = a x (KLOC)^b person-months**\n\nSize = 1,00,000 lines = **100 KLOC**.\n\nEffort = 3.6 x (100)^1.20\n\n100^1.20 = (10^2)^1.20 = 10^2.40 = 251.19\n\nEffort = 3.6 x 251.19 = **904.3 ~= 905 person-months**\n\n#### Step 3: convert effort to cost\n**Cost = Effort (person-months) x monthly salary per developer**\n\nCost = 905 x Rs. 50,000 = **Rs. 4,52,50,000** -> option **(D)**.\n\n(Using the unrounded 904.3 gives Rs. 4,52,15,000, which matches option (D) to the nearest listed figure.)\n\n#### Why the other options are wrong\n- **(A) Rs. 2,61,50,000** corresponds to about 523 person-months - the **semi-detached** result (3.0 x 100^1.12 = 3.0 x 173.8 = 521), i.e. the wrong, middle mode for hardware-coupled software.\n- **(B) Rs. 1,51,50,000** corresponds to about 303 person-months, i.e. treating the project as **organic** (2.4 x 100^1.05 = 2.4 x 125.9 = 302). But a sensor/motor-driven controller is never organic.\n- **(C) Rs. 5,67,00,000** corresponds to about 1134 person-months, an over-estimate that would need a larger exponent or size than given (e.g. using b = 1.25 or 110 KLOC).\n\n#### Takeaway\nAlways do it in three explicit steps: pick the mode from the wording, compute a x KLOC^b, then multiply by the per-person-month salary.",
  },
  // ERRATUM (2026-08 reviewer batch): sign slip: dropping the x factor leaves (-1/ln3)*8*0.1875 = -1.365, not +1.365
  "deep-learning-quiz-1-2025-may-q47": {
    explanation: "#### What we are computing\nWe need `dL/dw1` for `L = (1/2)(y_hat - y)^2`, on the network `y_hat = w3*sigma(w1 x) + w4*sigma(w2 x)` with `w1=1, w2=1, w3=8, w4=-4`, `x = -ln 3`, `y = 1 + 1/ln 3`.\n\n#### Step 1: forward pass (reuse of previous part)\n`a1 = w1 x = -ln 3`, `h1 = sigma(-ln 3) = 1/(1 + e^{ln 3}) = 1/4 = 0.25` \n`a2 = -ln 3`, `h2 = 0.25` \n`y_hat = 8(0.25) + (-4)(0.25) = 2 - 1 = 1`\n\n#### Step 2: chain rule\n`w1` influences the loss along one path: `w1 -> a1 -> h1 -> y_hat -> L`. So\n\n`dL/dw1 = (dL/dy_hat) * (dy_hat/dh1) * (dh1/da1) * (da1/dw1)`\n\nEvaluate each factor:\n\n1. `dL/dy_hat = (y_hat - y) = 1 - (1 + 1/ln 3) = -1/ln 3` \n   Numerically `-1/1.0986 = -0.9102`.\n2. `dy_hat/dh1 = w3 = 8` (output layer is linear, so its derivative is just the weight).\n3. `dh1/da1 = h1(1 - h1) = 0.25 * 0.75 = 0.1875` (the sigmoid derivative identity `sigma' = sigma(1-sigma)`).\n4. `da1/dw1 = x = -ln 3` (numerically `-1.0986`).\n\n#### Step 3: multiply\n`dL/dw1 = (-1/ln 3) * 8 * 0.1875 * (-ln 3)`\n\nThe `(-1/ln 3)` and `(-ln 3)` cancel exactly, leaving `+1`:\n\n`dL/dw1 = 8 * 0.1875 = 1.5`\n\nNumerical check: `(-0.9102) * 8 * 0.1875 * (-1.0986) = (-0.9102)(1.5)(-1.0986) = 1.5`. The odd-looking values `x = -ln 3` and `y = 1 + 1/ln 3` were engineered precisely so the logs cancel.\n\n#### Traps\n- Forgetting the sigmoid derivative factor `h1(1-h1)` gives `(-0.9102)(8)(-1.0986) = 8`, wrong.\n- Forgetting the input factor `x` gives `-1.365`, wrong (and negative - the sign alone flags the slip).\n- Getting one sign wrong yields `-1.5`; note **both** the error term and `x` are negative, so the product is positive.\n\nAnswer: **1.5**",
  },
  // ERRATUM (2026-08 reviewer batch): broken trap claim: 9 - Q = Q - 4 gives 6.5 (the KEY), not 6; the true route to 6 is double-wedging both curves
  "managerial-economics-quiz-2-2025-jan-q234": {
    images: [],
    explanation: "#### The tax\nThe government levies a **specific (per-unit) tax of INR 1** on cigarettes. Whichever side formally remits it, the economic effect is a **wedge of exactly Rs 1** between what buyers pay and what sellers keep:\n\n**P_B = P_S + 1.**\n\n#### Step 1: Write both sides in terms of the relevant price\n- Buyers respond to P_B, so demand is: **P_B = 10 - Q**.\n- Sellers respond to P_S (their net receipt), so supply is: **P_S = Q - 4**.\n\n#### Step 2: Impose the wedge and solve\nSubstitute P_B = P_S + 1:\n\n10 - Q = (Q - 4) + 1\n\n10 - Q = Q - 3\n\n10 + 3 = 2Q\n\n13 = 2Q\n\n**Q_t = 6.5** (thousand units).\n\n#### Step 3: Verify the prices are consistent\n- P_B = 10 - 6.5 = **3.50**\n- P_S = 6.5 - 4 = **2.50**\n- Difference = 3.50 - 2.50 = 1.00 = the tax. Correct.\n\n#### Step 4: Interpret\nQuantity falls from Q* = 7 to Q_t = 6.5, a reduction of 0.5 thousand units. This is the tax's intended effect of reducing consumption. Government revenue = t * Q_t = 1 * 6.5 = 6.5 (thousand rupees). Deadweight loss = (1/2) * t * change in Q = 0.5 * 1 * 0.5 = 0.25 (thousand rupees).\n\nBecause the demand and supply curves have equal absolute slopes here (both 1), the burden is split exactly **50-50**: the buyer price rises by 0.50 and the seller price falls by 0.50. This matches the incidence formula, buyers' share = e_s/(e_s + |e_d|) = 1/2 when the two elasticities are equal.\n\n#### Common slips\n- Answering 7 (forgetting the tax changes quantity at all) - the tax must reduce quantity when both curves slope normally.\n- Answering 6 by imposing the Rs 1 wedge on BOTH curves at once and solving 9 - Q = Q - 3, which double-counts it. (Note that shifting only the demand intercept, 9 - Q = Q - 4, is algebraically identical to the correct wedge and still gives 6.5.)\n- Answering 7.5 - that is the *subsidy* case, where the wedge goes the other way.\n\n**Answer: Q_t = 6.5 (thousand units).**",
  },
  // ERRATUM (2026-08 reviewer batch): false undiscounted ranking: B (60) is the SMALLEST total; true order C (100) > A (70) > B (60)
  "corporate-finance-quiz-1-2025-sep-q58": {
    explanation: "#### The rule\n\nUnder the NPV criterion, among **mutually exclusive** projects of equal cost, choose the one with the **highest positive NPV**. NPV = PV(inflows) − initial outlay, discounting at the required return of 10%. Each project costs Rs 40 lakh today.\n\n#### Project-A: Rs 30 lakh at t = 2, Rs 40 lakh at t = 5\n\n| Year | CF (lakh) | DF at 10% | PV (lakh) |\n|---|---|---|---|\n| 2 | 30 | 1/1.21 = 0.826446 | 24.793 |\n| 5 | 40 | 1/1.610510 = 0.620921 | 24.837 |\n| | | **PV total** | **49.630** |\n\nNPV_A = 49.630 − 40 = **+Rs 9.63 lakh**\n\n#### Project-B: Rs 10 lakh per year for 6 years (ordinary annuity)\n\nAF = [1 − 1.10^(−6)] / 0.10 = [1 − 0.564474] / 0.10 = 4.35526\n\nPV = 10 x 4.35526 = 43.553\n\nNPV_B = 43.553 − 40 = **+Rs 3.55 lakh**\n\n#### Project-C: Rs 100 lakh at t = 10\n\n(1.10)^10 = 2.593742, so DF = 0.385543\n\nPV = 100 x 0.385543 = 38.554\n\nNPV_C = 38.554 − 40 = **−Rs 1.45 lakh**\n\n#### Ranking\n\n| Project | NPV (lakh) | Verdict |\n|---|---|---|\n| **A** | **+9.63** | **Best — choose** |\n| B | +3.55 | Acceptable but inferior |\n| C | −1.45 | Reject outright |\n\n#### Why the other options are wrong\n\n- **(B) Project-B** — positive NPV, so it is *acceptable* in isolation, but its Rs 3.55 lakh is far below A's Rs 9.63 lakh. Note that **undiscounted** totals would rank the projects C (Rs 100 lakh) > A (Rs 70 lakh) > B (Rs 60 lakh) - a different order entirely - and PI ranking can also mislead; NPV, not gross cash or PI, is the value-maximising rule for mutually exclusive choices.\n- **(C) Project-C** — has by far the biggest headline number (Rs 100 lakh) but it arrives ten years out; discounting at 10% shrinks it to Rs 38.55 lakh, less than the Rs 40 lakh cost, so it actually **destroys** value.\n- **(D) None of these** — wrong, since two projects have strictly positive NPV.\n\nAnswer: **A**.",
  },
  // ERRATUM (2026-08 reviewer batch): wrong row: 7000/1.9487171 = 3,592.11 (not 3,591.62); total 8,950.66 rounds to the key 8,951 exactly
  "corporate-finance-quiz-1-2024-sep-q275": {
    explanation: "#### Cash-flow timeline\nDiscount rate r = 10% per year, constant.\n\n| Year t | Cash flow | Discount factor 1/(1.10)^t | Present value |\n|---|---|---|---|\n| 3 | 3,000 | 1/1.331 = 0.751315 | 2,253.94 |\n| 5 | 5,000 | 1/1.61051 = 0.620921 | 3,104.61 |\n| 7 | 7,000 | 1/1.948717 = 0.513158 | 3,592.11 |\n| | | **Total PV** | **8,950.66** |\n\n#### Working shown explicitly\n    PV = 3000/(1.10)^3 + 5000/(1.10)^5 + 7000/(1.10)^7\n\n- (1.10)^3 = 1.331        -> 3000/1.331 = 2,253.94\n- (1.10)^5 = 1.61051      -> 5000/1.61051 = 3,104.61\n- (1.10)^7 = 1.9487171    -> 7000/1.9487171 = 3,592.11\n\n    PV = 2,253.94 + 3,104.61 + 3,592.11 = **Rs 8,950.66 ~= Rs 8,951**\n\nThis rounds exactly to option **(D) Rs 8,951**; no other option is anywhere near.\n\n#### Why the distractors are wrong\n- **(A) Rs 15,000** is the simple **undiscounted sum** 3,000 + 5,000 + 7,000. It ignores the time value of money entirely. Since all cash flows arrive in the future and r > 0, the PV must be strictly less than 15,000.\n- **(B) Rs 11,598** is what you get by under-discounting - e.g. discounting each flow by only 1, 2 and 3 years respectively (3000/1.1 + 5000/1.21 + 7000/1.331 = 2727 + 4132 + 5259 = 12,118-ish) or similar mismatched exponents. The exponent must equal the actual year of receipt (3, 5, 7), not the position in the list (1, 2, 3).\n- **(C) Rs 10,000** is a round decoy with no derivation.\n\n#### Sanity check\nThe average receipt date is roughly year 5.3, and 15,000/(1.1)^5.3 ~ 9,100 - right in the neighbourhood of 8,950, confirming the answer's order of magnitude.",
  },
  // ERRATUM (2026-08 reviewer batch): arithmetic slip: 3 x 0.2 x 0.8^2 = 0.384; the true decomposition of 0.128 is 0.2 x 0.8^2
  "corporate-finance-quiz-1-2025-sep-q52": {
    explanation: "#### The question (from the figure)\n\n\"In a 3-bond pool, each bond has 20% default probability, and these bonds are perfectly correlated to each other (ρ = 1). What is the probability that all three bonds default together (for a senior tranche)?\"\n\n#### What perfect correlation does\n\nCorrelation ρ = 1 means the three bonds behave as a **single risk**: whatever happens to one happens to all. There are effectively only two states of the world:\n\n- **Bad state** (probability 0.20): every bond defaults.\n- **Good state** (probability 0.80): no bond defaults.\n\nThere is no state in which one or two default and the others survive — that would require imperfect correlation.\n\nTherefore\n\nP(all three default) = P(bad state) = **0.200**\n\n#### Contrast with the independent case\n\nThis is the whole point of the structured-finance example. If the three defaults were **independent** (ρ = 0):\n\nP(all three) = 0.20 x 0.20 x 0.20 = 0.008\n\nThe senior tranche — which only takes a loss when *all* the underlying bonds default — would look extremely safe (0.8% chance of loss). But as correlation rises towards 1, that probability climbs all the way to 20%, i.e. **25 times higher**, and the senior tranche is no safer than a single bond. This is exactly the mechanism that destroyed AAA-rated CDO tranches in 2008: correlations were assumed low and turned out to be near 1 in a systemic downturn.\n\n#### Why the other options are wrong\n\n- **(A) 0.008** — the **independence** answer, 0.2^3. It is the classic trap: it applies the multiplication rule for independent events when the question explicitly sets ρ = 1.\n- **(D) 0.512** — this is 0.8^3, the probability that **none** of three *independent* bonds defaults. Wrong event and wrong dependence assumption.\n- **(B) 0.128** — this is 0.2 x 0.8^2 (a specific bond defaults while the other two survive, under independence), again the wrong dependence assumption.\n\nAnswer: **C**, 0.200.",
  },
  // ERRATUM (2026-08 reviewer batch): option-B explanation argued the statement true then keyed it false; realigned with the pessimist-SHORT-selling reading (lesson-reviewer adjudicated)
  "corporate-finance-quiz-1-2024-sep-q277": {
    explanation: "#### Answer\n**(C) Momentum trading strategies make bubbles more likely to occur.**\n\n#### What a bubble is\nA bubble is a sustained, self-reinforcing rise of an asset's **market price above its fundamental value** (the present value of the cash flows it will actually generate). Investors buy not because the underlying earnings justify the price, but because they expect to resell to someone else at a still higher price - the \"greater fool\" mechanism.\n\n#### Why (C) is correct\nA momentum strategy says: *buy what has been rising, sell what has been falling*. This is positive-feedback trading. A price rise triggers momentum buying, which pushes the price higher, which triggers more momentum buying. Fundamentals never enter the loop. Widespread momentum trading therefore amplifies the initial deviation instead of correcting it, which is exactly the engine a bubble needs. (Historically: dot-com 1999, tulip mania, crypto run-ups.)\n\n#### Why the others are wrong\n- **(A)** \"A bubble occurs when the **fundamental** value rises too quickly.\" This is backwards by definition. If fundamental value genuinely rose, the price rise is *justified* and there is no bubble. A bubble is a gap between price and fundamentals, not fast growth of fundamentals.\n- **(B)** \"A bubble is **less** likely where people can easily switch from buying to selling.\" Keyed false, and the distinction it blurs is the classic short-selling argument: what curbs a bubble is pessimists being able to **short** - only then does negative information enter the price; bubbles thrive where shorting is *restricted*, so prices reflect only the optimists' views. Mere ease of *switching between buying and selling* is just liquidity, and liquidity feeds the flippers as much as the sellers - history's biggest bubbles lived in the most liquid markets. So easy switching by itself does not make bubbles less likely, and the statement fails.\n- **(D)** \"A bubble can never occur because trades take place very frequently.\" High trading frequency does not guarantee correct prices; in fact, extreme turnover is a documented *symptom* of bubbles (everyone flipping to the next buyer). Empirically bubbles have occurred repeatedly in highly liquid markets, so the claim is falsified by history.",
  },
  // ERRATUM (2026-08 reviewer batch): false route: 1.06 x 1.03 - 1 = 9.18%, not 5.94% — no consistent route produces 5.94%
  "corporate-finance-end-term-2025-sep-fn-q5": {
    explanation: "#### Reading the symbols in the figures\nThe images supply the notation: *i_t* is the home interest rate, *i\\*_t* is the foreign interest rate, and the expression asked for is (E^e_{t+1} − E_t)/E_t — the expected proportional change in the exchange rate.\n\n#### Uncovered interest parity (UIP)\nUIP says an investor must be indifferent between (a) lending at home and (b) converting to foreign currency, lending abroad, and converting back at the expected future rate. In exact (non-linearised) form, with E quoted as **foreign currency per unit of home currency**:\n\n(1 + i) = (1 + i\\*) × E_t / E^e_{t+1}\n\nRearranging for the expected change:\n\nE^e_{t+1} / E_t = (1 + i\\*) / (1 + i)\n\n#### Substituting the numbers\n- i = 3% (home), i\\* = 6% (foreign)\n\nE^e_{t+1} / E_t = 1.06 / 1.03 = 1.029126\n\nExpected rate of appreciation = (E^e_{t+1} − E_t)/E_t = 1.029126 − 1 = 0.029126 = **2.91%**\n\nAnswer: **(A) 2.91%**\n\n#### Intuition check\nThe home currency pays a *lower* interest rate (3% vs 6%). For investors to still be willing to hold it, it must be expected to **appreciate** — and by roughly the interest differential, about 3%. The exact calculation gives 2.91% rather than the crude approximation 6% − 3% = 3%.\n\n#### Why the other options are wrong\n- **(B) 0.91%** would be the answer if you used a wrong differential such as 1.06/1.05 or subtracted incorrectly.\n- **(C) 5.94%** follows from no consistent parity computation with these rates (multiplying the gross rates, 1.06 × 1.03 − 1, gives 9.18%, not this figure).\n- **(D) 7.94%** is even further off; it corresponds to compounding or adding the wrong terms.\n\n#### Note\nThe first-order approximation of UIP is i = i\\* + expected depreciation of home currency; here expected depreciation = 3 − 6 = −3%, i.e. a 3% appreciation. The exact version refines this to 2.91%.",
  },
  // ERRATUM (2026-08 reviewer batch): mis-attribution: 1.09/1.04 - 1 = +4.81%, not +4.59%; +4.59% is the sign-dropped twin of the key
  "corporate-finance-end-term-2025-jan-an-q56": {
    explanation: "#### Interest rate parity\n\nUncovered/covered interest parity links interest differentials to expected currency movements. If a currency offers a **higher** nominal interest rate, it must be expected to **depreciate**, otherwise investors could earn a riskless extra return by borrowing in the low-rate currency and lending in the high-rate one.\n\nFor the value of THB measured in CNY:\n\n`Expected appreciation of THB = (1 + i_CNY)/(1 + i_THB) - 1`\n\n#### Substituting\n\n- `i_THB = 9% = 0.09` (Thailand)\n- `i_CNY = 4% = 0.04` (China)\n\n`= 1.04 / 1.09 - 1 = 0.954128 - 1 = -0.045872 = -4.59%`\n\nSo the THB is expected to **depreciate** by 4.59% against the CNY; as a rate of *appreciation* the figure is **-4.59%**, option **(A)**.\n\n#### Sanity check with the linear approximation\n\nThe familiar shortcut is `i_foreign_low - i_foreign_high = 4% - 9% = -5%`. The exact formula gives -4.59%, close to -5% as expected, confirming both the sign and the magnitude.\n\n#### Why the others are wrong\n- **(D) +4.59%** has the correct magnitude but the wrong sign — the depreciation quoted as if it were an appreciation. (Note that `1.09/1.04 - 1` is +4.81%, a different number: the reverse-ratio slip does not produce this option.)\n- **(B) -2.85%** and **(C) 2.85%** do not follow from any correct parity computation with these two rates; 2.85% is not `1.04/1.09 - 1` under any convention here.\n\nKey takeaway: high interest rate currency -> expected depreciation.",
  },
  // ERRATUM (2026-08 reviewer batch): ±4.81% IS 1.09/1.04 - 1 (the sibling sitting's 9%/4% numbers), not a 'mis-specified' computation
  "corporate-finance-end-term-2026-jan-an-q19": {
    explanation: "#### Uncovered interest rate parity (UIP)\n\nUIP says capital moves until investing at home and investing abroad (with the currency converted back) give the same expected return.\n\nLet `e` be the exchange rate expressed as **foreign currency per unit of domestic currency**, so a *rise* in e is an **appreciation of the domestic currency**.\n\nStrategy 1 - invest 1 unit of domestic currency at home:\n`Payoff = 1 + i_d = 1.05`\n\nStrategy 2 - convert to foreign currency, invest abroad, convert back:\n`Payoff = e_t (1 + i_f) / e_{t+1} = e_t (1.08) / e_{t+1}`\n\n#### Setting them equal\n\n`1 + i_d = (1 + i_f) x e_t / e_{t+1}`\n\n=> `e_{t+1} / e_t = (1 + i_f) / (1 + i_d) = 1.08 / 1.05 = 1.02857`\n\n#### Expected rate of appreciation of the domestic exchange rate\n\n`= 1.02857 - 1 = 0.02857 = 2.86%`\n\nAnswer **(C) 2.86%**.\n\n#### Economic intuition\n\nThe foreign country offers the higher interest rate (8% vs 5%). Investors will only be content to keep money in the low-yielding domestic asset if they expect the domestic currency to **appreciate** by roughly the interest differential, compensating the 3% yield shortfall. Appreciation is therefore positive, which immediately rules out the negative options.\n\n#### Why the distractors are wrong\n\n- **(B) -2.86%** - the right magnitude but the wrong sign; obtained by treating the high-interest currency as the one that appreciates, or by quoting the exchange rate the other way round (domestic per foreign) without relabelling appreciation vs depreciation.\n- **(A) -4.81% / (D) 4.81%** - these are the sibling sitting's numbers: with rates 9% and 4%, 1.09/1.04 - 1 = ±4.81%. No computation with THIS question's 5% and 8% produces them; the correct exact differential is 0.03/1.05 = 2.857%.\n\nThe simple approximation `i_f - i_d = 8% - 5% = 3%` also points clearly to +2.86% as the exact figure.",
  },
  // ERRATUM (2026-08 reviewer batch): invented '240 - 200' route; even the no-limited-liability slip gives 95.6, not 40
  "corporate-finance-quiz-2-2025-jan-q259": {
    explanation: "#### Recap of the shared set-up\n- Flood (prob 0.04): farm payoff = 240 thousand.\n- No flood (prob 0.96): farm payoff = 600 thousand.\n- Loan of 400 thousand; from the previous part the **promised repayment** is $F = 490$ thousand (a 22.5% promised rate), derived from\n$400 = \\frac{0.04(240) + 0.96F}{1.20} \\;\\Rightarrow\\; F = 490$\n\n#### Equity is the residual claimant\nEquity gets whatever is left **after** the creditor is paid, and cannot go below zero (limited liability):\n$\\text{Equity payoff} = \\max(\\text{Farm payoff} - F,\\; 0)$\n\n#### State-by-state payoff table\n| State | Prob | Farm payoff | Creditor gets | Equity gets |\n|---|---|---|---|---|\n| Flood | 0.04 | 240 | 240 (all of it — default) | $\\max(240-490, 0) = \\mathbf{0}$ |\n| No flood | 0.96 | 600 | 490 (full promise) | $600 - 490 = \\mathbf{110}$ |\n\nIn the flood state the farm's entire output is swallowed by the creditor, so equity is wiped out — but **not negative**. That is the option-like nature of levered equity.\n\n#### Expected equity payoff\n$E[\\text{Equity}] = 0.04(0) + 0.96(110) = \\mathbf{105.6 \\text{ thousand}}$\n\nAnswer: **(A)**.\n\n#### Consistency check\nTotal expected farm payoff $= 0.04(240) + 0.96(600) = 9.6 + 576 = 585.6$.\nExpected creditor payoff $= 0.04(240) + 0.96(490) = 9.6 + 470.4 = 480$.\n$585.6 - 480 = 105.6$ ✓ The claims add up exactly to the whole pie.\n\nAlso note the equity value today: $105.6 / 1.20 = 88$ thousand. (The 100 thousand of equity put in exceeds this, which is simply the consequence of the farm's NPV: $585.6/1.2 = 488 < 500$.)\n\n#### Why the distractors are wrong\n- **(B) 250 thousand** — looks like $600 - 350$ or some invented residual; it ignores the actual promised repayment of 490.\n- **(C) 100.75 thousand** — near-miss produced by using a slightly wrong $F$ (e.g. 495) or by discounting when the question asks for the payoff *in the next year*, not its present value.\n- **(D) 40 thousand** — follows from no consistent claim-splitting with these numbers (even forgetting limited liability gives $0.04(240-490) + 0.96(110) = 95.6$, not 40). Under limited liability the flood-state equity payoff is exactly **0**, never negative.",
  },
  // ERRATUM (2026-08 reviewer batch): false rounding claim: the forget-recovery route gives 57.14%, which does not 'round to' 58.57%
  "corporate-finance-quiz-2-2026-jan-q22": {
    explanation: "#### The setup\n- Project cost today: **500** thousand, financed by a **400** thousand loan + **100** thousand equity.\n- Next year: success (prob **0.70**) pays **900**; failure (prob **0.30**) recovers only **100**.\n- Cost of capital (the creditor's required *expected* return): **10%** per year.\n\n#### Who gets what next year\nDebt is **senior**: the creditor is paid first, up to the promised amount D; the equity holder gets whatever is left.\n- In **failure** the whole project is worth only 100, less than any sensible promised amount, so the creditor seizes the entire 100 and equity gets 0. This is a **default with partial recovery of 100**.\n- In **success** the project pays 900, comfortably more than D, so the creditor receives the full promised **D**.\n\n#### Pricing the loan\nThe creditor lends 400 today and requires a 10% *expected* return, so the **expected** repayment discounted at 10% must equal 400:\n\n    [0.70 * D + 0.30 * 100] / 1.10 = 400\n\nMultiply out:\n\n    0.70 D + 30 = 440\n    0.70 D = 410\n    D = **585.71 thousand**\n\n#### Converting to a promised rate\nThe promised rate is the contractual return *if there is no default*:\n\n    r_promised = D / 400 - 1 = 585.71/400 - 1 = 1.46428 - 1 = **0.4643 = 46.43%**\n\nAnswer **C**.\n\n#### Why the other options are wrong\n- **(A) 28.33%** - roughly what you get if you ignore the recovery value entirely being seized... e.g. 0.70 D = 440 gives D = 628.6 (57.1%), while assuming *no* default risk gives just 10%. 28.33% arises from averaging the required return with the default rate.\n- **(B) 35.27%** - typically from discounting the promised (rather than expected) payoff, or from applying the 30% failure probability to the loan balance directly.\n- **(D) 58.57%** - a near-miss echoing the digits of the correct D = 585.71; note that fully forgetting the 100 recovery gives 0.70 D = 440 -> D = 628.57, i.e. a 57.1% promised rate - a different number. The lender does recover 100, which lowers the promised rate needed.\n\n#### The key distinction\n**Expected return = 10%** (what the lender actually earns on average). **Promised rate = 46.43%** (the quoted coupon, received only 70% of the time). The 36.4-point gap is the credit spread compensating for the 30% chance of collecting only 100 instead of 585.71.",
  },
  // ERRATUM (2026-08 reviewer batch): false shortcut: 19% ALSO beats 18%, so beta>1 eliminates only two options, not three
  "corporate-finance-quiz-2-2025-jan-q256": {
    explanation: "#### Given (from the figure)\n- Risk-free rate $r_f = 8\\%$\n- Expected market return $r_m = 18\\%$\n- Beta of the asset $\\beta_i = 1.5$\n- CAPM equation supplied: $r_i = r_f + \\beta_i(r_m - r_f)$\n\n#### Step 1 — Market risk premium\nThe market risk premium is the extra return the market earns over the risk-free asset:\n\n$r_m - r_f = 18\\% - 8\\% = 10\\%$\n\n#### Step 2 — Scale it by beta\nBeta tells us how much *systematic* risk this asset carries relative to the market. With $\\beta = 1.5$, the asset is 1.5 times as sensitive to market moves, so it must earn 1.5 times the market's risk premium:\n\n$\\beta_i(r_m - r_f) = 1.5 \\times 10\\% = 15\\%$\n\n#### Step 3 — Add back the risk-free rate\n$r_i = 8\\% + 15\\% = \\mathbf{23\\%}$\n\nAnswer: **(D)**.\n\n#### Sanity check\nSince $\\beta > 1$, the required return must exceed the market's 18%, which eliminates 7% and 15% on sight. Of the two survivors, 19% and 23%, only 23% matches scaling the full 10% premium by 1.5.\n\n#### Why the distractors are wrong\n- **(A) 7%** — below the risk-free rate. No risky asset with positive beta can require less than $r_f$; that would mean investors accept risk for *less* than a guaranteed return.\n- **(B) 19%** — comes from adding beta as a flat increment, e.g. $18\\% + 1\\%$, or from $8 + 1.5 \\times (18-11)$-type slips. It ignores the multiplicative role of beta on the full 10% premium.\n- **(C) 15%** — this is just the risk-premium component $\\beta(r_m - r_f) = 15\\%$ **without adding back $r_f$**. A very common mistake: the CAPM result is the risk-free base *plus* the scaled premium, not the premium alone.\n\n#### Concept\nCAPM prices only **systematic** (undiversifiable) risk, measured by beta. Total volatility is irrelevant here — an asset with huge idiosyncratic risk but $\\beta = 1.5$ still requires exactly 23%.",
  },
  // ERRATUM (2026-08 reviewer batch): 16,350 hand-wave neutralised: double-discounting both flows gives 17,801, not 16,350
  "corporate-finance-end-term-2025-sep-fn-q2": {
    explanation: "#### What is being asked\nThe maximum price a firm should pay for a project is its **present value (PV)** — the value today of all future cash flows discounted at the prevailing rate of return. Pay more than that and the NPV turns negative.\n\n#### Cash-flow timeline\n| Year | Cash flow | Discount factor at 6% | PV |\n|---|---|---|---|\n| 1 | Rs 8,000 | 1/1.06 = 0.943396 | 7,547.17 |\n| 2 | Rs 12,000 | 1/1.06² = 1/1.1236 = 0.889996 | 10,679.96 |\n\n#### Working\n\nPV = 8000/(1.06) + 12000/(1.06)²\n\n- 8000 / 1.06 = **7,547.17**\n- 1.06² = 1.1236, so 12000 / 1.1236 = **10,679.96**\n- Total PV = 7,547.17 + 10,679.96 = **18,227.13 ≈ Rs 18,227**\n\nSo the firm should pay at most **Rs 18,227**, which is option **(C)**.\n\n#### Why the other options are wrong\n- **(D) Rs 20,000** is the *undiscounted* sum 8,000 + 12,000. It ignores the time value of money entirely — money received in one and two years is worth less than money today.\n- **(B) Rs 16,350** follows from no clean discounting route with these numbers (even discounting *both* flows by two full years gives 17,801) - it is simply a low decoy.\n- **(A) Rs 12,000** simply takes one of the raw cash flows and has no valuation logic behind it.\n\n#### Key takeaway\nMaximum acceptable price = PV of future cash flows at the opportunity cost of capital. At that price NPV = 0; anything less gives a positive NPV.",
  },
  // ERRATUM (2026-08 reviewer batch): the stored KEY was the literal placeholder
  // '[image option — see the worked solution]'. Options re-typeset from the
  // explanation's own image transcriptions (A: expected consumption; B: crossed
  // subscripts; C: utility of expected consumption; D: expected utility — keyed).
  // Texts mirror the lesson q2-02's KaTeX options so answer text-matching passes.
  "corporate-finance-quiz-2-2025-sep-q222": {
    options: [
      { text: "$U(c_1, c_2) = \\pi_1 c_1 + \\pi_2 c_2$", correct: false },
      { text: "$U(c_1, c_2) = \\pi_1 u(c_2) + \\pi_2 u(c_1)$", correct: false },
      { text: "$U(c_1, c_2) = u(\\pi_1 c_1 + \\pi_2 c_2)$", correct: false },
      { text: "$U(c_1, c_2) = \\pi_1 u(c_1) + \\pi_2 u(c_2)$", correct: true },
    ],
    answer: "$U(c_1, c_2) = \\pi_1 u(c_1) + \\pi_2 u(c_2)$",
  },
  // ERRATUM (2026-08 reviewer batch, addendum): the 18-from-half-mishandling story is irreproducible (half dropped gives A=6.25, half doubled gives A=25); replaced with the reviewer plug-back anchor (U(Y)=0.0104; none of A=10/15/18 hit 0.05)
  "corporate-finance-quiz-2-2025-sep-q227": {
    explanation: "#### Reading the fragments\n\nThe images give the utility function and the risky asset's parameters:\n\n$U(r)=E(r)-\\tfrac12 A\\sigma^2,\\qquad E(r_Y)=14\\%,\\qquad \\sigma_Y=12\\%$\n\nAsset X is risk-free at 5%, so $\\sigma_X = 0$ and $U(X) = 0.05$.\n\n#### Indifference condition\n\n\"Indifferent\" means the two assets give the **same** utility:\n\n$U(X)=U(Y)$\n$0.05 = 0.14-\\tfrac12 A(0.12)^2$\n\n#### Solve for A\n\n$\\tfrac12 A(0.0144)=0.14-0.05=0.09$\n$0.0072\\,A = 0.09$\n$A=\\frac{0.09}{0.0072}=\\mathbf{12.5}$\n\nSo the answer is **(B)**.\n\n#### A note on units — this is the whole trap\n\nThe mean-variance utility $E(r)-\\frac12A\\sigma^2$ is only dimensionally consistent if returns are entered as **decimals**. If you plug in whole percentage points you get\n\n$\\tfrac12 A(144)=9 \\;\\Rightarrow\\; A=0.125,$\n\nwhich is 100 times too small and is not among the options — a clear signal that decimals are intended. Converting: $0.125 \\times 100 = 12.5$.\n\n#### Why the distractors are wrong\n\n- **(A) 10.0** — would give $U(Y)=0.14-0.5(10)(0.0144)=0.068$, i.e. 6.8% > 5%, so the investor would strictly *prefer* the risky asset, not be indifferent.\n- **(C) 15.0** — gives $U(Y)=0.14-0.108=0.032$ (3.2%), below 5%, so the risk-free asset would be strictly preferred.\n- **(D) 18.0** — gives $U(Y)=0.14-0.1296=0.0104$, far below 5%; it reconciles with no clean mishandling of the formula (dropping the ½ entirely gives $A=6.25$; halving the penalty twice gives $A=25$ — neither lands on 18). The plug-back check settles every option: only $A=12.5$ makes $U(Y)$ exactly 0.05.",
  },
  // ERRATUM (2026-08 reviewer batch, addendum): 75% de-attributed (raw-numerator 0.13/0.16 = 81.25%, not 75%); 25% and 100% pinned to their real half-mishandling routes (A doubled to 8 / halved to 2)
  "corporate-finance-quiz-2-2026-jan-q16": {
    explanation: "#### Reading the figures\nThe fragments give the risk-aversion coefficient `A = 4`, the risky asset's `E(r) = 0.13`, its `sigma^2 = 0.04`, the objective `U = E(r) - (1/2) A sigma^2`, and the unknown `w*`. The risk-free rate is rf = 0.05.\n\n#### The optimisation problem\nPut weight w in the risky asset and (1 - w) in the risk-free asset. The complete portfolio has\n\n    E(rC) = rf + w * [E(r) - rf]\n    sigma_C^2 = w^2 * sigma^2      (risk-free asset contributes no variance)\n\nSubstitute into the mean-variance utility:\n\n    U(w) = rf + w[E(r) - rf] - (1/2) A w^2 sigma^2\n\nDifferentiate with respect to w and set to zero:\n\n    dU/dw = [E(r) - rf] - A w sigma^2 = 0\n\n    => **w* = [E(r) - rf] / (A * sigma^2)**\n\n(The second derivative is -A sigma^2 < 0, so this is a maximum.)\n\n#### Substituting\nRisk premium = 0.13 - 0.05 = **0.08**. Denominator = 4 * 0.04 = **0.16**.\n\n    w* = 0.08 / 0.16 = 0.50 = **50%**\n\nAnswer **B**.\n\n#### Why the other options are wrong\n- **(A) 25%** - the divide-by-2-again error: mishandling the 1/2 in the utility doubles A to 8, and 0.08/(8 x 0.04) = 25%. Note the 1/2 **cancels** in the first-order condition - do not divide by 2 again.\n- **(C) 75%** - reconciles with no clean slip (even the raw-numerator error 0.13/(4 x 0.04) gives 81.25%, not 75%).\n- **(D) 100%** - the mirror slip: halving A to 2 gives 0.08/(2 x 0.04) = 1.00, i.e. betting everything on the risky asset.\n\n#### Economic reading\nThe investor allocates half her wealth to the risky asset. Higher A (more risk aversion) or higher variance would shrink w*; a fatter risk premium would raise it. Since w* < 1 she is a lender at the risk-free rate, not a borrower.",
  },
};
for (const q of bank) {
  const p = PATCHES[q.id];
  if (p) Object.assign(q, p);
}

// Targeted in-explanation corrections (adversarial review findings, verified
// by recomputation; keys/options untouched).
{
  // q251's solution forgot the tie vector 1111: there are SIX ties, so strict
  // ">" yields 5 ones, not 6. Its own sibling q252 counts the 6 correctly.
  const q251 = bank.find((q) => q.id === "deep-learning-quiz-1-2025-jan-q251");
  if (q251?.explanation) {
    q251.explanation = q251.explanation
      .replace("you would get only 6 ones", "you would get only 5 ones")
      .replace(
        "the 5 tied vectors (0000, 1010, 1001, 0110, 0101)",
        "the 6 tied vectors (0000, 1010, 1001, 0110, 0101, 1111)",
      );
  }
}

// integrity: unique ids
const seen = new Map();
for (const q of bank) seen.set(q.id, (seen.get(q.id) ?? 0) + 1);
const dup = [...seen].filter(([, n]) => n > 1);
if (dup.length) {
  console.error(`DUPLICATE IDS: ${dup.map(([id]) => id).join(", ")}`);
  process.exit(1);
}

fs.writeFileSync(path.join(OUT_DIR, "questions.json"), JSON.stringify(bank, null, 1) + "\n", "utf8");

const byTerm = {};
for (const q of bank) byTerm[q.term] = (byTerm[q.term] ?? 0) + 1;
console.log(`${bank.length} questions -> src/content/${slug}/questions.json`);
console.log(`${copied.size} figures -> public/duo-assets/${slug}/  (${imgTotal} question-image links)`);
for (const [t, n] of Object.entries(byTerm)) console.log(`  ${t}: ${n}`);
console.log(`with images: ${bank.filter((q) => q.images.length).length} · no options (typed): ${bank.filter((q) => !q.options.length).length}`);
