"use client";

import type { ReactNode } from "react";
import { finalRanking } from "@/lib/higherLower/engine";
import type { HlView } from "@/lib/higherLower/view";

// Punkte der Kategorie, unter dem aufgeloesten Board.
export function CategoryPoints({ view }: { view: HlView }) {
  return (
    <div className="hl-slot grid content-center gap-2 text-center" style={{ maxWidth: "none", flex: "none", aspectRatio: "auto" }}>
      <p className="font-bold uppercase tracking-[0.3em] text-cyan-300">{view.set.title} aufgelöst</p>
      <ol className="flex flex-wrap justify-center gap-3">
        {view.results.map((result) => (
          <li
            key={result.playerId}
            className={`rounded-xl border-2 px-5 py-2 text-xl font-bold ${
              result.place === 1 ? "border-amber-300 bg-amber-300/10" : "border-slate-700"
            }`}
          >
            {result.place}. {view.players.find((p) => p.id === result.playerId)?.name} +{result.points}
          </li>
        ))}
      </ol>
    </div>
  );
}

// Siegerehrung.
export default function Results({ view, children }: { view: HlView; children?: ReactNode }) {
  const ranking = finalRanking(view.players);
  const winners = ranking.filter((p) => p.place === 1).map((p) => p.name);

  return (
    <div className="fixed inset-0 z-30 flex flex-col items-center justify-center gap-5 overflow-auto bg-slate-950/90 p-6 text-center">
      <p className="text-lg font-bold uppercase tracking-[0.3em] text-cyan-300">Spielende</p>
      <h2 className="text-5xl font-black text-amber-300 sm:text-7xl">🏆 {winners.join(" & ")}</h2>
      <ol className="grid w-full max-w-md gap-2">
        {ranking.map((row) => (
          <li
            key={row.id}
            className={`flex justify-between gap-4 rounded-xl border-2 px-5 py-3 text-xl font-bold ${
              row.place === 1 ? "border-amber-300 bg-amber-300/10" : "border-slate-700"
            }`}
          >
            <span>
              {row.place}. {row.name}
            </span>
            <span>{row.points} Punkte</span>
          </li>
        ))}
      </ol>
      {children}
    </div>
  );
}
