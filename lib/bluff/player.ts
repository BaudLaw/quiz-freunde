import "server-only";

import { isValidPlayerToken } from "@/lib/playerToken";
import { fail, loadGame } from "./server";

// Anfrage eines Spielers pruefen: Token, Raum und noch dabei.
export async function authorizePlayer(request: Request) {
  const input = await request.json().catch(() => null);

  if (typeof input?.code !== "string" || !isValidPlayerToken(String(input.playerId), input.token)) {
    return { error: fail("Bitte neu beitreten.", 403) } as const;
  }

  const data = await loadGame(input.code);
  const player = data?.players.find((p) => p.id === input.playerId);
  if (!data || !player || player.removed) {
    return { error: fail("Du bist nicht mehr in diesem Spiel.", 403) } as const;
  }

  // Die Abgabe muss zur laufenden Frage gehoeren.
  if (input.round !== data.game.round) return { error: fail("Diese Frage ist schon vorbei.", 409) } as const;

  return { input, data, player } as const;
}
