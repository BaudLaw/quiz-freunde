"use client";

import { useState } from "react";
import { setHostedTeams } from "@/lib/hostAdmin";
import { TEAMS, hasTeams, teamGroups, type TeamPlayer } from "@/lib/teams";

export default function TeamSetup({
  roomCode,
  players,
  onSaved,
}: {
  roomCode: string;
  players: TeamPlayer[];
  onSaved: () => Promise<void>;
}) {
  const [count, setCount] = useState(2);
  const ordered = teamGroups(players).flatMap((group) => group.members);
  const used = Math.max(count, ...players.map((player) => Number(player.team || 0)));

  async function save(assignments: Array<{ name: string; team: number }>) {
    const { error } = await setHostedTeams(roomCode, assignments);

    if (error) {
      alert("Gruppen konnten nicht gespeichert werden: " + error.message);
      return;
    }

    await onSaved();
  }

  function shuffle() {
    const names = players.map((player) => player.player_name);

    for (let i = names.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [names[i], names[j]] = [names[j], names[i]];
    }

    save(names.map((name, index) => ({ name, team: (index % count) + 1 })));
  }

  return (
    <div className="bg-slate-800 rounded-2xl p-4 space-y-3">
      <p className="text-xl font-bold">Gruppen</p>

      <div className="flex flex-wrap items-center gap-2">
        {[2, 3, 4].map((value) => (
          <button
            key={value}
            onClick={() => setCount(value)}
            className={`rounded-xl px-4 py-2 font-black ${
              count === value ? "bg-white text-black" : "bg-slate-900"
            }`}
          >
            {value} Gruppen
          </button>
        ))}
        <button onClick={shuffle} className="rounded-xl bg-cyan-600 px-4 py-2 font-black">
          Zufällig verteilen
        </button>
        {hasTeams(players) && (
          <button
            onClick={() => save(players.map((p) => ({ name: p.player_name, team: 0 })))}
            className="rounded-xl bg-slate-900 px-4 py-2 font-black"
          >
            Gruppen auflösen
          </button>
        )}
      </div>

      {ordered.map((player) => (
        <div key={player.player_name} className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate font-bold">{player.player_name}</span>
          {TEAMS.slice(0, used).map((team) => (
            <button
              key={team.id}
              aria-pressed={player.team === team.id}
              onClick={() => save([{ name: player.player_name, team: team.id }])}
              className={`rounded-lg px-3 py-2 text-sm font-black ${
                player.team === team.id ? `${team.solid} ring-4 ring-white` : "bg-slate-900"
              }`}
            >
              {team.name}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
