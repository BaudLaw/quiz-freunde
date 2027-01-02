import "server-only";

import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabaseServer";
import { Refused } from "./engine";
import type { CasinoState } from "./types";

export function fail(message: string, status = 400) {
  return NextResponse.json({ data: null, error: { message } }, { status });
}

export function ok<T>(data: T) {
  return NextResponse.json({ data, error: null }, { headers: { "Cache-Control": "no-store" } });
}

export type Game = { code: string; state: CasinoState; version: number };

export async function loadGame(code: string): Promise<Game | null> {
  const { data, error } = await supabase
    .from("casino_games")
    .select("code, state, version")
    .eq("code", code.toUpperCase())
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data as Game | null;
}

// Nur ein Hinweis "es gibt Neues". Die Inhalte holt sich die Seite selbst.
export async function ping(code: string) {
  try {
    const channel = supabase.channel(`casino-${code}`);
    await channel.httpSend("update", { at: Date.now() }, { timeout: 1500 });
    await supabase.removeChannel(channel);
  } catch {
    // Die Seiten fragen zusaetzlich regelmaessig nach.
  }
}

// Wendet eine Aenderung an und speichert nur, wenn sich der Stand inzwischen
// nicht geaendert hat. Sonst wird mit dem neuen Stand nochmals geprueft. So
// kann nichts doppelt gebucht werden.
export async function change(
  code: string,
  apply: (state: CasinoState) => CasinoState
): Promise<{ game: Game } | { failed: Response }> {
  for (let attempt = 0; attempt < 12; attempt++) {
    const game = await loadGame(code);
    if (!game) return { failed: fail("Spiel nicht gefunden.", 404) };

    let state: CasinoState;
    try {
      state = apply(game.state);
    } catch (error) {
      if (error instanceof Refused) return { failed: fail(error.message, 409) };
      throw error;
    }

    const { data, error } = await supabase
      .from("casino_games")
      .update({ state, version: game.version + 1, updated_at: new Date().toISOString() })
      .eq("code", game.code)
      .eq("version", game.version)
      .select("version");
    if (error) return { failed: fail(error.message, 500) };

    if (data?.length) {
      await ping(game.code);
      return { game: { code: game.code, state, version: game.version + 1 } };
    }
    // Gleichzeitige Eingaben: kurz warten und neu versuchen.
    await new Promise((resolve) => setTimeout(resolve, Math.random() * 40 * (attempt + 1)));
  }

  return { failed: fail("Bitte nochmals versuchen.", 409) };
}
