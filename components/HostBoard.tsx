"use client";

import { useState } from "react";
import { selectHostedQuestion } from "@/lib/hostAdmin";

type BoardQuestion = {
  id: string;
  category: string;
  points: number;
  is_played: boolean;
};

// Die Quizwand beim Host: Antippen oeffnet die Frage auf der Anzeige.
export default function HostBoard({
  roomCode,
  questions,
  onSelected,
}: {
  roomCode: string;
  questions: BoardQuestion[];
  onSelected: () => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  const categories = [...new Set(questions.map((q) => q.category))].sort();

  async function select(id: string) {
    setBusy(true);
    const { error } = await selectHostedQuestion(roomCode, id);
    if (error) alert("Frage konnte nicht geöffnet werden: " + error.message);
    await onSelected();
    setBusy(false);
  }

  return (
    <div className="bg-slate-800 rounded-2xl p-4 space-y-3">
      <p className="text-xl font-bold">Quizwand</p>
      <div
        className="grid gap-1 sm:gap-2"
        style={{
          gridTemplateColumns: `repeat(${Math.max(categories.length, 1)}, minmax(0, 1fr))`,
        }}
      >
        {categories.map((category) => (
          <div key={category} className="flex flex-col gap-1 sm:gap-2">
            <div className="flex h-12 items-center justify-center overflow-hidden break-words rounded-lg bg-cyan-950 text-center text-[10px] font-bold leading-tight sm:text-sm">
              {category}
            </div>
            {questions
              .filter((q) => q.category === category)
              .sort((a, b) => a.points - b.points)
              .map((q) => (
                <button
                  key={q.id}
                  disabled={q.is_played || busy}
                  onClick={() => select(q.id)}
                  className={`h-12 rounded-lg text-base font-black sm:text-xl ${
                    q.is_played
                      ? "border border-slate-700 bg-slate-900/70 text-slate-600"
                      : "bg-cyan-500 text-black disabled:opacity-60"
                  }`}
                >
                  {q.points}
                </button>
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}
