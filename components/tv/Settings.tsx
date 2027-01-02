"use client";

import { useEffect, useRef, useState } from "react";
import AdminLogoutButton from "@/components/AdminLogoutButton";
import { api } from "@/lib/client/api";
import { sendTv, type TvResponse } from "@/lib/tv/client";
import { ALL_MODES } from "@/lib/tv/modes";
import { DEFAULT_TV, type TvState } from "@/lib/tv/state";
import { THEMES, type Theme } from "@/lib/tv/themes";
import { DEFAULT_VOLUMES, type Volumes } from "@/lib/volumes";

const sliders: [keyof Volumes, string][] = [
  ["music", "Musik"],
  ["effects", "Quiz-Sounds (Buzzer, Richtig, Falsch)"],
  ["tick", "Timer-Ticken"],
  ["media", "MP3 und Videos"],
];

const button =
  "rounded-xl border border-slate-600 bg-slate-900 px-3 py-2 text-sm font-bold enabled:cursor-pointer enabled:hover:border-cyan-300 disabled:opacity-40";

function Slider({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 5,
  unit = " %",
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}) {
  return (
    <label className="block">
      <span className="flex justify-between gap-3">
        <span>{label}</span>
        <span className="shrink-0 font-bold">
          {value}
          {unit}
        </span>
      </span>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full"
      />
    </label>
  );
}

function Toggle({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className="flex w-full cursor-pointer items-center justify-between gap-3 text-left"
    >
      <span>
        {label}
        {hint && <span className="block text-xs text-slate-400">{hint}</span>}
      </span>
      <span className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 ${on ? "justify-end bg-cyan-500" : "justify-start bg-slate-600"}`}>
        <span className="h-5 w-5 rounded-full bg-white" />
      </span>
    </button>
  );
}

const TABS = ["Audio", "Anzeige", "Spiel", "Fernseher"] as const;

// Das Zahnrad: Einstellungen fuer alle Spielmodi.
// square: grosser Knopf der Startseite; dort ist auch der Logout im Zahnrad.
export default function Settings({ square = false }: { square?: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<TvState>(DEFAULT_TV);
  const [connected, setConnected] = useState(false);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Audio");
  const [copied, setCopied] = useState(false);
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

  const mode = ALL_MODES.find((entry) => entry.id === state.mode);

  return (
    <div className="flex">
      <button
        type="button"
        aria-label="Einstellungen"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={
          square
            ? "flex h-[clamp(2.6rem,7vh,4.5rem)] w-[clamp(2.6rem,7vh,4.5rem)] cursor-pointer items-center justify-center rounded-[7px] border border-[#45474a] bg-[#25272a] text-[clamp(1.4rem,4vh,2.6rem)] leading-none text-[#eae7e0] hover:bg-[#33363a]"
            : "min-h-[38px] cursor-pointer rounded-full border border-slate-400/35 bg-slate-900/70 px-3 text-lg leading-none"
        }
      >
        {square ? "⚙\uFE0E" : "⚙️"}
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

          <div role="tablist" className="grid grid-cols-4 gap-1 rounded-xl bg-slate-900 p-1">
            {TABS.map((name) => (
              <button
                key={name}
                type="button"
                role="tab"
                aria-selected={tab === name}
                onClick={() => setTab(name)}
                className={`cursor-pointer rounded-lg px-1 py-2 text-sm font-bold ${tab === name ? "bg-cyan-500 text-black" : "text-slate-300"}`}
              >
                {name}
              </button>
            ))}
          </div>

          {tab === "Audio" && (
            <section className="space-y-3">
              <Toggle label="Ton" hint="Alles am Fernseher" on={!state.muted} onChange={(on) => send({ muted: !on })} />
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
                <button type="button" className={button} disabled={!connected} onClick={() => sendTv({ test: true }).then(show)}>
                  Testton
                </button>
                <button type="button" className={button} onClick={() => send({ volumes: DEFAULT_VOLUMES, master: 100, muted: false })}>
                  Standard
                </button>
              </div>
            </section>
          )}

          {tab === "Anzeige" && (
            <section className="space-y-3">
              <div>
                <p className="mb-1">Farbe</p>
                <div className="grid grid-cols-4 gap-2">
                  {(Object.keys(THEMES) as Theme[]).map((theme) => (
                    <button
                      key={theme}
                      type="button"
                      aria-pressed={state.theme === theme}
                      onClick={() => send({ theme })}
                      className={`${button} ${state.theme === theme ? "!border-white" : ""}`}
                    >
                      <span
                        className="mx-auto mb-1 block h-4 w-4 rounded-full"
                        style={{ background: THEMES[theme].shades?.[1] ?? "#22d3ee" }}
                      />
                      {THEMES[theme].label}
                    </button>
                  ))}
                </div>
              </div>
              <Slider label="Helligkeit" min={60} max={140} value={state.brightness} onChange={(brightness) => slide({ brightness })} />
              <Slider label="Bildgrösse" min={85} max={100} step={1} value={state.scale} onChange={(scale) => slide({ scale })} />
              <p className="text-xs text-slate-400">Kleiner stellen, falls der Fernseher die Ränder abschneidet.</p>
              <Toggle label="Animationen" on={state.animations} onChange={(animations) => send({ animations })} />
              <button type="button" className={button} onClick={() => send({ theme: "cyan", brightness: 100, scale: 100, animations: true })}>
                Standard
              </button>
            </section>
          )}

          {tab === "Spiel" && (
            <section className="space-y-3">
              <p className="text-xs font-black uppercase tracking-widest text-cyan-300">Jeopardy</p>
              <Slider label="Timer-Dauer" min={5} max={120} unit=" s" value={state.timer} onChange={(timer) => slide({ timer })} />
              <Toggle label="Jackpotfelder" hint="Gilt ab dem nächsten Spiel" on={state.jackpot} onChange={(jackpot) => send({ jackpot })} />
              <p className="text-xs text-slate-400">
                Timer und Punkte von Higher or Lower und Bluff Quiz stellst du beim Hosten ein.
              </p>
            </section>
          )}

          {tab === "Fernseher" && (
            <section className="space-y-3">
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
                <button
                  type="button"
                  className={button}
                  onClick={() =>
                    navigator.clipboard?.writeText(`${window.location.origin}/tv`).then(() => setCopied(true))
                  }
                >
                  {copied ? "Adresse kopiert ✓" : "TV-Adresse kopieren"}
                </button>
              </div>
            </section>
          )}
          {square && (
            <div className="flex justify-end border-t border-slate-600 pt-3">
              <AdminLogoutButton />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
