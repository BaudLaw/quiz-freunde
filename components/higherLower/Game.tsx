"use client";

import { useState } from "react";
import Board, { Players } from "@/components/higherLower/Board";
import Results, { CategoryPoints } from "@/components/higherLower/Results";
import { useCountdown, useGame } from "@/components/higherLower/useGame";
import { api } from "@/lib/client/api";
import { formatValue, type HlAction } from "@/lib/higherLower/engine";
import type { HlView } from "@/lib/higherLower/view";

const button =
  "rounded-xl border border-slate-600 bg-slate-900 px-4 py-2 font-bold enabled:cursor-pointer enabled:hover:border-cyan-300 disabled:opacity-40";

export default function Game({ code, onLeave }: { code: string; onLeave: () => void }) {
  const { view, error, offset, apply, refresh } = useGame(
    `/api/admin/higher-lower/games?code=${code}`,
    code
  );
  const seconds = useCountdown(view, offset);
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [solutions, setSolutions] = useState(false);

  async function act(action: HlAction | { type: "undo" }) {
    if (!view || busy) return;
    setBusy(true);
    setMessage("");
    const result = await api<HlView>("/api/admin/higher-lower/action", {
      code,
      version: view.version,
      action,
    });
    if (result.data) apply(result.data);
    else {
      setMessage(result.error);
      await refresh();
    }
    setSelected("");
    setBusy(false);
  }

  if (!view) {
    return (
      <div className="grid justify-items-center gap-4 p-10">
        <p>{error || "Spiel wird geladen …"}</p>
        <button type="button" className={button} onClick={onLeave}>
          Zurück
        </button>
      </div>
    );
  }

  const playing = view.phase === "playing";
  const current = view.players[view.turn];
  const last = view.event.type === "correct" || view.event.type === "wrong" ? view.event : null;
  const lastName = last && view.players.find((p) => p.id === last.playerId)?.name;
  const chosen = view.open.some((card) => card.id === selected) ? selected : "";

  return (
    <div className="flex min-h-dvh flex-col gap-3 p-3">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-black">{view.set.title}</h1>
          <p className="text-sm text-slate-400">
            Kategorie {view.setIndex + 1}/{view.setCount} · Runde {view.round}
            {view.suddenDeath && " · Stechen"} · Code {code}
          </p>
        </div>
        <p className="text-lg font-bold" aria-live="polite">
          {playing && (chosen ? "Jetzt Position anklicken" : `${current.name} ist dran`)}
          {last && (
            <span className={`block text-sm ${last.type === "correct" ? "text-green-400" : "text-rose-400"}`}>
              {lastName}: {last.type === "correct" ? "richtig" : "falsch"}
            </span>
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          <a className={button} href={`/higher-lower/display/${code}`} target="_blank" rel="noreferrer">
            Display öffnen
          </a>
          <button type="button" className={button} onClick={onLeave}>
            Zur Übersicht
          </button>
        </div>
      </header>

      {message && <p className="rounded-xl bg-rose-950 px-4 py-2">{message}</p>}

      <div className="h-[62dvh] min-h-96">
        <Board
          view={view}
          selected={chosen}
          onSelect={setSelected}
          onPlace={(position) => chosen && act({ type: "place", itemId: chosen, position })}
          summary={<CategoryPoints view={view} />}
        />
      </div>

      {(view.phase === "noLives" || view.phase === "categoryDone" || view.phase === "revealed") && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          {view.phase === "noLives" && (
            <>
              <p className="w-full text-center font-bold">Niemand hat mehr ein Leben.</p>
              <button type="button" className={button} disabled={busy} onClick={() => act({ type: "suddenDeath" })}>
                Stechen mit 1 Herz
              </button>
            </>
          )}
          {view.phase !== "revealed" ? (
            <button type="button" className={`${button} !bg-cyan-500 !text-black`} disabled={busy} onClick={() => act({ type: "reveal" })}>
              Board auflösen
            </button>
          ) : (
            <button type="button" className={`${button} !bg-cyan-500 !text-black`} disabled={busy} onClick={() => act({ type: "next" })}>
              {view.setIndex + 1 < view.setCount ? "Nächste Kategorie starten" : "Endrangliste anzeigen"}
            </button>
          )}
        </div>
      )}

      <Players view={view}>
        {(playerId) =>
          playing && (
            <div className="mt-1 flex justify-center gap-1">
              <button type="button" aria-label="Leben abziehen" className={`${button} !px-3 !py-0`} disabled={busy} onClick={() => act({ type: "lives", playerId, delta: -1 })}>
                −
              </button>
              <button type="button" aria-label="Leben geben" className={`${button} !px-3 !py-0`} disabled={busy} onClick={() => act({ type: "lives", playerId, delta: 1 })}>
                +
              </button>
            </div>
          )
        }
      </Players>

      <div className="relative z-40 flex flex-wrap justify-center gap-2">
        <button type="button" className={button} disabled={!chosen} onClick={() => setSelected("")}>
          Auswahl abbrechen
        </button>
        <button type="button" className={button} disabled={busy || !view.canUndo} onClick={() => act({ type: "undo" })}>
          Rückgängig
        </button>
        <button type="button" className={button} disabled={busy || !playing} onClick={() => act({ type: "skip" })}>
          Spieler überspringen
        </button>
        {seconds !== null && (
          <>
            <span className={`self-center px-2 text-2xl font-black ${seconds === 0 ? "text-rose-400" : ""}`}>{seconds}</span>
            <button type="button" className={button} disabled={busy} onClick={() => act({ type: "timer", command: view.timerEnd ? "pause" : "start" })}>
              {view.timerEnd ? "Timer pausieren" : "Timer starten"}
            </button>
            <button type="button" className={button} disabled={busy} onClick={() => act({ type: "timer", command: "reset" })}>
              Timer neu
            </button>
          </>
        )}
        <button type="button" className={button} onClick={() => setSolutions(!solutions)}>
          {solutions ? "Lösungen ausblenden" : "Lösungen anzeigen"}
        </button>
        <button
          type="button"
          className={`${button} border-rose-700`}
          disabled={busy || view.phase === "finished"}
          onClick={() => window.confirm("Spiel wirklich beenden?") && act({ type: "end" })}
        >
          Spiel beenden
        </button>
      </div>

      {solutions && (
        <ol data-testid="solutions" className="mx-auto grid w-full max-w-md gap-1 rounded-xl border border-amber-300/50 p-3">
          {view.solutions?.map((card, index) => (
            <li key={card.id} className="flex justify-between gap-3">
              <span>
                {index + 1}. {card.name}
              </span>
              <strong>{formatValue(card.value!, view.set.unit)}</strong>
            </li>
          ))}
        </ol>
      )}

      {view.phase === "finished" && (
        <Results view={view}>
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" className={button} disabled={busy || !view.canUndo} onClick={() => act({ type: "undo" })}>
              Rückgängig
            </button>
            <a className={button} href={`/higher-lower/display/${code}`} target="_blank" rel="noreferrer">
              Display öffnen
            </a>
            <button type="button" className={button} onClick={onLeave}>
              Zur Übersicht
            </button>
          </div>
        </Results>
      )}
    </div>
  );
}
