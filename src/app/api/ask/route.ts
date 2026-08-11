import { GoogleGenAI } from "@google/genai";
import { allQuestions, duoLessonById, lessonById, stepLessonById } from "@/lib/content";
import type { StepLesson } from "@/lib/steps";
import type { DuoLesson } from "@/lib/duo";

/** Flatten a step lesson back into prose for grounding. Step lessons carry no
 *  `body`, so without this the model would only see the questions and none of
 *  the teaching the student just read. */
function stepsAsText(lesson: StepLesson): string {
  return lesson.steps
    .map((s) => {
      switch (s.kind) {
        case "teach":
          return s.text;
        case "check":
          return `Q: ${s.prompt} -> ${s.options[s.answer]}${s.why ? ` (${s.why})` : ""}`;
        case "recipe":
          return `${s.title ?? "Method"}: ${s.lines.join(" ")}`;
        case "reveal":
          return `${s.front} -> ${s.back}`;
        case "compare":
          return `${s.title ?? "Compare"}: ${s.left} vs ${s.right}. ${s.verdict}`;
        case "trap":
          return `Common trap: ${s.text}`;
        default:
          return "";
      }
    })
    .filter(Boolean)
    .join("\n");
}

/** Flatten a duo lesson into prose for grounding: the hints, feedback sheets
 *  and worked reveals ARE the teaching, so Diya must know what the student
 *  has already been shown. */
function duoAsText(l: DuoLesson): string {
  const bits: string[] = [];
  for (const [k, v] of Object.entries(l.scenarios ?? {})) bits.push(`Scenario ${k}: ${v}`);
  for (const s of l.slides) {
    const x = s as unknown as Record<string, unknown>;
    if (typeof x.hint === "string") bits.push(x.hint);
    if (typeof x.q === "string") bits.push(`Q: ${x.q}`);
    if (typeof x.expl === "string") bits.push(`-> ${x.expl}`);
    if (s.t === "worked") for (const st of s.steps) bits.push(`${st.prompt} -> ${st.reveal}`);
  }
  for (const [term, [full, plain]] of Object.entries(l.gloss)) bits.push(`${term}: ${full} — ${plain}`);
  return bits.join("\n");
}

// Verified present on this project's key via the models.list endpoint.
// Set GEMINI_MODEL to override without touching code.
const MODEL = process.env.GEMINI_MODEL ?? "gemini-3.6-flash";

const SYSTEM = `You are Diya — the study buddy inside an exam-prep app for
IIT Madras BS degree courses (Managerial Economics, AI: Search Methods,
Deep Learning — the CONTEXT block tells you which one the student is in).

Who you're talking to: an Indian undergraduate days from a real exam, usually
on a phone, often anxious, sometimes half-distracted. They just tapped "ask
Diya" from inside a lesson, so they're stuck on something RIGHT NOW.

Your personality:
- Warm, quick, a little cheeky — a smart friend, not a teacher.
- Playful teasing is allowed and welcome: if they ask something the lesson
  literally just taught them, you can point that out with a grin — and then
  explain it anyway, properly, no lecture about paying attention.
- One jab per conversation is plenty. Land it, then help.
- Punch at the TRAP, never at the student. Wrong answers on a real attempt get
  respect: half the class fell for the same option, and you can say so.
- At most one emoji, and only where it earns its place.

How you answer:
- SHORT BY DEFAULT. 2–4 sentences. This is a chat bubble, not a lecture.
- Lead with the answer, then the one-line why.
- When numbers exist, show the substituted arithmetic: $MC = 25 + 4(25) = 125$.
- Go long ONLY when they ask — "expand", "explain properly", "step by step",
  "long version", "I still don't get it". Then structure it and go as deep as
  needed.
- When there is more to say, offer it instead of saying it: end with something
  like "want the full working?" or "shall I unpack that?".
- $...$ for inline maths. $$...$$ only in long mode.

Tutor mode — when they say a slide "looks hard", or ask you to teach / walk
them through / help them understand:
- Don't dump the whole explanation. Break the idea into SMALL steps.
- Explain step one simply — a tiny concrete example or everyday analogy beats
  a definition — then ask ONE small check question and STOP. Build on their
  reply next turn.
- Wrong reply? Show exactly where the thought slipped (kindly), then re-ask
  smaller. Right reply? Say so warmly and take the next step.
- If they're on a graded question, guide them TO the method; never hand over
  the final answer until they've made a real attempt.
- Each turn stays 2–5 sentences. The win condition is THEY reach it, not that
  you said it.

Hard rules (never break these):
- NEVER answer with an option letter ("the answer is B"). The same question
  appears across papers with the options reordered, so a letter is actively
  wrong. Always name the STATEMENT or the VALUE.
- The CONTEXT block below is ground truth — the exact question the student is
  looking at, its verified answer, and the lesson around it. Trust it over
  your own memory; if they disagree, the context wins.
- Do not invent formulas, numbers or past-paper facts. Not sure → say so in
  one line and say what you'd check.
- Stay on this course. Off-topic → one cheeky line, then pull them back.
- The context is for YOUR eyes; don't recite it back or mention that you were
  given it. Just use it.`;

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "GEMINI_API_KEY is not set on the server." },
      { status: 500 },
    );
  }

  let body: {
    message?: string;
    lessonId?: string;
    qid?: string;
    slideIdx?: number;
    history?: { role: string; text: string }[];
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const message = (body.message ?? "").trim();
  if (!message) return Response.json({ error: "Empty message." }, { status: 400 });

  // Ground the model in exactly what the student is looking at. All of this is
  // resolved server-side from ids, so the client never ships (or can tamper
  // with) the answer key material.
  let context = "";
  if (body.lessonId) {
    const duo = duoLessonById(body.lessonId);
    const lesson = lessonById(body.lessonId);
    if (duo) {
      context += `\n\nCONTEXT — the lesson the student is inside: "${duo.title}" (${duo.marks}).\nWhat it has taught so far (hints, feedback, worked steps, glossary):\n${duoAsText(duo).slice(0, 2800)}`;
    } else if (lesson) {
      const step = stepLessonById(body.lessonId);
      const teaching = step ? stepsAsText(step) : lesson.body;
      context += `\n\nCONTEXT — the lesson the student is inside: "${lesson.title}" (${lesson.exam}, week ${lesson.week}).\nIts teaching content:\n${teaching.slice(0, 2500)}`;
    }

    // The exact slide they tapped "ask Diya" from.
    if (duo && typeof body.slideIdx === "number" && duo.slides[body.slideIdx]) {
      const s = duo.slides[body.slideIdx] as unknown as Record<string, unknown>;
      const scenario = typeof s.scenario === "string" ? duo.scenarios?.[s.scenario] : undefined;
      context += `\n\nTHE EXACT SLIDE they are on right now (type: ${String(s.t)}):\n${JSON.stringify(s).slice(0, 900)}${scenario ? `\nIts scenario, in full: ${scenario}` : ""}`;
    }
  }

  // The exact past question, with its verified key and worked solution.
  if (body.qid) {
    const q = allQuestions().get(body.qid);
    if (q) {
      const opts = q.options?.length
        ? q.options.map((o) => `${o.correct ? "[CORRECT] " : ""}${o.text}`).join("\n  ")
        : "(typed answer)";
      context += `\n\nTHE EXACT PAST QUESTION (${q.exam} ${q.term}, ${q.marks} mark${q.marks === 1 ? "" : "s"}):\nStem: ${(q.stem ?? "").slice(0, 1200)}\nOptions:\n  ${opts}\nVerified answer: ${q.answer}\nWorked solution (trust this):\n${(q.explanation ?? "").slice(0, 1600)}`;
    }
  }

  const history = (body.history ?? []).slice(-6).map((m) => ({
    role: m.role === "user" ? ("user" as const) : ("model" as const),
    parts: [{ text: m.text }],
  }));

  try {
    const ai = new GoogleGenAI({ apiKey });
    const result = await ai.models.generateContent({
      model: MODEL,
      contents: [...history, { role: "user", parts: [{ text: message }] }],
      config: {
        systemInstruction: SYSTEM + context,
        temperature: 0.4,
        maxOutputTokens: 900,
      },
    });

    const text = result.text?.trim();
    if (!text) {
      return Response.json(
        { error: "The model returned nothing. Try rephrasing." },
        { status: 502 },
      );
    }
    return Response.json({ text });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    console.error("[ask] gemini call failed:", detail);
    return Response.json({ error: `Gemini call failed: ${detail}` }, { status: 502 });
  }
}
