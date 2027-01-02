import { act, Refused, submitGuess } from "@/lib/casino/engine";
import { parseNumber } from "@/lib/casino/numbers";
import { change, fail, ok } from "@/lib/casino/server";
import type { ActionType } from "@/lib/casino/types";
import { buildView } from "@/lib/casino/view";
import { isValidPlayerToken } from "@/lib/playerToken";

export const runtime = "nodejs";

const ACTIONS: ActionType[] = ["fold", "check", "call", "bet", "raise", "allin"];

// Schaetzung oder Setzaktion vom Handy.
export async function POST(request: Request) {
  const input = await request.json().catch(() => null);
  const code = typeof input?.code === "string" ? input.code : "";
  const playerId = String(input?.playerId || "");
  if (!/^[A-Za-z0-9]{6}$/.test(code) || !isValidPlayerToken(playerId, input?.token)) {
    return fail("Bitte neu beitreten.", 403);
  }

  const isGuess = input.type === "guess";
  const guess = isGuess ? parseNumber(input.guess) : null;
  if (isGuess && guess === null) return fail("Bitte eine Zahl eingeben.");
  if (!isGuess && !ACTIONS.includes(input.type)) return fail("Unbekannte Aktion.");

  const result = await change(code, (state) => {
    // Eine Anfrage gilt nur fuer die Hand und den Zug, die das Handy gesehen hat.
    if (input.index !== state.index) throw new Refused("Die Hand ist schon vorbei.");
    if (isGuess) return submitGuess(state, playerId, guess!);
    if (input.turn !== state.hand?.turn) throw new Refused("Der Stand hat sich geändert.");
    return act(state, playerId, input.type, Number(input.to));
  });
  if ("failed" in result) return result.failed;

  const { game } = result;
  return ok(buildView(game.code, game.version, game.state, { kind: "player", id: playerId }));
}
