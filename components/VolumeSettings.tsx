"use client";

import { useEffect, useRef, useState } from "react";
import { setHostedVolumes } from "@/lib/hostAdmin";
import { DEFAULT_VOLUMES, normalizeVolumes, type Volumes } from "@/lib/volumes";

const STORAGE_KEY = "baudiful_volumes";

const sliders: Array<[keyof Volumes, string]> = [
  ["media", "MP3 und Videos"],
  ["effects", "Quiz-Sounds (Buzzer, Richtig, Falsch)"],
  ["tick", "Timer-Ticken"],
  ["music", "Musik (Lobby, Board, Fragen)"],
];

function readStored(): Volumes | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value ? normalizeVolumes(JSON.parse(value)) : null;
  } catch {
    return null;
  }
}

export default function VolumeSettings({
  roomCode,
  room,
}: {
  roomCode: string;
  room: { code?: string; media_command?: { volumes?: unknown } | null } | null;
}) {
  const [open, setOpen] = useState(false);
  const [volumes, setVolumes] = useState<Volumes>(DEFAULT_VOLUMES);
  const loadedRoom = useRef("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function send(code: string, next: Volumes) {
    const { error } = await setHostedVolumes(code, next);

    if (error) alert("Lautstärke konnte nicht gesetzt werden: " + error.message);
  }

  useEffect(() => {
    if (!room?.code || loadedRoom.current === room.code) return;
    loadedRoom.current = room.code;

    // Ein neuer Raum uebernimmt die zuletzt gewaehlten Werte.
    const saved = room.media_command?.volumes;
    const stored = readStored();
    if (saved) {
      setVolumes(normalizeVolumes(saved));
    } else if (stored) {
      setVolumes(stored);
      send(room.code, stored);
    }
  }, [room]);

  function change(key: keyof Volumes, value: number) {
    const next = { ...volumes, [key]: value };
    setVolumes(next);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ohne Speicher gelten die Werte nur fuer diesen Raum.
    }

    // Beim Ziehen nicht jeden Zwischenwert senden.
    if (timer.current) clearTimeout(timer.current);
    if (roomCode) timer.current = setTimeout(() => send(roomCode, next), 300);
  }

  return (
    <div className="flex">
      <button
        type="button"
        aria-label="Lautstärke einstellen"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="min-h-[38px] rounded-full border border-slate-400/35 bg-slate-900/70 px-3 text-lg leading-none"
      >
        ⚙️
      </button>

      {open && (
        <div className="fixed right-4 top-24 z-50 max-h-[calc(100vh-7rem)] w-[min(28rem,calc(100vw-2rem))] space-y-3 overflow-y-auto rounded-2xl border border-slate-600 bg-slate-800 p-4 text-left shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xl font-bold">Lautstärke auf der Anzeige</p>
            <button
              type="button"
              aria-label="Schliessen"
              onClick={() => setOpen(false)}
              className="rounded-lg bg-slate-900 px-3 py-1 font-bold"
            >
              ✕
            </button>
          </div>

          {sliders.map(([key, label]) => (
            <label key={key} className="block">
              <span className="flex justify-between gap-3">
                <span>{label}</span>
                <span className="shrink-0 whitespace-nowrap font-bold">{volumes[key]} %</span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={volumes[key]}
                onChange={(e) => change(key, Number(e.target.value))}
                className="w-full"
              />
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
