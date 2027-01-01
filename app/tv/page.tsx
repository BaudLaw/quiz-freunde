"use client";

import { useEffect, useRef, useState } from "react";
import AdminAuthGate from "@/components/AdminAuthGate";
import BluffDisplay from "@/components/bluff/Display";
import HigherLowerDisplay from "@/components/higherLower/Display";
import JeopardyDisplay from "@/components/jeopardy/Display";
import Backdrop from "@/components/tv/Backdrop";
import ModeGrid from "@/components/tv/ModeGrid";
import { TvVolumes } from "@/components/tv/volume";
import { useWakeLock } from "@/components/useWakeLock";
import { api } from "@/lib/client/api";
import type { TvResponse } from "@/lib/tv/client";
import { MODES, TILES } from "@/lib/tv/modes";
import { effectiveVolumes, type TvState } from "@/lib/tv/state";
import { Sound } from "@/lib/sound";
import { rectInFrame } from "@/lib/tv/frame";
import { themeVars } from "@/lib/tv/themes";

// Das Fenster fuer den Fernseher: einmal oeffnen, danach folgt es dem Host.
export default function TvPage() {
  return (
    <main className="min-h-dvh bg-[#020617] text-white">
      <AdminAuthGate>
        <Tv />
      </AdminAuthGate>
    </main>
  );
}

function Tv() {
  const [state, setState] = useState<TvState | null>(null);
  const [started, setStarted] = useState(false);
  const testRef = useRef<number | null>(null);
  useWakeLock(true);

  useEffect(() => {
    let active = true;
    let timer = 0;
    async function load() {
      const { data } = await api<TvResponse>("/api/admin/tv?tv=1");
      if (!active) return;
      if (data) setState(data.state);
      timer = window.setTimeout(load, 1000);
    }
    load();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!state) return;
    const before = testRef.current;
    testRef.current = state.test;
    if (before === null || state.test === before) return;
    const sound = new Sound("/sounds/correct.mp3");
    sound.volume = effectiveVolumes(state).effects / 100;
    sound.play().catch(() => {});
  }, [state]);

  function start() {
    setStarted(true);
    document.documentElement.requestFullscreen?.().catch(() => {});
    // Im Klick abspielen, damit der Browser Ton erlaubt.
    const sound = new Sound("/sounds/board_select.mp3");
    sound.volume = 0.4;
    sound.play().catch(() => {});
  }

  if (!started) {
    return (
      <button
        type="button"
        onClick={start}
        autoFocus
        className="flex h-dvh w-full cursor-pointer flex-col items-center justify-center gap-10 bg-black outline-none"
      >
        <img src="/logo.png" alt="Baudiful Quizzez" className="w-[min(60vw,28rem)]" />
        <span className="animate-pulse text-xl font-bold uppercase tracking-[0.3em] text-white/70">
          Einmal klicken für Ton und Vollbild
        </span>
      </button>
    );
  }

  if (!state) {
    return <div className="flex h-dvh items-center justify-center">Lädt …</div>;
  }

  const mode = MODES.find((entry) => entry.id === state.mode);
  const volumes = effectiveVolumes(state);

  return (
    <TvVolumes.Provider value={volumes}>
      <div
        data-tv-frame
        className={`h-dvh w-full overflow-hidden ${state.animations ? "" : "tv-still"} ${state.theme === "cyan" ? "" : "tv-themed"}`}
        style={{
          ...themeVars(state.theme),
          transform: state.scale === 100 ? undefined : `scale(${state.scale / 100})`,
          filter: state.brightness === 100 ? undefined : `brightness(${state.brightness / 100})`,
        }}
      >
      {mode && state.code ? (
        <div key={`${mode.id}-${state.code}`} className="tv-fade">
          {mode.id === "jeopardy" && <JeopardyDisplay roomCode={state.code} />}
          {mode.id === "higher-lower" && <HigherLowerDisplay code={state.code} embedded />}
          {mode.id === "bluff" && <BluffDisplay code={state.code} embedded />}
        </div>
      ) : (
        <div className="relative flex h-dvh items-center justify-center overflow-hidden">
          <Backdrop />
          <img src="/logo.png" alt="Baudiful Quizzez" className="absolute left-[2vw] top-[1.5vh] h-[11vh]" />
          <div className="relative flex h-full w-full flex-col">
            <div className="h-[14vh] shrink-0" />
            <div className="flex min-h-0 flex-1 items-center justify-center">
              <ModeGrid />
            </div>
            {/* Platz wie der Beitritts-Link beim Host, damit alles gleich sitzt. */}
            <div aria-hidden className="pb-3 text-sm font-bold">&nbsp;</div>
          </div>
          {mode && <Zoomed key={mode.id} id={mode.id} name={mode.name} />}
        </div>
      )}

      {state.rules && mode && (
        <div data-testid="tv-rules" className="tv-fade fixed inset-0 z-[1500] flex flex-col items-center justify-center gap-[4vh] bg-[#020617] p-[6vh] text-center">
          <h2 className="text-[clamp(2rem,5vw,5rem)] font-black text-cyan-300">{mode.name} – so geht’s</h2>
          <ol className="max-w-5xl space-y-[2.5vh] text-left text-[clamp(1.1rem,2.4vw,2.4rem)]">
            {mode.rules.filter((rule) => state.jackpot || !rule.includes("Jackpot")).map((rule, index) => (
              <li key={rule} className="flex gap-4">
                <span className="font-black text-cyan-300">{index + 1}.</span>
                {rule}
              </li>
            ))}
          </ol>
        </div>
      )}

      {state.blank && (
        <div data-testid="tv-blank" className="tv-fade fixed inset-0 z-[2000] flex flex-col items-center justify-center gap-8 bg-black">
          <img src="/logo.png" alt="" className="w-[min(50vw,24rem)]" />
          <p className="text-2xl font-bold uppercase tracking-[0.4em] text-white/60">Pause</p>
        </div>
      )}
      </div>
    </TvVolumes.Provider>
  );
}

// Die gewaehlte Kachel waechst ueber den ganzen Bildschirm.
function Zoomed({ id, name }: { id: string; name: string }) {
  const [from, setFrom] = useState<React.CSSProperties | null>(null);

  useEffect(() => {
    const tile = document.querySelector(`[data-tile="${id}"]`);
    const rect = tile && rectInFrame(tile);
    const frame = requestAnimationFrame(() =>
      setFrom(
        rect
          ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
          : { inset: 0 }
      )
    );
    return () => cancelAnimationFrame(frame);
  }, [id]);

  if (!from) return null;

  return (
    <div
      data-testid="tv-zoom"
      className="tv-zoom fixed z-40 overflow-hidden bg-[#02050f]"
      style={from}
    >
      {/* Das Bild fuellt den ganzen Fernseher. */}
      <img
        src={`/tiles/${id}.webp`}
        alt={name}
        className="h-full w-full object-cover"
        style={{ objectPosition: `50% ${TILES.find((tile) => tile.id === id)?.zoom ?? 50}%` }}
      />
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-[30%] bg-gradient-to-t from-[#02050f] to-transparent" />
      <span className="absolute inset-x-0 bottom-[5vh] text-center text-[9vh] font-black italic leading-none text-white [text-shadow:0_0.05em_0.3em_#000,0_0_0.6em_#000]">
        {name}
      </span>
    </div>
  );
}
