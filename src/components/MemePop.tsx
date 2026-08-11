"use client";

import { useState } from "react";

/** Tapping the streak or coin chip pops a random text meme — instant, offline,
 *  and in the app's own voice. Tap anywhere to dismiss. */

export type MemeKind = "streak" | "coins";

const MEMES: Record<MemeKind, string[]> = {
  streak: [
    "Streak 7 din ka, syllabus 7 saal ka lagta hai. Chalega. 🚶",
    "Ek din pehle: 'is baar pura syllabus khatam karke jaunga' — Ek din baad: 'options me se hi aayega na kuch 🥹'",
    "'Ye toh aasan hai' — famous last words, minute 1 of every PYQ 🪦",
    "Me: opens lesson. Brain: aaj gajab focus hai. Also brain, 2 min later: agar dinosaurs wapas aa gaye toh? 🦕",
    "Streak dekh ke laga topper ban gaya. Phir ek question galat hua. Wapas aukaat me. 🙏",
    "Duolingo ka owl dhamki deta hai. Diya bas silently judge karti hai. Zyada scary. 💀",
    "Concentration: 100. Distraction: bhi 100. Net zero. Carbon-neutral padhai. ♻️",
    "Padhai ka session: 25 min. Session ke baad 'reward' reel: 3 hours. Fair trade. 🤝",
  ],
  coins: [
    "Coins itne ho gaye, bas inko CGPA me convert karne wala feature baaki hai. (nahi aayega) 💸",
    "Topper: 'bas PYQ kar lo yaar' — The PYQs: 1,302. 🫠",
    "Marks do bhagwan, mehnat Diya se karwa lenge 🙏",
    "Exam hall me sab formula khud yaad aa jayega. Source: trust me bro 📜",
    "Beta, doctor-engineer bano. Main: maa main XP farm kar raha hoon 🧑‍🌾",
    "1 mark ka MCQ, 4 dost guess kar rahe A B C D — democracy in action 🗳️",
    "Backbenchers ki dua aur PYQ walo ka data — dono tere saath hai beta ✨",
    "Exam me sabse pehle naam likhna. Itna toh syllabus me tha. ✍️",
  ],
};

export function MemePop({ kind, onClose }: { kind: MemeKind; onClose: () => void }) {
  // picked once per open so re-renders don't reshuffle mid-read
  const [meme] = useState(() => {
    const pool = MEMES[kind];
    return pool[Math.floor(Math.random() * pool.length)];
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-8 backdrop-blur-[2px]"
      onClick={onClose}
      role="button"
      aria-label="close meme"
    >
      <div className="w-full max-w-[300px] -rotate-2 rounded-[24px] border border-line bg-card px-6 py-7 text-center shadow-[0_18px_44px_rgba(18,43,41,.35)]">
        <p className="font-display text-[17px] font-extrabold leading-snug">{meme}</p>
      </div>
    </div>
  );
}
