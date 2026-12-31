"use client";

import { useState } from "react";

type QuizSet = {
  id: string;
  title: string;
  validation?: { isBoardValid: boolean };
};

// Nach dem Spielende: naechstes Set im selben Raum mit denselben Spielern.
export default function NextRound({
  quizSets,
  playedTitle,
  onStart,
}: {
  quizSets: QuizSet[];
  playedTitle?: string;
  onStart: (quizSetId: string) => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  const playable = quizSets.filter((quiz) => quiz.validation?.isBoardValid);

  async function start(quiz: QuizSet) {
    if (
      !confirm(
        `"${quiz.title}" mit den gleichen Spielern starten? Alle Punkte beginnen bei 0.`
      )
    ) {
      return;
    }

    setBusy(true);
    await onStart(quiz.id);
    setBusy(false);
  }

  return (
    <div className="bg-slate-800 rounded-2xl p-4 space-y-3 border border-green-500">
      <p className="text-xl font-bold">Nächste Runde mit gleichen Spielern</p>
      {playable.length === 0 && (
        <p className="text-slate-400">Kein spielbares Quiz-Set gefunden.</p>
      )}
      {playable.map((quiz) => (
        <button
          key={quiz.id}
          disabled={busy}
          onClick={() => start(quiz)}
          className="w-full rounded-xl bg-green-600 p-4 text-left font-bold disabled:opacity-60"
        >
          {quiz.title}
          {quiz.title === playedTitle && (
            <span className="ml-2 text-sm font-normal">(gerade gespielt)</span>
          )}
        </button>
      ))}
    </div>
  );
}
