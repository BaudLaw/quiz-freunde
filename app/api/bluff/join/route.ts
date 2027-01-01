import { activePlayers, MAX_PLAYERS } from "@/lib/bluff/engine";
import { fail, loadGame, ok, ping } from "@/lib/bluff/server";
import { createPlayerToken, isValidPlayerToken } from "@/lib/playerToken";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { supabase } from "@/lib/supabaseServer";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const input = await request.json().catch(() => null);
  const code = typeof input?.code === "string" ? input.code.trim().toUpperCase() : "";
  const name = typeof input?.name === "string" ? input.name.trim().slice(0, 20) : "";
  if (!/^[A-Z0-9]{6}$/.test(code) || !name) return fail("Name und Raumcode sind erforderlich.");

  const limit = checkRateLimit(`bluff-join:${getClientIp(request)}:${code}`, {
    limit: 30,
    windowMs: 60_000,
  });
  if (!limit.allowed) return fail("Zu viele Versuche. Bitte kurz warten.", 429);

  const data = await loadGame(code);
  if (!data) return fail("Raum nicht gefunden.", 404);

  const existing = data.players.find((p) => p.name.toLowerCase() === name.toLowerCase());
  if (existing) {
    // Wiedereinstieg: nur das Geraet mit dem passenden Token darf zurueck.
    if (!isValidPlayerToken(existing.id, input.token)) return fail("Name bereits vergeben.", 409);
    return ok({ code, playerId: existing.id, token: String(input.token), name: existing.name });
  }

  if (data.game.phase !== "lobby") return fail("Das Spiel läuft schon.", 409);
  if (activePlayers(data).length >= MAX_PLAYERS) return fail("Der Raum ist voll.", 409);

  const { data: player, error } = await supabase
    .from("bluff_players")
    .insert({ game_id: data.game.id, name, removed: false })
    .select("id")
    .single();
  if (error) {
    return error.code === "23505" ? fail("Name bereits vergeben.", 409) : fail(error.message, 500);
  }

  await ping(code);

  return ok({ code, playerId: String(player.id), token: createPlayerToken(String(player.id)), name });
}
