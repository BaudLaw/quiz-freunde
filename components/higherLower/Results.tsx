"use client";

import type { ReactNode } from "react";
import { finalRanking } from "@/lib/higherLower/engine";
import type { HlView } from "@/lib/higherLower/view";

// Abschluss einer Kategorie bzw. Siegerehrung.
export default function Results({ view, children }: { view: HlView; children?: ReactNode }) {
  const finished = view.phase === "finished";
  const ranking = finalRanking(view.players);
  const rows = finished
    ? ranking.map((p) => ({ id: p.id, name: p.name, place: p.place, points: p.points }))
    : view.results.map((r) => ({
        ...r,
        id: r.playerId,
        name: view.players.find((p) => p.id === r.playerId)?.name ?? "",
      }));
  const winners = ranking.filter((p) => p.place === 1).map((p) => p.name);

  return (
    <div className="fixed inset-0 z-30 flex flex-col items-center justify-center gap-5 overflow-auto bg-slate-950/90 p-6 text-center">
      <p className="text-lg font-bold uppercase tracking-[0.3em] text-cyan-300">
        {finished ? "Spielende" : `${view.set.title} abgeschlossen`}
      </p>
      {finished && (
        <h2 className="hl-slot text-5xl font-black text-amber-300 sm:text-7xl" style={{ maxWidth: "none", flex: "none" }}>
          🏆 {winners.join(" & ")}
        </h2>
      )}
      <ol className="grid w-full max-w-md gap-2">
        {rows.map((row) => (
          <li
            key={row.id}
            className={`flex justify-between gap-4 rounded-xl border-2 px-5 py-3 text-xl font-bold ${
              row.place === 1 ? "border-amber-300 bg-amber-300/10" : "border-slate-700"
            }`}
          >
            <span>
              {row.place}. {row.name}
            </span>
            <span>{finished ? `${row.points} Punkte` : `+${row.points}`}</span>
          </li>
        ))}
      </ol>
      {children}
    </div>
  );
}
