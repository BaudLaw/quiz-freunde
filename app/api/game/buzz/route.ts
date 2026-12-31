import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { isBuzzAll } from "@/lib/buzzAll";
import { sameTeam } from "@/lib/teams";
import { isValidPlayerToken } from "@/lib/playerToken";
import { supabase } from "@/lib/supabaseServer";

export const runtime = "nodejs";

type BuzzInput = {
  roomCode?: unknown;
  playerName?: unknown;
  token?: unknown;
};

function jsonError(message: string, status: number) {
  return NextResponse.json(
    { data: null, error: { message } },
    { status }
  );
}

export async function POST(request: Request) {
  let input: BuzzInput;

  try {
    input = await request.json();
  } catch {
    return jsonError("Ungueltige Anfrage.", 400);
  }

  const roomCode =
    typeof input.roomCode === "string"
      ? input.roomCode.trim().toUpperCase()
      : "";
  const playerName =
    typeof input.playerName === "string" ? input.playerName.trim() : "";

  if (!roomCode || !playerName) {
    return jsonError("Spieler und Raumcode sind erforderlich.", 400);
  }

  const rateLimit = checkRateLimit(
    `buzz:${getClientIp(request)}:${roomCode}:${playerName}`,
    {
      limit: 60,
      windowMs: 60_000,
    }
  );

  if (!rateLimit.allowed) {
    return jsonError(
      `Zu viele Buzzer-Versuche. Bitte in ${rateLimit.retryAfterSeconds} Sekunden erneut versuchen.`,
      429
    );
  }

  const { data: roomData, error: roomError } = await supabase
    .from("rooms")
    .select("*")
    .eq("code", roomCode)
    .maybeSingle();

  if (roomError) {
    return jsonError(roomError.message, 500);
  }

  if (!roomData) {
    return jsonError("Raum nicht gefunden.", 404);
  }

  const { data: questionData, error: questionError } = await supabase
    .from("questions")
    .select("category")
    .eq("room_code", roomCode)
    .eq("question_number", roomData.current_question)
    .maybeSingle();

  if (questionError) {
    return jsonError(questionError.message, 500);
  }

  const buzzAll = isBuzzAll(
    roomData.all_buzz_categories,
    questionData?.category
  );

  // Offen: der erste Buzz bekommt sofort das Antwortrecht.
  const openNow =
    roomData.game_state === "buzzing_open" &&
    !roomData.buzz_locked &&
    !roomData.active_player;
  // Im normalen Modus darf man sich schon anstellen, waehrend jemand antwortet.
  const canQueue =
    !buzzAll &&
    (roomData.game_state === "question" ||
      roomData.game_state === "player_answering") &&
    roomData.active_player !== playerName;

  // Waehrend die Jackpot-Karte gezeigt wird, ist die Frage noch nicht zu sehen.
  const revealing = Number(roomData.media_command?.revealUntil) > Date.now();

  if (revealing || (!openNow && !canQueue)) {
    return NextResponse.json({ data: { accepted: false }, error: null });
  }

  const { data: roomPlayers, error: roomPlayersError } = await supabase
    .from("players")
    .select("*")
    .eq("room_code", roomCode);

  if (roomPlayersError) {
    return jsonError(roomPlayersError.message, 500);
  }

  // Im normalen Modus buzzert die Gruppe (oder der Spieler) am Zug nicht.
  if (
    !buzzAll &&
    sameTeam(roomPlayers || [], roomData.turn_player, playerName)
  ) {
    return NextResponse.json({ data: { accepted: false }, error: null });
  }

  const { data: playerData, error: playerError } = await supabase
    .from("players")
    .select("id")
    .eq("room_code", roomCode)
    .eq("player_name", playerName)
    .maybeSingle();

  if (playerError) {
    return jsonError(playerError.message, 500);
  }

  if (!playerData) {
    return jsonError("Spieler wurde nicht gefunden.", 404);
  }

  if (!isValidPlayerToken(String(playerData.id), input.token)) {
    return jsonError("Bitte lade die Seite neu und tritt erneut bei.", 403);
  }

  const { data: existingBuzz, error: existingBuzzError } = await supabase
    .from("buzzes")
    .select("id")
    .eq("room_code", roomCode)
    .eq("question_number", roomData.current_question)
    .eq("player_name", playerName)
    .maybeSingle();

  if (existingBuzzError) {
    return jsonError(existingBuzzError.message, 500);
  }

  if (existingBuzz) {
    return NextResponse.json({
      data: { accepted: false },
      error: null,
    });
  }

  // Nach einer falschen Antwort ist die ganze Gruppe gesperrt.
  const { data: blocked, error: blockedError } = await supabase
    .from("buzzes")
    .select("player_name")
    .eq("room_code", roomCode)
    .eq("question_number", roomData.current_question)
    .eq("is_blocked", true);

  if (blockedError) {
    return jsonError(blockedError.message, 500);
  }

  if (
    (blocked || []).some((entry) =>
      sameTeam(roomPlayers || [], entry.player_name, playerName)
    )
  ) {
    return NextResponse.json({ data: { accepted: false }, error: null });
  }

  if (openNow) {
    // Die Bedingungen sorgen dafuer, dass von gleichzeitigen Buzzes nur einer
    // gewinnt. Das haelt auch Video bzw. Ton an.
    const { data: claimed, error: claimError } = await supabase
      .from("rooms")
      .update({
        game_state: "player_answering",
        active_player: playerName,
        buzz_locked: true,
      })
      .eq("code", roomCode)
      .eq("current_question", roomData.current_question)
      .eq("game_state", "buzzing_open")
      .eq("active_player", "")
      .select("id")
      .maybeSingle();

    if (claimError) {
      return jsonError(claimError.message, 500);
    }

    // Zu spaet: Bei "Alle buzzern" verfaellt der Buzz, sonst wird angestellt.
    if (!claimed && buzzAll) {
      return NextResponse.json({ data: { accepted: false }, error: null });
    }
  }

  const { error: insertError } = await supabase.from("buzzes").insert([
    {
      room_code: roomCode,
      question_number: roomData.current_question,
      player_name: playerName,
      is_blocked: false,
    },
  ]);

  if (insertError) {
    return jsonError(insertError.message, 500);
  }

  return NextResponse.json({
    data: { accepted: true },
    error: null,
  });
}
