import { fail, loadGame, ok } from "@/lib/casino/server";
import { buildView } from "@/lib/casino/view";
import { isValidPlayerToken } from "@/lib/playerToken";

export const runtime = "nodejs";

const valid = (code: unknown): code is string =>
  typeof code === "string" && /^[A-Za-z0-9]{6}$/.test(code);

// Display (oeffentlich).
export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code");
  if (!valid(code)) return fail("Code ist ungültig.");

  const game = await loadGame(code);
  if (!game) return fail("Raum nicht gefunden.", 404);

  return ok(buildView(game.code, game.version, game.state, { kind: "display" }));
}

// Handy eines Spielers.
export async function POST(request: Request) {
  const input = await request.json().catch(() => null);
  if (!valid(input?.code) || !isValidPlayerToken(String(input.playerId), input.token)) {
    return fail("Bitte neu beitreten.", 403);
  }

  const game = await loadGame(input.code);
  if (!game?.state.players.some((p) => p.id === input.playerId)) return fail("Bitte neu beitreten.", 403);

  return ok(buildView(game.code, game.version, game.state, { kind: "player", id: input.playerId }));
}
