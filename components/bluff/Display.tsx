"use client";

import { useCallback, useContext, useEffect, useRef, useState } from "react";
import QRCode from "react-qr-code";
import { AnswerCard, FinalRanking, Media } from "@/components/bluff/Parts";
import { useBluff, useTimer } from "@/components/bluff/useBluff";
import { TvVolumes } from "@/components/tv/volume";
import { useWakeLock } from "@/components/useWakeLock";
import { BLUFF_SOUNDS } from "@/lib/bluff/sounds";
import type { BluffView } from "@/lib/bluff/view";
import { api } from "@/lib/client/api";
import { preloadSound, Sound } from "@/lib/sound";

function play(event: keyof typeof BLUFF_SOUNDS, volume: number) {
  if (!BLUFF_SOUNDS[event]) return;
  const sound = new Sound(BLUFF_SOUNDS[event]);
  sound.volume = (0.8 * volume) / 100;
  sound.play().catch(() => {});
}

// Vergleicht zwei Staende: nur wirklich Neues macht Ton.
function playChanges(before: BluffView, now: BluffView, volume: number) {
  const phase = before.phase !== now.phase ? now.phase : "";

  if (now.phase === "lobby" && now.players.length > before.players.length) play("join", volume);
  if (phase === "answer_input") play(before.phase === "lobby" ? "start" : "question", volume);
  if (now.phase === "answer_input" && now.answeredCount > before.answeredCount) play("answered", volume);
  if (phase === "voting") play("voting", volume);
  if (now.phase === "voting" && now.votedCount > before.votedCount) play("voted", volume);
  if (phase === "votes_reveal") play("votes", volume);
  if (phase === "game_finished") play("end", volume);

  const known = new Set(before.answers.filter((a) => a.revealed).map((a) => a.id));
  for (const answer of now.answers) {
    if (!answer.revealed || known.has(answer.id)) continue;
    play(answer.truth ? "truth" : "bluff", volume);
    if (answer.voters?.length) play("points", volume);
  }
}

// embedded: laeuft in der TV-Seite, dort ist der Ton schon freigeschaltet.
export default function BluffDisplay({ code, embedded = false }: { code: string; embedded?: boolean }) {
  const load = useCallback(() => api<BluffView>(`/api/bluff/state?code=${code}`), [code]);
  const { view, error, offset } = useBluff(code, load);
  const seconds = useTimer(view, offset);
  const [soundReady, setSoundReady] = useState(embedded);
  const previous = useRef<BluffView | null>(null);
  const timeUp = useRef(0);
  useWakeLock(true);
  const volume = useContext(TvVolumes)?.effects ?? 100;

  useEffect(() => {
    Object.values(BLUFF_SOUNDS).filter(Boolean).forEach(preloadSound);
  }, []);

  useEffect(() => {
    if (!view) return;
    // Nach Neuladen oder Reconnect ist der erste Stand nur die Ausgangslage.
    if (previous.current) playChanges(previous.current, view, volume);
    previous.current = view;
    // Nur neue Staende zaehlen, nicht das Verstellen der Lautstaerke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  useEffect(() => {
    if (seconds !== 0 || !view?.timerEnd || timeUp.current === view.timerEnd) return;
    timeUp.current = view.timerEnd;
    play("time", volume);
  }, [seconds, view?.timerEnd, volume]);

  if (!view) {
    return (
      <main data-accent="bluff" className="bq flex min-h-dvh items-center justify-center bg-slate-950 text-2xl text-white">
        {error || "Spiel wird geladen …"}
      </main>
    );
  }

  const { phase, question } = view;
  const joinUrl = `${window.location.origin}/bluff/join?room=${code}`;
  const columns = view.answers.length > 8 ? 3 : 2;

  return (
    <main data-accent="bluff" className="bq flex h-dvh flex-col gap-[1.5vh] overflow-hidden bg-slate-950 p-[2vh] text-white">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="Baudiful Quizzez" className="h-[8vh]" />
          <span className="font-black uppercase tracking-widest text-cyan-300">Bluff Quiz</span>
        </div>
        <div className="flex items-center gap-6 text-right">
          {question && (
            <span className="font-bold text-slate-400">
              Frage {view.round + 1}/{view.total}
              {question.category && ` · ${question.category}`}
            </span>
          )}
          {seconds !== null && (
            <span data-testid="timer" className={`text-[5vh] font-black leading-none ${seconds <= 5 ? "text-rose-400" : ""}`}>
              {seconds}
            </span>
          )}
        </div>
      </header>

      <section className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[2vh]">
        {phase === "lobby" && (
          <div className="flex flex-col items-center gap-4 text-center">
            <h1 className="text-[5vh] font-black">Jetzt beitreten</h1>
            <div className="rounded-2xl bg-white p-4">
              <QRCode value={joinUrl} size={280} style={{ height: "36vh", width: "36vh" }} />
            </div>
            <div className="text-[8vh] font-black leading-none tracking-[0.2em] text-cyan-300">{code}</div>
            <p className="text-slate-400">{joinUrl.replace(/^https?:\/\//, "")}</p>
          </div>
        )}

        {question && (
          <>
            <h1
              className={`text-center font-black leading-tight ${
                phase === "answer_input" ? "text-[clamp(2rem,4.5vw,5.5rem)]" : "text-[clamp(1.4rem,2.6vw,3rem)]"
              }`}
            >
              {question.text}
            </h1>
            {question.mediaUrl && (
              <div className={`w-full min-h-0 ${phase === "answer_input" ? "h-[38vh]" : "h-[14vh]"}`}>
                <Media url={question.mediaUrl} playing={view.mediaPlaying} restart={view.mediaRestart} />
              </div>
            )}
          </>
        )}

        {view.answers.length > 0 && (
          <div
            className="grid w-full max-w-[92vw] flex-1 gap-[1.2vh]"
            style={{
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              gridAutoRows: "minmax(0, 1fr)",
              minHeight: 0,
              maxHeight: `${Math.ceil(view.answers.length / columns) * 17}vh`,
            }}
          >
            {view.answers.map((answer) => (
              <AnswerCard key={answer.id} answer={answer} />
            ))}
          </div>
        )}

        {question?.explanation && (
          <p className="bluff-pop text-center text-[clamp(1rem,1.5vw,1.8rem)] text-green-200">
            {question.explanation}
            {question.source && <span className="text-slate-500"> ({question.source})</span>}
          </p>
        )}

        {phase === "game_finished" && <FinalRanking view={view} />}
      </section>

      {phase !== "game_finished" && (
        <footer className="flex flex-wrap justify-center gap-3">
          {view.players.map((player) => (
            <div key={player.id} className="min-w-32 rounded-2xl border-2 border-slate-700 bg-slate-900/70 px-4 py-2 text-center">
              <div className="text-xl font-black">{player.name}</div>
              {phase !== "lobby" && (
                // Der Schluessel loest bei neuen Punkten die Animation aus.
                <div key={player.score} className="bluff-pop font-bold text-amber-300">
                  {player.score} P
                </div>
              )}
            </div>
          ))}
        </footer>
      )}

      {!soundReady && (
        <button
          type="button"
          onClick={() => {
            setSoundReady(true);
            document.documentElement.requestFullscreen?.().catch(() => {});
          }}
          className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center gap-4 bg-black/90"
        >
          <img src="/logo.png" alt="" className="w-64" />
          <span className="animate-pulse text-xl font-bold uppercase tracking-[0.3em]">
            Klicken für Ton und Vollbild
          </span>
        </button>
      )}
    </main>
  );
}
