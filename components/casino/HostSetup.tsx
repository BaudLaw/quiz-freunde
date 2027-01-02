"use client";

import { useEffect, useState } from "react";
import AdminButton from "@/components/AdminButton";
import AdminCard from "@/components/AdminCard";
import { api } from "@/lib/client/api";
import { DEFAULT_SETTINGS } from "@/lib/casino/engine";

type Pool = { id: string; name: string; count: number };

const FIELDS = [
  ["count", "Anzahl Fragen", 1, 50],
  ["startChips", "Startguthaben", 100, 1000000],
  ["smallBlind", "Small Blind (Big Blind ist doppelt)", 1, 100000],
  ["blindEvery", "Blinds verdoppeln alle … Fragen (0 = nie)", 0, 50],
  ["timerSeconds", "Timer in Sekunden (0 = keiner)", 0, 300],
] as const;

export default function HostSetup({ onStart }: { onStart: (code: string) => void }) {
  const [pools, setPools] = useState<Pool[] | null>(null);
  const [running, setRunning] = useState<{ code: string }[]>([]);
  const [pool, setPool] = useState("");
  const [values, setValues] = useState({ count: 10, ...DEFAULT_SETTINGS });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    async function load() {
      const list = await api<Pool[]>("/api/admin/casino/pools");
      if (list.data) {
        setPools(list.data);
        setPool(list.data.find((p) => p.count > 0)?.id || "");
      } else setMessage(list.error);
      const games = await api<{ code: string }[]>("/api/admin/casino/games");
      if (games.data) setRunning(games.data);
    }
    load();
  }, []);

  const available = pools?.find((p) => p.id === pool)?.count ?? 0;
  const questions = Math.min(Math.max(1, values.count || 1), available, 50);

  async function create() {
    setBusy(true);
    const { data, error } = await api<{ code: string }>("/api/admin/casino/games", {
      ...values,
      poolId: pool,
      count: questions,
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
              Fortsetzen: {game.code}
            </AdminButton>
          ))}
        </AdminCard>
      )}
      <div className="grid items-start gap-3 lg:grid-cols-2">
        <AdminCard title="Fragenpool">
          <AdminButton href="/casino/questions">Fragen verwalten</AdminButton>
          {pools && pools.length === 0 && <p>Noch keine Fragenpools vorhanden.</p>}
          <label style={{ display: "grid", gap: 4 }}>
            Fragenpool
            <select value={pool} onChange={(event) => setPool(event.target.value)} style={{ padding: 10 }}>
              <option value="">Bitte wählen</option>
              {pools?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.count} Fragen)
                </option>
              ))}
            </select>
          </label>
        </AdminCard>
        <AdminCard title="Einstellungen">
          {FIELDS.map(([key, label, min, max]) => (
            <label key={key} className="flex items-center justify-between gap-3">
              {label}
              <input
                type="number"
                min={min}
                max={max}
                value={values[key]}
                onChange={(event) => setValues({ ...values, [key]: Number(event.target.value) })}
                style={{ padding: 8, width: 110 }}
              />
            </label>
          ))}
        </AdminCard>
      </div>
      <div className="bq-actionbar flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3">
        <div>
          <p className="font-bold">{available ? `${questions} von ${available} Fragen` : "Noch kein Pool gewählt"}</p>
          {message && <p className="text-sm text-rose-300">{message}</p>}
        </div>
        <AdminButton variant="primary" onClick={create} disabled={busy || !available}>
          Tisch eröffnen
        </AdminButton>
      </div>
    </>
  );
}
