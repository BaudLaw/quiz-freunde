"use client";

import { useEffect, useState } from "react";
import AdminButton from "@/components/AdminButton";
import AdminCard from "@/components/AdminCard";
import { api } from "@/lib/client/api";

type Pool = { id: string; name: string; count: number };

export default function HostSetup({ onStart }: { onStart: (code: string) => void }) {
  const [pools, setPools] = useState<Pool[] | null>(null);
  const [running, setRunning] = useState<{ code: string }[]>([]);
  const [pool, setPool] = useState("");
  const [count, setCount] = useState(5);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    async function load() {
      const list = await api<Pool[]>("/api/admin/bluff/pools");
      if (list.data) {
        setPools(list.data);
        setPool(list.data.find((p) => p.count > 0)?.id || "");
      } else setMessage(list.error);
      const games = await api<{ code: string }[]>("/api/admin/bluff/games");
      if (games.data) setRunning(games.data);
    }
    load();
  }, []);

  const available = pools?.find((p) => p.id === pool)?.count ?? 0;
  const questions = Math.min(Math.max(1, count || 1), available, 30);

  async function create() {
    setBusy(true);
    const { data, error } = await api<{ code: string }>("/api/admin/bluff/games", {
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
          <AdminButton href="/bluff/questions">Fragen verwalten</AdminButton>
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
          <label style={{ display: "grid", gap: 4 }}>
            Anzahl Fragen
            <input
              type="number"
              min={1}
              max={30}
              value={count}
              onChange={(event) => setCount(Number(event.target.value))}
              style={{ padding: 10, width: 120 }}
            />
          </label>
          <p className="text-sm text-slate-400">Die Spieler treten danach in der Lobby per QR-Code bei.</p>
        </AdminCard>
      </div>
      <div className="bq-actionbar flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3">
        <div>
          <p className="font-bold">{available ? `${questions} von ${available} Fragen` : "Noch kein Pool gewählt"}</p>
          {message && <p className="text-sm text-rose-300">{message}</p>}
        </div>
        <AdminButton variant="primary" onClick={create} disabled={busy || !available}>
          Raum eröffnen{available ? ` (${questions} Fragen)` : ""}
        </AdminButton>
      </div>
    </>
  );
}
