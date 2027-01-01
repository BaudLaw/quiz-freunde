"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client/api";
import { sendTv, type TvResponse } from "@/lib/tv/client";
import { MODES } from "@/lib/tv/modes";
import { DEFAULT_TV, type TvState } from "@/lib/tv/state";
import { DEFAULT_VOLUMES, type Volumes } from "@/lib/volumes";

const sliders: [keyof Volumes, string][] = [
  ["music", "Musik"],
  ["effects", "Quiz-Sounds (Buzzer, Richtig, Falsch)"],
  ["tick", "Timer-Ticken"],
  ["media", "MP3 und Videos"],
];

const button =
  "rounded-xl border border-slate-600 bg-slate-900 px-3 py-2 text-sm font-bold enabled:cursor-pointer enabled:hover:border-cyan-300 disabled:opacity-40";

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="block">
      <span className="flex justify-between gap-3">
        <span>{label}</span>
        <span className="shrink-0 font-bold">{value} %</span>
      </span>
      <input
        type="range"
        aria-label={label}
        min={0}
        max={100}
        step={5}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full"
      />
    </label>
  );
}

// Das Zahnrad: Ton und Fernseher fuer alle Spielmodi.
export default function Settings() {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<TvState>(DEFAULT_TV);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Waehrend des Ziehens nicht mit dem Server-Stand ueberschreiben.
  const dirty = useRef<Partial<TvState> | null>(null);

  function show(result: { data: TvResponse | null; error: string }) {
    setError(result.error);
    if (!result.data) return;
    const { state: next, tvSeen, now } = result.data;
    if (!dirty.current) setState(next);
    setConnected(Boolean(tvSeen) && now - Date.parse(tvSeen!) < 15000);
  }

  useEffect(() => {
    if (!open) return;
    const load = async () => show(await api<TvResponse>("/api/admin/tv"));
    load();
    const interval = window.setInterval(load, 3000);
    return () => window.clearInterval(interval);
  }, [open]);

  async function send(patch: object) {
    setState((current) => ({ ...current, ...patch }));
    show(await sendTv(patch));
  }

  // Regler: erst senden, wenn kurz nichts mehr passiert.
  function slide(patch: Partial<TvState>) {
    setState((current) => ({ ...current, ...patch }));
    dirty.current = { ...dirty.current, ...patch };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const pending = dirty.current;
      dirty.current = null;
      show(await sendTv(pending!));
    }, 300);
  }

  const mode = MODES.find((entry) => entry.id === state.mode);

  return (
    <div className="flex">
      <button
        type="button"
        aria-label="Einstellungen"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="min-h-[38px] cursor-pointer rounded-full border border-slate-400/35 bg-slate-900/70 px-3 text-lg leading-none"
      >
        ⚙️
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Einstellungen"
          className="fixed right-3 top-16 z-[60] max-h-[calc(100dvh-5rem)] w-[min(26rem,calc(100vw-1.5rem))] space-y-4 overflow-y-auto rounded-2xl border border-slate-600 bg-slate-800 p-4 text-left text-white shadow-2xl"
        >
          <div className="flex items-center justify-between">
            <p className="text-xl font-black">Einstellungen</p>
            <button type="button" aria-label="Schliessen" onClick={() => setOpen(false)} className={button}>
              ✕
            </button>
          </div>
          {error && <p className="text-sm text-rose-300">{error}</p>}

          <section className="space-y-2">
            <h3 className="text-xs font-black uppercase tracking-widest text-cyan-300">Ton am Fernseher</h3>
            <Slider label="Gesamtlautstärke" value={state.master} onChange={(master) => slide({ master })} />
            {sliders.map(([key, label]) => (
              <Slider
                key={key}
                label={label}
                value={state.volumes[key]}
                onChange={(value) => slide({ volumes: { ...state.volumes, [key]: value } })}
              />
            ))}
            <div className="flex flex-wrap gap-2">
              <button type="button" className={button} aria-pressed={state.muted} onClick={() => send({ muted: !state.muted })}>
                {state.muted ? "🔇 Stumm – wieder einschalten" : "🔊 Alles stumm"}
              </button>
              <button type="button" className={button} disabled={!connected} onClick={() => sendTv({ test: true }).then(show)}>
                Testton
              </button>
              <button type="button" className={button} onClick={() => send({ volumes: DEFAULT_VOLUMES, master: 100, muted: false })}>
                Standard
              </button>
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="text-xs font-black uppercase tracking-widest text-cyan-300">Fernseher</h3>
            <p className="text-sm">
              <span className={connected ? "text-green-400" : "text-slate-400"}>●</span>{" "}
              {connected ? "Verbunden" : "Nicht verbunden (über «Display öffnen» starten)"}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={button} aria-pressed={state.blank} onClick={() => send({ blank: !state.blank })}>
                {state.blank ? "Pause beenden" : "Pause-Bildschirm"}
              </button>
              <button type="button" className={button} aria-pressed={state.rules} disabled={!mode} onClick={() => send({ rules: !state.rules })}>
                {state.rules ? "Regeln ausblenden" : "Spielregeln zeigen"}
              </button>
              <button type="button" className={button} onClick={() => send({ mode: "", code: "" })}>
                Zur Modusauswahl
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
