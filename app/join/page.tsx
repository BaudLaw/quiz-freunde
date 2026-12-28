"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { joinGameRoom, sendGameBuzz } from "@/lib/gameActions";
import { getGameRoomData } from "@/lib/gameRoom";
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
  const [statusMessage, setStatusMessage] = useState("");

  const [token, setToken] = useState("");

  const searchParams = useSearchParams();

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
      setStatusMessage("Der Raum wurde beendet oder zurückgesetzt.");
      return;
    }

setRoom(data.room);
setIsBlocked(data.isBlocked);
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

  async function buzz() {
  if (!room) return;

  if (
    room.buzz_locked ||
    room.active_player ||
    room.turn_player === name ||
    room.game_state !== "buzzing_open"
  ) {
    return;
  }

  const { error } = await sendGameBuzz(roomCode, name, token);

  if (error) {
    alert(error.message);
  }
}

    return (
  <main className="min-h-screen bg-[#020617] text-white flex items-center justify-center p-8">
    <div className="w-full max-w-md space-y-6">

      {!hasJoined ? (
        <>
          <h1 className="text-4xl font-bold text-center">
            Baud_iful Quizz
          </h1>

          {statusMessage && (
            <div className="rounded-xl border border-cyan-400/40 bg-cyan-400/10 p-4 text-center text-sm text-cyan-100">
              {statusMessage}
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm block">
              Dein Name
            </label>

            <input
              className="w-full rounded-xl bg-slate-800 border border-slate-700 p-4"
              placeholder="Pascal"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm block font-mono tracking-[0.3em]">
              Raumcode
            </label>

            <input
              className="w-full rounded-xl bg-slate-800 border border-slate-700 p-4 uppercase"
              placeholder="ABC123"
              value={roomCode}
              onChange={(e) =>
                setRoomCode(e.target.value.toUpperCase())
              }
            />
          </div>

          <button
            onClick={joinRoom}
            className="w-full bg-white text-black rounded-xl px-6 py-4 font-semibold"
          >
            Beitreten
          </button>
        </>
      ) : (
        <>
          <div className="quiz-panel rounded-3xl p-6 text-center">
            <p className="text-sm text-slate-400">
              Spieler
            </p>

            <p className="text-4xl font-black text-cyan-300 tracking-wide">
              {name}
            </p>
          </div>

          <button
            onClick={buzz}
            disabled={
              isBlocked ||
              room?.buzz_locked ||
              room?.active_player ||
              room?.turn_player === name ||
              room?.game_state !== "buzzing_open"
            }
            className={`w-full aspect-square rounded-full text-5xl font-black font-mono tracking-[0.3em] transition ${
              isBlocked ||
              room?.buzz_locked ||
              room?.active_player ||
              room?.turn_player === name ||
              room?.game_state !== "buzzing_open"
                ? "bg-slate-900 border border-slate-700 text-slate-500 text-slate-500"
                : "bg-cyan-500 text-black quiz-button quiz-glow active:scale-95"
            }`}
          >
            BUZZ
          </button>

          <div className="bg-slate-800 rounded-3xl p-6 text-center">
            <p className="text-sm text-slate-400">
              Status
            </p>

            <p className="text-2xl font-bold">
              {room?.game_state || "Verbunden"}
            </p>
          </div>
        </>
      )}

    </div>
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
