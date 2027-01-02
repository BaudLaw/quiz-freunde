import { randomUUID } from "crypto";
import { addPlayer } from "@/lib/casino/engine";
import { change, fail, loadGame, ok } from "@/lib/casino/server";
import { createPlayerToken, isValidPlayerToken } from "@/lib/playerToken";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const input = await request.json().catch(() => null);
  const code = typeof input?.code === "string" ? input.code.trim().toUpperCase() : "";
  const name = typeof input?.name === "string" ? input.name.trim().slice(0, 16) : "";
  if (!/^[A-Z0-9]{6}$/.test(code) || !name) return fail("Name und Raumcode sind erforderlich.");

  const limit = checkRateLimit(`casino-join:${getClientIp(request)}:${code}`, {
    limit: 30,
    windowMs: 60_000,
  });
  if (!limit.allowed) return fail("Zu viele Versuche. Bitte kurz warten.", 429);

  const game = await loadGame(code);
  if (!game) return fail("Raum nicht gefunden.", 404);

  const existing = game.state.players.find((p) => p.name.toLowerCase() === name.toLowerCase());
  if (existing) {
    // Wiedereinstieg: nur das Geraet mit dem passenden Token darf zurueck.
    if (!isValidPlayerToken(existing.id, input.token)) return fail("Name bereits vergeben.", 409);
    return ok({ code, playerId: existing.id, token: String(input.token), name: existing.name });
  }

  const playerId = randomUUID();
  const result = await change(code, (state) => addPlayer(state, playerId, name));
  if ("failed" in result) return result.failed;

  return ok({ code, playerId, token: createPlayerToken(playerId), name });
}
