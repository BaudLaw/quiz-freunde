"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useWakeLock } from "@/components/useWakeLock";
import { joinGameRoom, sendGameBuzz } from "@/lib/gameActions";
import { getGameRoomData } from "@/lib/gameRoom";
import { isBuzzAll } from "@/lib/buzzAll";
import { hasTeams, sameTeam, teamGroups, teamOf } from "@/lib/teams";
import { Suspense } from "react";

const STORAGE_KEY = "baudiful_player";

type StoredPlayer = { roomCode: string; name: string; token: string };

// Speicherzugriffe koennen in manchen Browsern fehlschlagen.
function readStoredPlayer(): StoredPlayer | null {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    return value?.roomCode && value?.name && value?.token ? value : null;
  } catch {
    return null;
  }
}

function storePlayer(player: StoredPlayer | null) {
  try {
    if (player) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(player));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ohne Speicher funktioniert das Spiel, nur der Wiedereinstieg nicht.
  }
}

function JoinPageContent() {
  const [name, setName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [hasJoined, setHasJoined] = useState(false);

  const [room, setRoom] = useState<any>(null);
  const [players, setPlayers] = useState<any[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [isBlocked, setIsBlocked] = useState(false);
  const [hasBuzzed, setHasBuzzed] = useState(false);
  const [queuePosition, setQueuePosition] = useState(0);
  const [buzzAll, setBuzzAll] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  const [token, setToken] = useState("");

  const searchParams = useSearchParams();
  const wakeLockFailed = useWakeLock(hasJoined);

  useEffect(() => {
    const stored = readStoredPlayer();
    if (!stored) return;

    const linkedRoom = searchParams.get("room")?.toUpperCase();
    if (linkedRoom && linkedRoom !== stored.roomCode) return;

    let cancelled = false;

    async function rejoin(player: StoredPlayer) {
      const { data, error } = await joinGameRoom(
        player.roomCode,
        player.name,
        player.token
      );

      if (cancelled) return;

      if (error) {
        // Nur verwerfen, wenn der Raum weg oder der Name neu vergeben ist.
        if (
          error.message === "Raum nicht gefunden." ||
          error.message === "Name bereits vergeben."
        ) {
          storePlayer(null);
        }
        return;
      }

      setName(player.name);
      setRoomCode(player.roomCode);
      setToken(data?.token || player.token);
      setRoom(data?.room || null);
      setHasJoined(true);
    }

    rejoin(stored).catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  useEffect(() => {
    const room = searchParams.get("room");

    if (room) {
      setRoomCode(room.toUpperCase());
    }
  }, [searchParams]);

  useEffect(() => {
    if (!hasJoined || !roomCode) return;

    loadRoomData();

    const interval = setInterval(() => {
      loadRoomData();
    }, 1000);

    return () => clearInterval(interval);
  }, [hasJoined, roomCode]);

  async function loadRoomData() {
    const { data, error } = await getGameRoomData({
      roomCode,
      playerName: name,
    });

    if (error) {
      console.error("Raumdaten konnten nicht geladen werden:", error);
      return;
    }

    if (!data?.room) {
      storePlayer(null);
      setRoom(null);
      setHasJoined(false);
      setPlayers([]);
      setLeaderboard([]);
      setIsBlocked(false);
      setHasBuzzed(false);
      setStatusMessage("Der Raum wurde beendet oder zurückgesetzt.");
      return;
    }

setRoom(data.room);
setIsBlocked(data.isBlocked);
setBuzzAll(
  isBuzzAll(
    (data.room as any).all_buzz_categories,
    (data.question as any)?.category
  )
);
setHasBuzzed(
  (data.buzzes as any[]).some((entry) => entry.player_name === name)
);
setQueuePosition(
  (data.buzzes as any[])
    .filter((entry) => entry.player_name !== (data.room as any).active_player)
    .findIndex((entry) => entry.player_name === name) + 1
);
setPlayers(data.players || []);
setLeaderboard(data.leaderboard || []);
  }

  async function joinRoom() {
    if (!name.trim()) {
      setStatusMessage("");
      alert("Bitte Namen eingeben");
      return;
    }

    if (!roomCode.trim()) {
      setStatusMessage("");
      alert("Bitte Raumcode eingeben");
      return;
    }

    const playerName = name.trim();
    const code = roomCode.trim();
    const stored = readStoredPlayer();
    const storedToken =
      stored?.roomCode === code && stored.name === playerName
        ? stored.token
        : undefined;

    const { data, error } = await joinGameRoom(code, playerName, storedToken);

    if (error) {
      setStatusMessage("");
      alert(error.message);
      return;
    }

    const newToken = data?.token || "";
    storePlayer({ roomCode: code, name: playerName, token: newToken });

    setName(playerName);
    setRoomCode(code);
    setToken(newToken);
    setRoom(data?.room || null);
    setStatusMessage("");
    setHasJoined(true);
  }

  const team = teamOf(players, name);
  // Mit Gruppen ist die ganze Gruppe des Spielers am Zug.
  const ownTurn = !!room && sameTeam(players, room.turn_player, name);

  const openNow =
    room?.game_state === "buzzing_open" &&
    !room.buzz_locked &&
    !room.active_player;
  // Im normalen Modus darf man sich schon anstellen, waehrend jemand antwortet.
  const canQueue =
    !buzzAll &&
    (room?.game_state === "question" ||
      room?.game_state === "player_answering") &&
    room.active_player !== name;

  const canBuzz =
    !isBlocked &&
    !hasBuzzed &&
    (!ownTurn || buzzAll) &&
    (openNow || canQueue);

  async function buzz() {
    if (!canBuzz) return;

    const { error } = await sendGameBuzz(roomCode, name, token);

    if (error) {
      alert(error.message);
    }
  }

  const score = players
    .filter((player) => sameTeam(players, player.player_name, name))
    .reduce((sum, player) => sum + Number(player.score || 0), 0);
  const rank = hasTeams(players)
    ? teamGroups(players)
        .sort((a, b) => b.score - a.score)
        .findIndex((group) =>
          group.members.some((player) => player.player_name === name)
        ) + 1
    : leaderboard.findIndex((player) => player.player_name === name) + 1;

  function statusText() {
    switch (room?.game_state) {
      case "lobby":
        return "Gleich geht es los";
      case "board":
        return room.turn_player === name
          ? "Du wählst die nächste Frage"
          : `${room.turn_player || "Jemand"} wählt`;
      case "question":
      case "player_answering":
        if (!room.active_player) return "Frage läuft";
        if (room.active_player !== name) {
          if (isBlocked) return "Für diese Frage gesperrt";
          if (queuePosition) return `Vorgemerkt: Platz ${queuePosition}`;
          if (canQueue && !ownTurn) {
            return `${room.active_player} antwortet. Du kannst schon buzzern`;
          }
        }
        return room.active_player === name
          ? "Du bist dran!"
          : `${room.active_player} antwortet`;
      case "buzzing_open":
        if (isBlocked) return "Für diese Frage gesperrt";
        if (ownTurn && !buzzAll) {
          return "Jetzt dürfen die anderen";
        }
        return hasBuzzed ? "Gebuzzert! Warte kurz" : "Jetzt buzzern!";
      case "solution":
        return "Auflösung";
      case "finished":
        return rank ? `Spiel beendet: Platz ${rank}` : "Spiel beendet";
      default:
        return "Verbunden";
    }
  }

  return (
    <main data-accent="jeopardy" className="bq h-dvh overflow-hidden bg-slate-950 text-white flex justify-center p-4">
      {!hasJoined ? (
        <div className="w-full max-w-md overflow-y-auto">
          <div className="flex min-h-full flex-col justify-center gap-4">
            <h1 className="text-3xl font-bold text-center">Baud_iful Quizz</h1>

            {statusMessage && (
              <div className="rounded-xl border border-cyan-400/40 bg-cyan-400/10 p-3 text-center text-sm text-cyan-100">
                {statusMessage}
              </div>
            )}

            <div className="space-y-1">
              <label className="text-sm block">Dein Name</label>
              <input
                className="w-full rounded-xl bg-slate-800 border border-slate-700 p-3"
                placeholder="Pascal"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm block font-mono tracking-[0.3em]">
                Raumcode
              </label>
              <input
                className="w-full rounded-xl bg-slate-800 border border-slate-700 p-3 uppercase"
                placeholder="ABC123"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              />
            </div>

            <button
              onClick={joinRoom}
              className="w-full bg-white text-black rounded-xl px-6 py-3 font-semibold"
            >
              Beitreten
            </button>
          </div>
        </div>
      ) : (
        <div className="flex h-full w-full max-w-md flex-col gap-3">
          <div
            className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3 ${
              team ? team.solid : "quiz-panel"
            }`}
          >
            <p
              className={`min-w-0 truncate text-2xl font-black ${
                team ? "" : "text-cyan-300"
              }`}
            >
              {name}
              {team && <span className="block text-sm">Team {team.name}</span>}
            </p>
            <p className="shrink-0 text-2xl font-black">{score} Pkt.</p>
          </div>

          {/* Der Buzzer nimmt genau den Platz, der zwischen den Feldern bleibt. */}
          <div
            className="flex min-h-0 flex-1 items-center justify-center"
            style={{ containerType: "size" }}
          >
            <button
              onClick={buzz}
              disabled={!canBuzz}
              style={{ width: "min(100cqw, 100cqh)" }}
              className={`aspect-square touch-manipulation select-none rounded-full text-5xl font-black font-mono tracking-[0.2em] transition ${
                canBuzz
                  ? "bg-cyan-500 text-black quiz-button quiz-glow active:scale-95"
                  : "bg-slate-900 border border-slate-700 text-slate-500"
              }`}
            >
              BUZZ
            </button>
          </div>

          <div
            className="flex min-h-20 items-center justify-center rounded-2xl bg-slate-800 px-4 py-3 text-center"
            aria-live="polite"
          >
            <p className="line-clamp-2 text-xl font-bold">{statusText()}</p>
          </div>

          {wakeLockFailed && (
            <p className="text-center text-sm text-amber-300">
              Bildschirm kann nicht wach gehalten werden: Stromsparmodus
              ausschalten oder Bildschirmsperre auf &quot;Nie&quot; stellen.
            </p>
          )}
        </div>
      )}
    </main>
  );
}

export default function JoinPage() {
  return (
    <Suspense fallback={null}>
      <JoinPageContent />
    </Suspense>
  );
}
