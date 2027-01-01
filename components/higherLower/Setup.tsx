"use client";

import { useEffect, useState } from "react";
import AdminButton from "@/components/AdminButton";
import AdminCard from "@/components/AdminCard";
import { inputStyle } from "@/components/higherLower/SetEditor";
import { api } from "@/lib/client/api";
import { shuffle } from "@/lib/higherLower/engine";
import { DIFFICULTIES } from "@/lib/higherLower/sets";
import type { HlSet } from "@/lib/higherLower/types";

type Running = { code: string; players: string[] };

const NAMES_KEY = "hl_player_names";

export default function Setup({ onStart }: { onStart: (code: string) => void }) {
  const [names, setNames] = useState<string[]>(["", ""]);
  const [sets, setSets] = useState<HlSet[] | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [count, setCount] = useState(3);
  const [lives, setLives] = useState(2);
  const [timer, setTimer] = useState(0);
  const [running, setRunning] = useState<Running[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const saved = JSON.parse(localStorage.getItem(NAMES_KEY) || "null");
        if (Array.isArray(saved) && saved.length > 1) setNames(saved.map(String));
      } catch {
        // Ohne gespeicherte Namen geht es mit leeren Feldern los.
      }
      const list = await api<HlSet[]>("/api/admin/higher-lower/sets");
      if (list.data) setSets(list.data);
      else setMessage(list.error);
      const games = await api<Running[]>("/api/admin/higher-lower/games");
      if (games.data) setRunning(games.data);
    }
    load();
  }, []);

  const move = (index: number, step: number) => {
    const next = [...names];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    setNames(next);
  };

  const players = names.map((name) => name.trim()).filter(Boolean);

  async function start() {
    setBusy(true);
    setMessage("");
    try {
      localStorage.setItem(NAMES_KEY, JSON.stringify(players));
    } catch {
      // Nur eine Bequemlichkeit.
    }
    const { data, error } = await api<{ code: string }>("/api/admin/higher-lower/games", {
      names: players,
      setIds: chosen,
      lives,
      timerSeconds: timer,
    });
    setBusy(false);
    if (data) onStart(data.code);
    else setMessage(error);
  }

  return (
    <>
      {running.length > 0 && (
        <AdminCard title="Laufende Spiele">
          {running.map((game) => (
            <AdminButton key={game.code} onClick={() => onStart(game.code)}>
              Fortsetzen: {game.players.join(", ")} ({game.code})
            </AdminButton>
          ))}
        </AdminCard>
      )}

      <div className="grid items-start gap-3 lg:grid-cols-2">
      <AdminCard title="Spieler" description="Die Reihenfolge hier ist die Zugreihenfolge.">
        {names.map((name, index) => (
          <div key={index} style={{ display: "flex", gap: 8 }}>
            <input
              aria-label={`Spieler ${index + 1}`}
              placeholder={`Spieler ${index + 1}`}
              style={{ ...inputStyle, flex: 1 }}
              maxLength={24}
              value={name}
              onChange={(event) =>
                setNames(names.map((n, i) => (i === index ? event.target.value : n)))
              }
            />
            <AdminButton variant="ghost" disabled={index === 0} onClick={() => move(index, -1)}>
              ↑
            </AdminButton>
            <AdminButton variant="ghost" disabled={index === names.length - 1} onClick={() => move(index, 1)}>
              ↓
            </AdminButton>
            <AdminButton
              variant="ghost"
              disabled={names.length <= 2}
              onClick={() => setNames(names.filter((_, i) => i !== index))}
            >
              ✕
            </AdminButton>
          </div>
        ))}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <AdminButton disabled={names.length >= 12} onClick={() => setNames([...names, ""])}>
            Spieler hinzufügen
          </AdminButton>
          <AdminButton onClick={() => setNames(shuffle(names))}>Zufällig mischen</AdminButton>
        </div>
      </AdminCard>

      <div className="grid gap-3">
      <AdminCard title="Kategorien" description="In der angeklickten Reihenfolge wird gespielt.">
        {sets && sets.length === 0 && <p>Noch keine Sets vorhanden.</p>}
        <AdminButton href="/higher-lower/sets">Sets verwalten</AdminButton>
        {sets && sets.length > 0 && (
          <>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <input
                type="number"
                aria-label="Anzahl Kategorien"
                min={1}
                max={Math.min(20, sets.length)}
                value={count}
                onChange={(event) => setCount(Number(event.target.value))}
                style={{ ...inputStyle, width: 80 }}
              />
              <AdminButton
                onClick={() =>
                  setChosen(shuffle(sets.map((set) => set.id)).slice(0, Math.min(20, Math.max(1, count))))
                }
              >
                Zufällig wählen
              </AdminButton>
            </div>
            <div className="grid max-h-[34vh] gap-2 overflow-y-auto pr-1">
            {sets.map((set) => {
              const position = chosen.indexOf(set.id);
              return (
                <label key={set.id} style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <input
                    type="checkbox"
                    checked={position >= 0}
                    onChange={() =>
                      setChosen(
                        position >= 0 ? chosen.filter((id) => id !== set.id) : [...chosen, set.id]
                      )
                    }
                  />
                  <span style={{ width: 24, fontWeight: 800, color: "var(--color-cyan-300)" }}>
                    {position >= 0 ? `${position + 1}.` : ""}
                  </span>
                  <span>
                    {set.title}
                    <span style={{ color: "#94a3b8", fontSize: 13 }}>
                      {" "}
                      {[set.category, DIFFICULTIES[set.difficulty - 1]].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </label>
              );
            })}
            </div>
          </>
        )}
      </AdminCard>

      <AdminCard title="Regeln">
        <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
          <label>
            Leben{" "}
            <select value={lives} onChange={(e) => setLives(Number(e.target.value))} style={{ ...inputStyle, width: "auto" }}>
              {[1, 2, 3, 4, 5].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Timer pro Zug{" "}
            <select value={timer} onChange={(e) => setTimer(Number(e.target.value))} style={{ ...inputStyle, width: "auto" }}>
              <option value={0}>aus</option>
              {[15, 30, 45, 60, 90].map((value) => (
                <option key={value} value={value}>
                  {value} Sekunden
                </option>
              ))}
            </select>
          </label>
        </div>
      </AdminCard>
      </div>
      </div>

      <div className="bq-actionbar flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3">
        <div>
          <p className="font-bold">
            {players.length} Spieler · {chosen.length} {chosen.length === 1 ? "Kategorie" : "Kategorien"} · {lives} Leben ·
            Timer {timer ? `${timer} s` : "aus"}
          </p>
          {message && <p className="text-sm text-rose-300">{message}</p>}
        </div>
        <AdminButton variant="primary" onClick={start} disabled={busy || players.length < 2 || chosen.length === 0}>
          Spiel starten
        </AdminButton>
      </div>
    </>
  );
}
