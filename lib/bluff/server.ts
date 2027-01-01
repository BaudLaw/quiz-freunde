import "server-only";

import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabaseServer";
import type { BluffData, BluffGame } from "./types";

export function fail(message: string, status = 400) {
  return NextResponse.json({ data: null, error: { message } }, { status });
}

export function ok<T>(data: T) {
  return NextResponse.json({ data, error: null }, { headers: { "Cache-Control": "no-store" } });
}

export async function loadGame(code: string): Promise<BluffData | null> {
  const { data: game, error } = await supabase
    .from("bluff_games")
    .select("id, code, phase, round, questions, settings, version")
    .eq("code", code.toUpperCase())
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!game) return null;

  const [players, answers, votes] = await Promise.all([
    supabase.from("bluff_players").select("id, name, removed").eq("game_id", game.id).order("created_at"),
    supabase
      .from("bluff_answers")
      .select("id, round, player_id, text, position, revealed_at")
      .eq("game_id", game.id),
    supabase.from("bluff_votes").select("round, player_id, answer_id").eq("game_id", game.id),
  ]);
  const failed = players.error || answers.error || votes.error;
  if (failed) throw new Error(failed.message);

  return {
    game: game as BluffGame,
    players: players.data || [],
    answers: answers.data || [],
    votes: votes.data || [],
  };
}

// Nur ein Hinweis "es gibt Neues". Die Inhalte holt sich die Seite selbst.
export async function ping(code: string) {
  try {
    const channel = supabase.channel(`bluff-${code}`);
    await channel.httpSend("update", { at: Date.now() }, { timeout: 1500 });
    await supabase.removeChannel(channel);
  } catch {
    // Die Seiten fragen zusaetzlich regelmaessig nach.
  }
}
