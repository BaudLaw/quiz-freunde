"use client";

import { useCallback, useState } from "react";
import QRCode from "react-qr-code";
import { AnswerCard } from "@/components/bluff/Parts";
import { useBluff, useTimer } from "@/components/bluff/useBluff";
import HostEnd from "@/components/HostEnd";
import { MIN_PLAYERS, ranking, REVEAL_PHASES } from "@/lib/bluff/engine";
import { mediaKind } from "@/lib/bluff/questions";
import type { BluffView } from "@/lib/bluff/view";
import { api } from "@/lib/client/api";

const button =
  "rounded-xl border border-slate-600 bg-slate-900 px-4 py-2 font-bold enabled:cursor-pointer enabled:hover:border-cyan-300 disabled:opacity-40";
const primary = `${button} !border-cyan-300 !bg-cyan-500 !text-black px-8 py-3 text-lg`;

const PHASES = {
  lobby: "Lobby",
  answer_input: "Antworten werden geschrieben",
  voting: "Abstimmung läuft",
  votes_reveal: "Stimmen sichtbar – Karten zum Auflösen anklicken",
  answer_reveal: "Auflösung – die richtige Antwort am besten zuletzt",
  round_complete: "Frage aufgelöst",
  game_finished: "Spiel beendet",
};

export default function HostGame({ code, onLeave }: { code: string; onLeave: () => void }) {
  const load = useCallback(() => api<BluffView>(`/api/admin/bluff/games?code=${code}`), [code]);
  const { view, error, offset, apply, refresh } = useBluff(code, load);
  const seconds = useTimer(view, offset);
  const [duration, setDuration] = useState(60);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function act(type: string, extra: object = {}) {
    if (!view || busy) return;
    setBusy(true);
    setMessage("");
    const result = await api<BluffView>("/api/admin/bluff/action", {
      code,
      version: view.version,
      action: { type, ...extra },
    });
    if (result.data) apply(result.data);
    else {
      setMessage(result.error);
      await refresh();
    }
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

  if (view.phase === "game_finished") {
    return (
      <HostEnd rows={ranking(view.players.filter((p) => !p.removed))} onNewGame={onLeave}>
        </HostEnd>
    );
  }

  const { phase, question } = view;
  const active = view.players.filter((p) => !p.removed);
  const revealing = REVEAL_PHASES.includes(phase);
  const last = view.round + 1 >= view.total;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-[1600px] flex-col gap-3 px-3 pt-3">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-black">
            Bluff Quiz · Code {code}
            {question && ` · Frage ${view.round + 1}/${view.total}`}
          </h1>
          <p className="text-cyan-300" aria-live="polite">{PHASES[phase]}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className={button} onClick={onLeave}>
            Zur Übersicht
          </button>
        </div>
      </header>

      {message && <p className="rounded-xl bg-rose-950 px-4 py-2">{message}</p>}

      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
      <div className="grid gap-3">
      {question && (
        <section className="rounded-2xl border border-slate-700 p-4">
          <p className="text-xl font-black">{question.text}</p>
          <p className="mt-1 text-green-300">
            Richtig: <strong>{question.answer}</strong>
          </p>
          {question.explanation && <p className="text-sm text-slate-400">{question.explanation}</p>}
          {["audio", "video"].includes(mediaKind(question.mediaUrl)) && (
            <div className="mt-2 flex gap-2">
              <button type="button" className={button} onClick={() => act("media", { command: view.mediaPlaying ? "pause" : "play" })}>
                {view.mediaPlaying ? "Medium pausieren" : "Medium abspielen"}
              </button>
              <button type="button" className={button} onClick={() => act("media", { command: "restart" })}>
                Von vorne
              </button>
            </div>
          )}
        </section>
      )}

      {phase === "lobby" && (
        <section className="flex flex-wrap items-center gap-4">
          <div className="rounded-xl bg-white p-3">
            <QRCode value={`${window.location.origin}/bluff/join?room=${code}`} size={140} />
          </div>
          <p className="text-slate-400">QR-Code scannen oder Code {code} eingeben. Er ist auch auf dem Display.</p>
        </section>
      )}

      {view.answers.length > 0 && (
        <section className="grid gap-2 sm:grid-cols-2">
          {view.answers.map((answer) => (
            <div key={answer.id} className="grid gap-1">
              <p className="text-xs text-slate-400">
                {answer.truth ? "✓ Richtige Antwort" : `Von ${answer.author}`}
              </p>
              <AnswerCard
                answer={answer}
                onClick={
                  revealing && !answer.revealed && !busy
                    ? () => act("reveal", { answerId: answer.id })
                    : undefined
                }
              />
            </div>
          ))}
        </section>
      )}

      </div>
      <section className="bq-panel grid content-start gap-1 p-3">
        <h2 className="font-black">
          Spieler ({active.length})
          {phase === "answer_input" && ` · ${view.answeredCount} haben geantwortet`}
          {phase === "voting" && ` · ${view.votedCount} haben abgestimmt`}
        </h2>
        {view.players.map((player) => (
          <div
            key={player.id}
            data-testid={`player-${player.name}`}
            className={`flex items-center justify-between gap-3 rounded-xl border border-slate-700 px-3 py-1 ${player.removed ? "opacity-40" : ""}`}
          >
            <span className="font-bold">{player.name}</span>
            <span className="flex items-center gap-3">
              {!player.removed && phase === "answer_input" && (player.answered ? "✅ geantwortet" : "… schreibt")}
              {!player.removed && phase === "voting" && (player.voted ? "✅ abgestimmt" : "… überlegt")}
              <span className="text-amber-300">{player.score} P</span>
              <button
                type="button"
                className={`${button} !px-3 !py-0 text-sm`}
                disabled={busy}
                onClick={() => {
                  if (player.removed) act("restore", { playerId: player.id });
                  else if (window.confirm(`${player.name} aus dem Spiel entfernen?`)) {
                    act("remove", { playerId: player.id });
                  }
                }}
              >
                {player.removed ? "Zurückholen" : "Entfernen"}
              </button>
            </span>
          </div>
        ))}
      </section>

      </div>

      <div className="bq-actionbar -mx-3 mt-auto flex flex-wrap items-center justify-center gap-3 px-3 py-2">
      <div className="flex flex-wrap items-center justify-center gap-2">
        {phase === "lobby" && (
          <button type="button" className={primary} disabled={busy || active.length < MIN_PLAYERS} onClick={() => act("start")}>
            Spiel starten
          </button>
        )}
        {phase === "answer_input" && (
          <button type="button" className={primary} disabled={busy || !view.canStartVoting} onClick={() => act("voting")}>
            Abstimmung starten
          </button>
        )}
        {phase === "voting" && (
          <button type="button" className={primary} disabled={busy || !view.canShowVotes} onClick={() => act("showVotes")}>
            Stimmen anzeigen
          </button>
        )}
        {phase === "round_complete" && !last && (
          <button type="button" className={primary} disabled={busy} onClick={() => act("next")}>
            Nächste Frage
          </button>
        )}
        {phase === "round_complete" && last && (
          <button type="button" className={primary} disabled={busy} onClick={() => act("finish")}>
            Rangliste anzeigen
          </button>
        )}
      </div>

      {question && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {seconds !== null && (
            <span className={`text-2xl font-black ${seconds === 0 ? "text-rose-400" : ""}`}>{seconds}</span>
          )}
          <select
            aria-label="Timer-Dauer"
            className={button}
            value={duration}
            onChange={(event) => setDuration(Number(event.target.value))}
          >
            {[30, 60, 90, 120].map((value) => (
              <option key={value} value={value}>
                {value} s
              </option>
            ))}
          </select>
          <button type="button" className={button} disabled={busy} onClick={() => act("timer", { command: view.timerEnd ? "pause" : "start", seconds: duration })}>
            {view.timerEnd ? "Timer pausieren" : "Timer starten"}
          </button>
          <button type="button" className={button} disabled={busy} onClick={() => act("timer", { command: "reset" })}>
            Timer zurücksetzen
          </button>
        </div>
      )}

      <button
        type="button"
        className={`${button} border-rose-700`}
        disabled={busy}
        onClick={() => window.confirm("Spiel wirklich beenden?") && act("finish")}
      >
        Spiel beenden
      </button>
      </div>
    </div>
  );
}
