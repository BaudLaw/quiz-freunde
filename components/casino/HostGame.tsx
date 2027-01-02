"use client";

import { useCallback, useState } from "react";
import QRCode from "react-qr-code";
import { chips, ChipStacks } from "@/components/casino/Chips";
import { useCasino, useTimer } from "@/components/casino/useCasino";
import HostEnd from "@/components/HostEnd";
import { api } from "@/lib/client/api";
import { MIN_PLAYERS } from "@/lib/casino/engine";
import { formatNumber } from "@/lib/casino/numbers";
import type { CasinoView } from "@/lib/casino/view";

const button =
  "rounded-lg border border-slate-600 bg-slate-900 px-4 py-2 font-bold enabled:cursor-pointer enabled:hover:border-cyan-300 disabled:opacity-40";
const primary = `${button} !border-cyan-300 !bg-cyan-500 !text-black px-8 py-3 text-lg`;

const PHASES = {
  lobby: "Lobby",
  guess: "Schätzen",
  betting: "Setzrunde",
  hint: "Hinweis gezeigt",
  showdown: "Showdown",
  payout: "Pot berechnet",
  hand_complete: "Ausbezahlt",
  finished: "Spiel beendet",
};

// Der eine naechste Schritt mit Begruendung, falls er noch nicht geht.
function nextStep(view: CasinoView): { type: string; label: string; blocked?: string } {
  const name = (id: string) => view.players.find((p) => p.id === id)?.name || "";

  switch (view.phase) {
    case "lobby":
      return {
        type: "start",
        label: "Spiel starten",
        blocked: view.players.length < MIN_PLAYERS ? `Es braucht mindestens ${MIN_PLAYERS} Spieler.` : "",
      };
    case "guess":
      return {
        type: "betting",
        label: "Setzrunde 1 starten",
        blocked: view.host!.missing.length ? `Es fehlt: ${view.host!.missing.map(name).join(", ")}` : "",
      };
    case "hint":
      return { type: "betting", label: `Setzrunde ${view.round + 1} starten` };
    case "betting": {
      const blocked = view.actor ? `${name(view.actor)} ist noch am Zug.` : "";
      return view.round < 3
        ? { type: "hint", label: `Hinweis ${view.round} zeigen`, blocked }
        : { type: "showdown", label: "Showdown starten", blocked };
    }
    case "showdown":
      return view.host!.nextReveal
        ? { type: "reveal", label: `Karte von ${name(view.host!.nextReveal)} aufdecken` }
        : { type: "solution", label: "Lösung zeigen" };
    case "payout":
      return { type: "payout", label: "Pot auszahlen" };
    default:
      return { type: "next", label: view.lastHand ? "Endstand anzeigen" : "Nächste Frage" };
  }
}

export default function HostGame({ code, onLeave }: { code: string; onLeave: () => void }) {
  const load = useCallback(() => api<CasinoView>(`/api/admin/casino/games?code=${code}`), [code]);
  const { view, error, offset, apply, refresh } = useCasino(code, load);
  const seconds = useTimer(view, offset);
  const [showGuesses, setShowGuesses] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function act(type: string, extra: object = {}) {
    if (!view || busy) return;
    setBusy(true);
    setMessage("");
    const result = await api<CasinoView>("/api/admin/casino/action", { code, type, stamp: view.stamp, ...extra });
    if (result.data) apply(result.data);
    else {
      setMessage(result.error);
      await refresh();
    }
    setBusy(false);
  }

  if (!view?.host) {
    return (
      <div className="grid justify-items-center gap-4 p-10">
        <p>{error || "Spiel wird geladen …"}</p>
        <button type="button" className={button} onClick={onLeave}>
          Zurück
        </button>
      </div>
    );
  }

  if (view.phase === "finished") {
    return <HostEnd rows={view.ranking.map((row) => ({ ...row, score: chips(row.score) }))} unit="Chips" onNewGame={onLeave} />;
  }

  const { phase, host } = view;
  const step = nextStep(view);
  const name = (id: string) => view.players.find((p) => p.id === id)?.name || "";
  const actor = view.players.find((p) => p.id === view.actor);

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-[1600px] flex-col gap-3 px-3 pt-3">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-black">Quiz Casino · Code {code}</h1>
          <p className="text-cyan-300" aria-live="polite">
            {view.paused ? "Pausiert" : PHASES[phase]}
            {phase !== "lobby" && ` · Frage ${view.index + 1}/${view.total}`}
            {view.round > 0 && ` · Setzrunde ${view.round}/3`}
            {phase !== "lobby" && ` · Blinds ${chips(view.small)}/${chips(view.big)}`}
          </p>
        </div>
        <div className="flex gap-2">
          <a className={button} href={`/casino/display/${code}`} target="_blank" rel="noreferrer">
            Display öffnen
          </a>
          <button type="button" className={button} onClick={onLeave}>
            Zur Übersicht
          </button>
        </div>
      </header>

      {message && <p className="rounded-lg bg-rose-950 px-4 py-2">{message}</p>}

      {phase === "lobby" ? (
        <section className="flex flex-wrap items-center gap-4">
          <div className="rounded-xl bg-white p-3">
            <QRCode value={`${window.location.origin}/casino/join?room=${code}`} size={140} />
          </div>
          <p className="text-slate-400">QR-Code scannen oder Code {code} eingeben. Er ist auch auf dem Display.</p>
        </section>
      ) : (
        <div className="grid items-stretch gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <section className="grid content-start gap-1 rounded-xl border border-slate-700 p-4">
            <p className="text-xl font-black">{view.question}</p>
            <p className="text-cyan-300">
              Lösung (nur Host): <strong>{formatNumber(host.answer || "0")} {view.unit}</strong>
            </p>
            {host.hints.map((hint, i) => (
              <p key={hint} className={`rounded-md border px-3 py-1 ${i < view.hints.length ? "border-cyan-300" : "border-slate-700 text-slate-400"}`}>
                Hinweis {i + 1}: {hint} {i >= view.hints.length && "· verborgen"}
              </p>
            ))}
            {host.source && <p className="text-sm text-slate-400">Quelle: {host.source}</p>}
          </section>
          <section className="grid content-start gap-1 rounded-xl border border-slate-700 p-4">
            <div className="flex items-end justify-between gap-2">
              <div>
                <p className="text-sm text-slate-400">Pot</p>
                <p className="text-4xl font-black text-cyan-300">{chips(view.pot)}</p>
              </div>
              <ChipStacks amount={view.pot} startChips={view.startChips} size={36} />
            </div>
            {view.pots.length > 1 &&
              view.pots.map((pot, i) => (
                <p key={i} className="text-sm">
                  {i ? `Side Pot ${i}` : "Main Pot"} {chips(pot.amount)}: {pot.eligible.map(name).join(", ")}
                </p>
              ))}
            {actor && host.legal && (
              <>
                <p className="mt-2 text-sm text-slate-400">Am Zug</p>
                <p className="text-xl font-black">{actor.name}</p>
                <p className="text-sm">
                  Offener Call: {chips(host.legal.toCall)}
                  {host.legal.min > 0 && ` · Mindestens auf ${chips(host.legal.min)}`}
                </p>
                <button
                  type="button"
                  className={`${button} text-sm`}
                  disabled={busy || view.paused}
                  onClick={() =>
                    window.confirm(`Für ${actor.name} ${host.legal!.toCall ? "folden" : "checken"}? Nur, wenn das Handy nicht mehr geht.`) &&
                    act("force")
                  }
                >
                  Für {actor.name} {host.legal.toCall ? "folden" : "checken"}
                </button>
              </>
            )}
            {view.payout?.pots.map((pot, i) => (
              <p key={i} className="text-sm">
                {i ? `Side Pot ${i}` : "Pot"} {chips(pot.amount)} → {pot.winners.map((id) => `${name(id)} ${chips(pot.shares[id])}`).join(", ")}
              </p>
            ))}
          </section>
        </div>
      )}

      <section className="bq-panel overflow-x-auto p-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-black">Spieler ({view.players.length})</h2>
          {phase !== "lobby" && (
            <button type="button" className={`${button} !py-1 text-sm`} onClick={() => setShowGuesses(!showGuesses)}>
              {showGuesses ? "Schätzungen verbergen" : "Schätzungen anzeigen"}
            </button>
          )}
        </div>
        <table className="w-full text-left">
          <thead className="text-xs uppercase text-slate-400">
            <tr>
              <th className="py-1">Spieler</th>
              <th>Stack</th>
              <th>Einsatz</th>
              <th>Schätzung</th>
              <th>Position</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {view.players.map((player) => (
              <tr
                key={player.id}
                data-testid={`player-${player.name}`}
                className={`border-t border-slate-700 ${view.actor === player.id ? "text-cyan-300" : ""} ${player.folded || player.out ? "opacity-50" : ""}`}
              >
                <td className="py-1 font-bold">{player.name}</td>
                <td>{chips(player.chips)}</td>
                <td>
                  {chips(player.committed)}
                  {view.round > 0 && ` (${chips(player.bet)})`}
                </td>
                <td>
                  {!player.guessed ? "–" : showGuesses || player.guess !== null ? formatNumber(host.guesses[player.id]) : "✓"}
                </td>
                <td>
                  {[view.dealer === player.id && "D", view.sb === player.id && "SB", view.bb === player.id && "BB"]
                    .filter(Boolean)
                    .join(" ") || "–"}
                </td>
                <td>
                  {view.actor === player.id ? "Am Zug" : player.out ? "Ausgeschieden" : player.last || "–"}
                  {phase === "lobby" && (
                    <button type="button" className={`${button} ml-2 !py-0 text-sm`} onClick={() => act("kick", { playerId: player.id })}>
                      Entfernen
                    </button>
                  )}
                  {phase === "guess" && host.missing.includes(player.id) && (
                    <button
                      type="button"
                      className={`${button} ml-2 !py-0 text-sm`}
                      disabled={busy || view.paused}
                      onClick={() =>
                        window.confirm(`${player.name} für diese Frage aussetzen? Bereits gesetzte Blinds bleiben im Pot.`) &&
                        act("sitout", { playerId: player.id })
                      }
                    >
                      Aussetzen
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="bq-actionbar -mx-3 mt-auto flex flex-wrap items-center justify-between gap-3 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={button} disabled={busy} onClick={() => act("pause", { paused: !view.paused })}>
            {view.paused ? "Fortsetzen" : "Pause"}
          </button>
          <button type="button" className={button} disabled={busy || view.paused} onClick={() => act("timer")}>
            {view.timerEnd ? "Timer aus" : `Timer ${host.timerSeconds || 60} s`}
          </button>
          {seconds !== null && <span className={`text-2xl font-black ${seconds === 0 ? "text-rose-400" : ""}`}>{seconds}</span>}
          <button
            type="button"
            className={`${button} border-rose-700`}
            disabled={busy}
            onClick={() =>
              window.confirm("Spiel wirklich beenden? Einsätze der laufenden Hand gehen zurück.") && act("finish")
            }
          >
            Spiel beenden
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {step.blocked && <span className="text-sm text-slate-400">{step.blocked}</span>}
          <button type="button" className={primary} disabled={busy || view.paused || Boolean(step.blocked)} onClick={() => act(step.type)}>
            {step.label}
          </button>
        </div>
      </div>
    </div>
  );
}
