"use client";

import { useContext, useEffect, useRef, useState } from "react";
import Board, { Players } from "@/components/higherLower/Board";
import Results, { CategoryPoints } from "@/components/higherLower/Results";
import { useCountdown, useGame } from "@/components/higherLower/useGame";
import { TvVolumes } from "@/components/tv/volume";
import { useWakeLock } from "@/components/useWakeLock";
import { preloadSound, Sound } from "@/lib/sound";

const SOUNDS = {
  correct: "/sounds/correct.mp3",
  wrong: "/sounds/wrong.mp3",
  category: "/sounds/applause.mp3",
  winner: "/sounds/winner_fanfare.mp3",
  time: "/sounds/timer_end.mp3",
};

function play(src: string, volume: number) {
  const sound = new Sound(src);
  sound.volume = (0.9 * volume) / 100;
  sound.play().catch(() => {});
}

// embedded: laeuft in der TV-Seite, dort ist der Ton schon freigeschaltet.
export default function HigherLowerDisplay({ code, embedded = false }: { code: string; embedded?: boolean }) {
  const { view, error, offset } = useGame(`/api/higher-lower/state?code=${code}`, code);
  const seconds = useCountdown(view, offset);
  const [soundReady, setSoundReady] = useState(embedded);
  const [showResults, setShowResults] = useState(false);
  const [flash, setFlash] = useState<{ seq: number; type: string; itemId?: string } | null>(null);
  // Was schon gezeigt wurde: Nach Neuladen oder Reconnect bleibt es still.
  const seen = useRef<{ seq: number; phase: string } | null>(null);
  const timeUp = useRef(0);
  useWakeLock(true);
  const volume = useContext(TvVolumes)?.effects ?? 100;

  useEffect(() => {
    Object.values(SOUNDS).forEach(preloadSound);
  }, []);

  const seq = view?.event.seq;
  const phase = view?.phase;

  useEffect(() => {
    if (!view || seq === undefined || !phase) return;
    const before = seen.current;
    seen.current = { seq, phase };
    const { type, itemId } = view.event;

    if (before && seq !== before.seq && (type === "correct" || type === "wrong")) {
      play(SOUNDS[type], volume);
      Promise.resolve().then(() => setFlash({ seq, type, itemId }));
    }

    if (before?.phase === phase) return;

    // Erst die letzte Karte zeigen, dann die Auswertung.
    const delay = before && phase === "finished" ? 1800 : 0;
    const timeout = window.setTimeout(() => {
      setShowResults(phase === "finished");
      if (!before) return;
      if (phase === "revealed") play(SOUNDS.category, volume);
      if (phase === "finished") play(SOUNDS.winner, volume);
    }, delay);

    return () => window.clearTimeout(timeout);
    // Nur neue Ereignisse zaehlen, nicht jede Aktualisierung.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seq, phase]);

  useEffect(() => {
    if (seconds !== 0 || !view?.timerEnd || timeUp.current === view.timerEnd) return;
    timeUp.current = view.timerEnd;
    play(SOUNDS.time, volume);
  }, [seconds, view?.timerEnd, volume]);

  function enableSound() {
    setSoundReady(true);
    document.documentElement.requestFullscreen?.().catch(() => {});
  }

  if (!view) {
    return (
      <main data-accent="higher-lower" className="bq flex min-h-dvh items-center justify-center bg-slate-950 text-2xl text-white">
        {error || "Spiel wird geladen …"}
      </main>
    );
  }

  return (
    <main data-accent="higher-lower" className="bq flex h-dvh flex-col gap-[1.2vh] overflow-hidden bg-slate-950 p-[1.5vh] text-white">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="Baudiful Quizzez" className="h-[8vh]" />
          <div className="font-black uppercase tracking-widest text-cyan-300">Higher or Lower</div>
        </div>
        <div className="min-w-0 text-center">
          <h1 className="text-[clamp(1.4rem,3vw,3.5rem)] font-black leading-tight">{view.set.title}</h1>
          <p className="text-[clamp(0.8rem,1.2vw,1.4rem)] text-slate-400">
            {[view.set.description, view.set.unit && `in ${view.set.unit}`].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="text-right">
          {seconds !== null && (
            <div
              data-testid="timer"
              className={`text-[clamp(1.6rem,3.5vw,4rem)] font-black leading-none ${seconds <= 5 ? "text-rose-400" : ""}`}
            >
              {seconds}
            </div>
          )}
          <div className="text-sm font-bold text-slate-400">
            Kategorie {view.setIndex + 1}/{view.setCount}
            {view.phase !== "revealed" && ` · ${view.placed.length}/11`}
            {view.phase === "noLives" && <span className="block text-rose-400">Alle raus</span>}
            {view.suddenDeath && <span className="block text-rose-400">Stechen mit 1 Herz</span>}
          </div>
        </div>
      </header>

      <div className="min-h-0 flex-1">
        <Board
          view={view}
          wrongId={flash?.type === "wrong" ? flash.itemId : ""}
          summary={<CategoryPoints view={view} />}
        />
      </div>
      <Players view={view} />

      {flash && (
        <div
          key={flash.seq}
          className="hl-vignette"
          data-testid={`flash-${flash.type}`}
          style={{ "--hl-color": flash.type === "correct" ? "#22c55e" : "#ef4444" } as React.CSSProperties}
        />
      )}
      {showResults && view.phase === "finished" && <Results view={view} />}
      {!soundReady && (
        <button
          type="button"
          onClick={enableSound}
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
